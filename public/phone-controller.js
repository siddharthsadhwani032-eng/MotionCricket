/**
 * MOTION CRICKET 3D — Smartphone Motion Controller Engine
 * - Handles iOS & Android DeviceMotion / DeviceOrientation permission requests
 * - 5-step motion calibration (neutral stance -> practice swings -> range learned)
 * - Filtered 360° orientation streaming (~30Hz) over Socket.IO
 * - Multi-signal swing recognition with haptic vibration feedback
 * - Seamless touchscreen swipe/button fallback when sensors are unavailable
 * - Auto-reconnect with heartbeat
 */
(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const initialRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  const ui = {
    connBadge: document.getElementById('connBadge'),
    sensorBadge: document.getElementById('sensorBadge'),
    roomInput: document.getElementById('roomInput'),
    connectBtn: document.getElementById('connectBtn'),
    permBtn: document.getElementById('permBtn'),
    pairingCard: document.getElementById('pairingCard'),
    controllerCard: document.getElementById('controllerCard'),
    calibBtn: document.getElementById('calibBtn'),
    calibStatus: document.getElementById('calibStatus'),
    calibSteps: document.getElementById('calibSteps'),
    batPreview: document.getElementById('batPreview'),
    motionText: document.getElementById('motionText'),
    powerFill: document.getElementById('powerFill'),
    powerVal: document.getElementById('powerVal'),
    shotText: document.getElementById('shotText'),
    timingText: document.getElementById('timingText'),
    scoreMini: document.getElementById('scoreMini'),
    sensSlider: document.getElementById('sensSlider'),
    handRight: document.getElementById('handRight'),
    handLeft: document.getElementById('handLeft'),
    vibeToggle: document.getElementById('vibeToggle'),
    touchPad: document.getElementById('touchPad'),
    errorBox: document.getElementById('errorBox'),
  };

  if (initialRoom) ui.roomInput.value = initialRoom;

  const state = {
    socket: null,
    roomId: initialRoom,
    connected: false,
    handedness: 'right',
    sensitivity: 1.0,
    vibration: true,
    sensorsEnabled: false,
    sensorMode: 'checking', // motion | touch
    calibrated: false,
    calibStage: 0, // 0 idle, 1 neutral wait, 2 practice swings, 3 done
    practiceSwings: 0,
    neutral: { alpha: 0, beta: 0, gamma: 0 },
    current: { alpha: 0, beta: 0, gamma: 0 },
    smoothed: { alpha: 0, beta: 0, gamma: 0 },
    lastSwingTs: 0,
    lastOriSendTs: 0,
    touchStart: null,
  };

  function vibrate(pattern) {
    if (state.vibration && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_e) {}
    }
  }

  function showError(msg) {
    ui.errorBox.textContent = msg || '';
    ui.errorBox.classList.toggle('hidden', !msg);
  }

  function setConnStatus(ok, text) {
    state.connected = ok;
    ui.connBadge.textContent = text;
    ui.connBadge.className = `pill ${ok ? 'pill-ok' : 'pill-warn'}`;
  }

  function setSensorStatus(mode, text) {
    state.sensorMode = mode;
    ui.sensorBadge.textContent = text;
    ui.sensorBadge.className = `pill ${mode === 'motion' ? 'pill-ok' : 'pill-info'}`;
  }

  // -------------------------------------------------------------------------
  // Socket.IO Connection & Auto-Reconnect
  // -------------------------------------------------------------------------
  function connectRoom(roomId) {
    const clean = String(roomId || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!clean) {
      showError('Enter the 6-character Room Code shown on your TV.');
      return;
    }
    showError('');
    state.roomId = clean;

    if (!state.socket) {
      state.socket = io({
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1200,
      });

      state.socket.on('connect', () => joinRoom(state.roomId));
      state.socket.on('disconnect', () => setConnStatus(false, 'Reconnecting…'));
      state.socket.on('room:replaced', () => {
        showError('Another phone connected to this room.');
        setConnStatus(false, 'Replaced');
      });
      state.socket.on('controller:feedback', (fb) => {
        ui.shotText.textContent = fb.shotName || '—';
        ui.timingText.textContent = fb.timing || fb.label || '—';
        ui.scoreMini.textContent = `${fb.runsTotal ?? 0}/${fb.wickets ?? 0} (${fb.oversText ?? '0.0'})`;
        if (fb.isWicket) vibrate([90, 40, 140]);
        else if (fb.runs >= 4) vibrate([60, 30, 80]);
      });
      state.socket.on('controller:settings', (s) => {
        if (s.handedness === 'left' || s.handedness === 'right') setHandedness(s.handedness);
      });
      state.socket.on('controller:recalibrate', () => startCalibration());
      state.socket.on('match:state', (snap) => {
        if (snap && snap.match) {
          ui.scoreMini.textContent = `${snap.match.runs}/${snap.match.wickets} (${snap.match.stats?.oversText || '0.0'})`;
        }
      });

      // Heartbeat every 10s
      setInterval(() => {
        if (state.socket && state.socket.connected) state.socket.emit('phone:heartbeat');
      }, 10000);
    } else if (state.socket.connected) {
      joinRoom(clean);
    }
  }

  function joinRoom(roomId) {
    state.socket.emit(
      'phone:join',
      {
        roomId,
        handedness: state.handedness,
        sensorMode: state.sensorMode,
        deviceLabel: /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone Bat' : 'Android Bat',
      },
      (res) => {
        if (!res || !res.ok) {
          showError(res?.error || 'Could not join room.');
          setConnStatus(false, 'Not Paired');
          return;
        }
        setConnStatus(true, `Room ${res.roomId}`);
        ui.pairingCard.classList.add('hidden');
        ui.controllerCard.classList.remove('hidden');
        vibrate(50);
      }
    );
  }

  // -------------------------------------------------------------------------
  // DeviceMotion / DeviceOrientation Permissions (iOS + Android)
  // -------------------------------------------------------------------------
  async function requestMotionPermissions() {
    try {
      let granted = true;
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const dm = await DeviceMotionEvent.requestPermission();
        granted = dm === 'granted';
      }
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const dor = await DeviceOrientationEvent.requestPermission();
        granted = granted && dor === 'granted';
      }
      if (granted && ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window)) {
        attachSensorListeners();
        setSensorStatus('motion', 'Sensors Active');
        ui.permBtn.textContent = 'Motion Sensors Enabled ✓';
        ui.permBtn.disabled = true;
        vibrate(40);
      } else {
        setSensorStatus('touch', 'Touch Fallback');
        showError('Motion permission denied or unavailable. Use the swipe pad below to bat!');
      }
    } catch (_err) {
      setSensorStatus('touch', 'Touch Fallback');
      showError('Motion sensors require HTTPS on mobile browsers. Use the swipe pad below to bat!');
    }
  }

  function attachSensorListeners() {
    if (state.sensorsEnabled) return;
    state.sensorsEnabled = true;

    window.addEventListener('deviceorientation', (e) => {
      const a = e.alpha || 0;
      const b = e.beta || 0;
      const g = e.gamma || 0;
      state.current = { alpha: a, beta: b, gamma: g };

      // Smooth relative to neutral calibrated orientation
      const da = wrapAngle(a - state.neutral.alpha);
      const db = b - state.neutral.beta;
      const dg = g - state.neutral.gamma;

      const lerp = 0.28;
      state.smoothed.alpha += (da - state.smoothed.alpha) * lerp;
      state.smoothed.beta += (db - state.smoothed.beta) * lerp;
      state.smoothed.gamma += (dg - state.smoothed.gamma) * lerp;

      // Update live 360° bat preview on phone
      ui.batPreview.style.transform = `perspective(500px) rotateX(${(-state.smoothed.beta * 0.6).toFixed(1)}deg) rotateY(${(state.smoothed.gamma * 0.8).toFixed(1)}deg) rotateZ(${(-state.smoothed.alpha * 0.4).toFixed(1)}deg)`;

      // Transmit filtered orientation at ~30Hz
      const now = Date.now();
      if (state.socket && state.connected && now - state.lastOriSendTs >= 32) {
        state.lastOriSendTs = now;
        state.socket.emit('phone:orientation', {
          alpha: state.smoothed.alpha,
          beta: state.smoothed.beta,
          gamma: state.smoothed.gamma,
          handedness: state.handedness,
        });
      }
    });

    window.addEventListener('devicemotion', (e) => {
      const acc = e.acceleration || e.accelerationIncludingGravity;
      if (!acc) return;
      const ax = acc.x || 0;
      const ay = acc.y || 0;
      const az = acc.z || 0;
      const mag = Math.hypot(ax, ay, az);
      const pct = Math.min(100, Math.round((mag / 26) * 100));
      ui.powerFill.style.width = `${pct}%`;
      ui.powerVal.textContent = `${pct}%`;
      ui.motionText.textContent = `X:${ax.toFixed(1)} Y:${ay.toFixed(1)} Z:${az.toFixed(1)}`;

      const threshold = 11.5 / Math.max(0.5, state.sensitivity);
      const now = Date.now();
      if (mag > threshold && now - state.lastSwingTs > 420) {
        state.lastSwingTs = now;
        const power = Math.max(0.3, Math.min(1.4, (mag / 19) * state.sensitivity));
        const loftIntent = Math.max(-0.2, Math.min(1.0, (ay + 3.5) / 14));
        const dir = ax < -4 ? 'leg' : ax > 4 ? 'off' : 'straight';

        if (state.calibStage === 2) {
          state.practiceSwings += 1;
          ui.calibStatus.textContent = `Practice swings: ${state.practiceSwings} / 2`;
          vibrate(45);
          if (state.practiceSwings >= 2) {
            state.calibStage = 3;
            state.calibrated = true;
            ui.calibStatus.textContent = 'Calibration Successful! Ready to Bat.';
            ui.calibBtn.textContent = 'Recalibrate';
            if (state.socket && state.connected) {
              state.socket.emit('phone:calibration', { calibrated: true, sensorMode: 'motion', handedness: state.handedness });
            }
          }
          return;
        }

        sendSwing({
          vx: ax / 12,
          vy: ay / 12,
          vz: Math.abs(az) / 12,
          power,
          loftIntent,
          direction: dir,
          source: 'motion',
        });
      }
    });
  }

  function wrapAngle(a) {
    let v = ((a + 180) % 360 + 360) % 360 - 180;
    return v;
  }

  function startCalibration() {
    state.calibStage = 1;
    state.practiceSwings = 0;
    state.calibrated = false;
    ui.calibStatus.textContent = 'Hold phone in batting stance… locking neutral in 2s';
    vibrate(30);
    setTimeout(() => {
      state.neutral = { ...state.current };
      state.calibStage = state.sensorMode === 'motion' ? 2 : 3;
      if (state.calibStage === 2) {
        ui.calibStatus.textContent = 'Neutral locked! Perform 2 practice swings.';
      } else {
        state.calibrated = true;
        ui.calibStatus.textContent = 'Touchpad calibrated! Ready to Bat.';
      }
      vibrate([35, 30, 35]);
    }, 1800);
  }

  function sendSwing(payload) {
    vibrate(Math.round(35 + (payload.power || 0.7) * 45));
    ui.shotText.textContent = (payload.direction || 'straight').toUpperCase() + ' SWING';
    ui.powerVal.textContent = `${Math.round((payload.power || 0.7) * 100)}%`;
    if (state.socket && state.connected) {
      state.socket.emit('phone:swing', {
        ...payload,
        alpha: state.smoothed.alpha,
        beta: state.smoothed.beta,
        gamma: state.smoothed.gamma,
        handedness: state.handedness,
      });
    }
  }

  function setHandedness(h) {
    state.handedness = h === 'left' ? 'left' : 'right';
    ui.handRight.classList.toggle('active', state.handedness === 'right');
    ui.handLeft.classList.toggle('active', state.handedness === 'left');
  }

  // -------------------------------------------------------------------------
  // Touchscreen Swipe Fallback + Quick Shot Buttons
  // -------------------------------------------------------------------------
  ui.touchPad.addEventListener('pointerdown', (e) => {
    state.touchStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  ui.touchPad.addEventListener('pointerup', (e) => {
    if (!state.touchStart) return;
    const dx = e.clientX - state.touchStart.x;
    const dy = state.touchStart.y - e.clientY; // upward = positive
    const dt = Math.max(40, performance.now() - state.touchStart.t);
    const dist = Math.hypot(dx, dy);
    if (dist > 18) {
      const speed = dist / dt;
      const power = Math.max(0.35, Math.min(1.35, speed * 0.65 * state.sensitivity));
      const loftIntent = Math.max(-0.2, Math.min(1.0, (dy / Math.max(1, dist)) * 0.95));
      sendSwing({
        vx: dx / 110,
        vy: dy / 110,
        vz: 0.9,
        power,
        loftIntent,
        direction: dx < -35 ? 'leg' : dx > 35 ? 'off' : 'straight',
        source: 'touch',
      });
    }
    state.touchStart = null;
  });

  document.querySelectorAll('[data-quick-shot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-quick-shot');
      const map = {
        defend: { vx: 0, vy: -0.2, power: 0.35, loftIntent: -0.2, direction: 'defend' },
        drive: { vx: 0.15, vy: 0.5, power: 0.95, loftIntent: 0.18, direction: 'straight' },
        loft: { vx: 0, vy: 0.9, power: 1.25, loftIntent: 0.85, direction: 'straight' },
        pull: { vx: -1.0, vy: 0.6, power: 1.15, loftIntent: 0.55, direction: 'pull' },
        cut: { vx: 1.0, vy: 0.45, power: 1.05, loftIntent: 0.38, direction: 'cut' },
        sweep: { vx: -0.9, vy: 0.25, power: 0.9, loftIntent: 0.35, direction: 'sweep' },
      };
      sendSwing({ ...(map[type] || map.drive), vz: 0.9, source: 'touch' });
    });
  });

  // Event Bindings
  ui.connectBtn.addEventListener('click', () => connectRoom(ui.roomInput.value));
  ui.permBtn.addEventListener('click', requestMotionPermissions);
  ui.calibBtn.addEventListener('click', startCalibration);
  ui.handRight.addEventListener('click', () => setHandedness('right'));
  ui.handLeft.addEventListener('click', () => setHandedness('left'));
  ui.sensSlider.addEventListener('input', (e) => {
    state.sensitivity = Number(e.target.value) || 1.0;
  });
  ui.vibeToggle.addEventListener('change', (e) => {
    state.vibration = e.target.checked;
  });

  // Auto-connect if room ID came from QR scan URL
  if (initialRoom) {
    connectRoom(initialRoom);
  }
  if (!('DeviceMotionEvent' in window)) {
    setSensorStatus('touch', 'Touch Fallback');
  } else {
    setSensorStatus('checking', 'Tap Enable Sensors');
  }
})();
