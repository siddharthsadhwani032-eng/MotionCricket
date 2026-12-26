/**
 * MOTION CRICKET 3D — Smart TV UI & Socket.IO Orchestrator (Crash-Proof Edition)
 * Attaches all button listeners FIRST before starting WebGL / Socket.IO so UI ALWAYS works.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'mc3d_settings_v1';
  const defaultSettings = {
    overs: 5,
    mode: 'match',
    handedness: 'right',
    graphics: 'high',
    timeOfDay: 'night',
    fieldPreset: 'balanced',
    sensitivity: 1.0,
    powerScale: 1.0,
    cameraShake: true,
    crowdVol: 0.65,
    sfxVol: 0.85,
    annVol: 0.75,
  };

  let settings = { ...defaultSettings };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    settings = { ...settings, ...saved };
  } catch (_e) {}

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (_e) {}
  }

  const $ = (id) => document.getElementById(id);

  let socket = null;
  let roomId = null;
  let currentMatch = null;
  let feedbackTimeout = null;
  let engine = null;

  function on(id, event, handler) {
    const el = $(id);
    if (el) el.addEventListener(event, handler);
  }

  function hideAllModals() {
    document.querySelectorAll('.modal-overlay').forEach((el) => el.classList.add('hidden'));
  }

  function openModal(id) {
    hideAllModals();
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }

  function updateMatchUI(m) {
    if (!m) return;
    currentMatch = m;
    const stats = m.stats || { oversText: '0.0', runRate: 0, strikeRate: 0, requiredRunRate: null };
    if ($('sbTeam')) $('sbTeam').textContent = m.teamName || 'SIDDHARTH XI';
    if ($('sbScore')) $('sbScore').textContent = `${m.runs}/${m.wickets}`;
    if ($('sbOvers')) $('sbOvers').textContent = m.mode === 'practice' ? `${stats.oversText} OVERS (PRACTICE)` : `${stats.oversText} / ${m.totalOvers}.0 OVERS`;
    if ($('sbRR')) $('sbRR').textContent = Number(stats.runRate).toFixed(2);
    if ($('sbSR')) $('sbSR').textContent = Number(stats.strikeRate).toFixed(1);
    if ($('sb4s6s')) $('sb4s6s').textContent = `${m.fours} / ${m.sixes}`;

    if ($('sbReqWrap')) {
      if (stats.requiredRunRate !== null && m.target) {
        $('sbReqWrap').classList.remove('hidden');
        if ($('sbRRR')) $('sbRRR').textContent = `${stats.requiredRunRate.toFixed(2)} (Target ${m.target})`;
      } else {
        $('sbReqWrap').classList.add('hidden');
      }
    }

    const ballsWrap = $('sbLastBalls');
    if (ballsWrap) {
      ballsWrap.innerHTML = '';
      (m.lastBalls || []).slice(-8).forEach((b) => {
        const chip = document.createElement('span');
        chip.className = 'ball-chip' + (b === '6' ? ' six' : b === '4' ? ' four' : b === 'W' ? ' wkt' : '');
        chip.textContent = b;
        ballsWrap.appendChild(chip);
      });
    }

    if (engine && typeof engine.updateInStadiumScoreboards === 'function') {
      engine.updateInStadiumScoreboards({
        runs: m.runs, wickets: m.wickets, oversText: stats.oversText,
        runRate: stats.runRate, fours: m.fours, sixes: m.sixes, lastBalls: m.lastBalls,
      });
    }
    if (m.mode !== 'practice' && m.isMatchOver) {
      showMatchResults(m);
    }
  }

  function applyLocalOutcome(outcome) {
    if (!currentMatch) {
      currentMatch = {
        mode: settings.mode, teamName: 'SIDDHARTH XI', batterName: 'SIDDHARTH',
        totalOvers: settings.overs, target: settings.mode === 'challenge' ? settings.overs * 12 : null,
        runs: 0, wickets: 0, legalBalls: 0, fours: 0, sixes: 0, ballsFaced: 0, lastBalls: [],
        isMatchOver: false, resultText: '', stats: { oversText: '0.0', runRate: 0, strikeRate: 0, requiredRunRate: null },
      };
    }
    const m = currentMatch;
    if (!outcome.extraType) {
      m.legalBalls += 1;
      m.ballsFaced += 1;
      if (outcome.isWicket) {
        m.wickets += 1;
        m.lastBalls.push('W');
      } else {
        m.runs += outcome.runsOffBat;
        if (outcome.runsOffBat === 4) m.fours += 1;
        if (outcome.runsOffBat === 6) m.sixes += 1;
        m.lastBalls.push(String(outcome.runsOffBat));
      }
    } else {
      m.runs += 1 + (outcome.extraRuns || 0);
      m.lastBalls.push(outcome.extraType === 'wide' ? 'Wd' : 'Nb');
    }
    if (m.lastBalls.length > 10) m.lastBalls.shift();
    const ov = m.legalBalls / 6;
    m.stats = {
      oversText: `${Math.floor(m.legalBalls / 6)}.${m.legalBalls % 6}`,
      runRate: ov > 0 ? Number((m.runs / ov).toFixed(2)) : 0,
      strikeRate: m.ballsFaced > 0 ? Number(((m.runs / m.ballsFaced) * 100).toFixed(1)) : 0,
      requiredRunRate: null,
    };
    if (m.mode !== 'practice' && (m.wickets >= 10 || m.legalBalls >= m.totalOvers * 6)) {
      m.isMatchOver = true;
      m.resultText = `INNINGS COMPLETE — ${m.runs}/${m.wickets}`;
    }
    updateMatchUI(m);
  }

  function showMatchResults(m) {
    if ($('hudLayer')) $('hudLayer').classList.add('hidden');
    if ($('resScore')) $('resScore').textContent = `${m.runs}/${m.wickets}`;
    if ($('resOvers')) $('resOvers').textContent = `${m.stats?.oversText || '0.0'} Overs`;
    if ($('resText')) $('resText').textContent = m.resultText || 'INNINGS COMPLETE';
    if ($('resFours')) $('resFours').textContent = m.fours;
    if ($('resSixes')) $('resSixes').textContent = m.sixes;
    if ($('resSR')) $('resSR').textContent = m.stats?.strikeRate ?? 0;
    if ($('resBestShot')) $('resBestShot').textContent = m.bestShot ? `${m.bestShot.shotName} (${m.bestShot.runsOffBat} runs)` : '—';
    openModal('resultsModal');
  }

  function launchMode(mode) {
    settings.mode = mode;
    saveSettings();
    hideAllModals();
    if ($('mainMenu')) $('mainMenu').classList.add('hidden');
    if ($('hudLayer')) $('hudLayer').classList.remove('hidden');

    const opener = (window.MC_CONSTANTS && window.MC_CONSTANTS.BOWLERS && window.MC_CONSTANTS.BOWLERS[0].name) || 'A. SHARMA';
    if ($('introModeTitle')) {
      $('introModeTitle').textContent = mode === 'practice' ? 'UNLIMITED PRACTICE NETS' : mode === 'challenge' ? 'TARGET CHASE CHALLENGE' : `${settings.overs}-OVER PROFESSIONAL MATCH`;
    }
    if ($('introDetails')) {
      $('introDetails').textContent = `${settings.handedness.toUpperCase()}-HANDED • ${settings.timeOfDay.toUpperCase()} CONDITIONS • ${opener} OPENING BOWLING`;
    }
    if ($('matchIntro')) $('matchIntro').classList.remove('hidden');

    if (socket && socket.connected && roomId) {
      socket.emit('match:start', {
        mode,
        overs: settings.overs,
        handedness: settings.handedness,
      });
    } else {
      currentMatch = {
        mode, teamName: 'SIDDHARTH XI', batterName: 'SIDDHARTH',
        totalOvers: settings.overs, target: mode === 'challenge' ? settings.overs * 12 : null,
        runs: 0, wickets: 0, legalBalls: 0, fours: 0, sixes: 0, ballsFaced: 0, lastBalls: [],
        isMatchOver: false, resultText: '', stats: { oversText: '0.0', runRate: 0, strikeRate: 0, requiredRunRate: null },
      };
      updateMatchUI(currentMatch);
    }

    setTimeout(() => {
      if ($('matchIntro')) $('matchIntro').classList.add('hidden');
      if (engine && typeof engine.startSession === 'function') {
        try { engine.startSession(mode); } catch (err) { console.error('Engine start error:', err); }
      }
    }, 2000);
  }

  function returnToMenu() {
    if (engine && typeof engine.stopToMenu === 'function') {
      try { engine.stopToMenu(); } catch (_e) {}
    }
    hideAllModals();
    if ($('hudLayer')) $('hudLayer').classList.add('hidden');
    if ($('matchIntro')) $('matchIntro').classList.add('hidden');
    if ($('mainMenu')) $('mainMenu').classList.remove('hidden');
  }

  function syncSettingsUI() {
    if ($('optOvers')) $('optOvers').value = String(settings.overs);
    if ($('optHand')) $('optHand').value = settings.handedness;
    if ($('optGraphics')) $('optGraphics').value = settings.graphics;
    if ($('optTime')) $('optTime').value = settings.timeOfDay;
    if ($('optField')) $('optField').value = settings.fieldPreset;
    if ($('optSens')) $('optSens').value = String(settings.sensitivity);
    if ($('optShake')) $('optShake').checked = settings.cameraShake;
    if ($('optCrowdVol')) $('optCrowdVol').value = String(settings.crowdVol);
    if ($('optSfxVol')) $('optSfxVol').value = String(settings.sfxVol);
    if ($('optAnnVol')) $('optAnnVol').value = String(settings.annVol);
  }

  // -------------------------------------------------------------------------
  // 1. ATTACH ALL UI EVENT LISTENERS FIRST (Guaranteed Clickable!)
  // -------------------------------------------------------------------------
  syncSettingsUI();
  on('btnPlay', 'click', () => launchMode('match'));
  on('btnPractice', 'click', () => launchMode('practice'));
  on('btnChallenge', 'click', () => launchMode('challenge'));
  on('btnController', 'click', () => openModal('qrModal'));
  on('btnSettings', 'click', () => openModal('settingsModal'));
  on('btnHowTo', 'click', () => openModal('howToModal'));
  on('btnAbout', 'click', () => openModal('aboutModal'));

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => hideAllModals());
  });

  on('btnPause', 'click', () => {
    if (engine && typeof engine.togglePause === 'function') engine.togglePause(true);
    openModal('pauseModal');
  });
  on('btnResume', 'click', () => {
    hideAllModals();
    if (engine && typeof engine.togglePause === 'function') engine.togglePause(false);
  });
  on('btnRestart', 'click', () => launchMode(settings.mode));
  on('btnMainMenu', 'click', returnToMenu);
  on('btnPlayAgain', 'click', () => launchMode(settings.mode));
  on('btnResMenu', 'click', returnToMenu);
  on('btnRecalib', 'click', () => {
    if (socket && socket.connected) socket.emit('tv:request_recalibrate');
  });

  on('btnSaveSettings', 'click', () => {
    settings.overs = Math.max(1, Math.min(50, Number($('optOvers')?.value) || 5));
    settings.handedness = $('optHand')?.value || 'right';
    settings.graphics = $('optGraphics')?.value || 'high';
    settings.timeOfDay = $('optTime')?.value || 'night';
    settings.fieldPreset = $('optField')?.value || 'balanced';
    settings.sensitivity = Number($('optSens')?.value) || 1.0;
    settings.cameraShake = Boolean($('optShake')?.checked);
    settings.crowdVol = Number($('optCrowdVol')?.value ?? 0.65);
    settings.sfxVol = Number($('optSfxVol')?.value ?? 0.85);
    settings.annVol = Number($('optAnnVol')?.value ?? 0.75);
    saveSettings();

    if (engine && typeof engine.applySettings === 'function') {
      try { engine.applySettings(settings); } catch (_e) {}
    }
    if (window.MC_SOUND) {
      window.MC_SOUND.setVolumes({
        crowd: settings.crowdVol,
        sfx: settings.sfxVol,
        announcements: settings.annVol,
      });
    }
    if (socket && socket.connected) {
      socket.emit('tv:settings', { handedness: settings.handedness });
    }
    hideAllModals();
  });

  // -------------------------------------------------------------------------
  // 2. SAFELY INITIALIZE 3D ENGINE (Never crashes UI buttons!)
  // -------------------------------------------------------------------------
  try {
    if (window.THREE && window.MotionCricketEngine) {
      const canvas = $('gameCanvas');
      engine = new window.MotionCricketEngine(canvas, {
        onBowlerChange: (bowler) => {
          if ($('bowlerNameHud')) $('bowlerNameHud').textContent = bowler.name;
          if ($('bowlerStyleHud')) $('bowlerStyleHud').textContent = bowler.style;
        },
        onDeliveryStart: (info) => {
          if ($('bowlerNameHud')) $('bowlerNameHud').textContent = info.bowlerName;
          if ($('bowlerStyleHud')) $('bowlerStyleHud').textContent = `${info.bowlerStyle} • ${info.deliveryType}`;
          if ($('ballSpeedHud')) $('ballSpeedHud').textContent = '-- km/h';
          if ($('deliveryResultHud')) $('deliveryResultHud').textContent = 'RUN-UP';
        },
        onBallReleased: ({ speedKmh }) => {
          if ($('ballSpeedHud')) $('ballSpeedHud').textContent = `${speedKmh} km/h`;
          if ($('deliveryResultHud')) $('deliveryResultHud').textContent = 'IN FLIGHT';
        },
        onShotFeedback: (fb) => {
          const box = $('shotFeedback');
          if (!box) return;
          if ($('fbTiming')) $('fbTiming').textContent = fb.timing;
          if ($('fbShot')) $('fbShot').textContent = fb.shotName + (fb.exitSpeedKmh ? ` • ${fb.exitSpeedKmh} km/h` : '');
          box.className = 'shot-feedback show ' + (fb.timing.includes('PERFECT') || fb.timing.includes('CLEAN') ? 'fb-perfect' : fb.timing.includes('MISS') ? 'fb-miss' : 'fb-good');
          clearTimeout(feedbackTimeout);
          feedbackTimeout = setTimeout(() => box.classList.remove('show'), 1800);
        },
        onReplayState: ({ active, label }) => {
          const badge = $('replayBadge');
          if (!badge) return;
          badge.classList.toggle('hidden', !active);
          if (active && $('replayLabel')) $('replayLabel').textContent = label || 'CINEMATIC REPLAY';
        },
        onOutcome: (outcome) => {
          if ($('deliveryResultHud')) {
            $('deliveryResultHud').textContent = outcome.isWicket
              ? `WICKET: ${outcome.wicketType}`
              : outcome.extraType
                ? outcome.extraType.toUpperCase()
                : outcome.runsOffBat === 6
                  ? 'SIX!'
                  : outcome.runsOffBat === 4
                    ? 'FOUR!'
                    : `${outcome.runsOffBat} RUN${outcome.runsOffBat === 1 ? '' : 'S'}`;
          }
          if (socket && socket.connected && roomId) {
            socket.emit('match:outcome', outcome);
          } else {
            applyLocalOutcome(outcome);
          }
        },
        isMatchOver: () => Boolean(currentMatch && currentMatch.mode !== 'practice' && currentMatch.isMatchOver),
      });
      engine.applySettings(settings);
    } else {
      console.warn('Three.js not loaded yet — UI stays active.');
      if ($('phoneStatusPill')) $('phoneStatusPill').textContent = 'WebGL / Three.js loading issue';
    }
  } catch (err) {
    console.error('3D Engine initialization error:', err);
    if ($('deliveryResultHud')) $('deliveryResultHud').textContent = '3D ERR: ' + (err.message || err);
    if ($('phoneStatusPill')) $('phoneStatusPill').textContent = '3D Error: ' + (err.message || 'Check WebGL');
  }

  if (window.MC_SOUND) {
    window.MC_SOUND.setVolumes({
      crowd: settings.crowdVol,
      sfx: settings.sfxVol,
      announcements: settings.annVol,
    });
  }

  // -------------------------------------------------------------------------
  // 3. SAFELY INITIALIZE SOCKET.IO & QR PAIRING
  // -------------------------------------------------------------------------
  async function initRoomAndSocket() {
    try {
      const resp = await fetch('/api/room/create', { method: 'POST' });
      const data = await resp.json();
      roomId = data.roomId;
      if ($('roomCodeText')) $('roomCodeText').textContent = roomId;

      const qrResp = await fetch(`/api/room/${encodeURIComponent(roomId)}/qr`);
      const qrData = await qrResp.json();
      if (qrData.qrDataUrl && $('qrImage')) {
        $('qrImage').src = qrData.qrDataUrl;
      }
      if (qrData.pairingUrl && $('pairingUrlText')) {
        $('pairingUrlText').textContent = qrData.pairingUrl;
      }

      if (typeof window.io === 'function') {
        socket = window.io({ reconnection: true, reconnectionAttempts: Infinity });
        socket.on('connect', () => {
          socket.emit('tv:join', { roomId }, (ack) => {
            if (ack && ack.ok) updateMatchUI(ack.match);
          });
        });

        socket.on('room:status', (snap) => {
          const connected = Boolean(snap && snap.phoneConnected);
          if ($('phoneStatusPill')) {
            $('phoneStatusPill').textContent = connected ? 'Phone Connected ✓' : 'Waiting for Phone…';
            $('phoneStatusPill').className = `status-pill ${connected ? 'connected' : ''}`;
          }
          if ($('qrStatusBadge')) {
            $('qrStatusBadge').textContent = connected ? 'PHONE PAIRED & READY' : 'SCAN TO PAIR SMARTPHONE';
            $('qrStatusBadge').classList.toggle('paired', connected);
          }
        });

        socket.on('phone:connected', () => {
          if (window.MC_SOUND) window.MC_SOUND.playAnnouncement('over');
        });

        socket.on('phone:disconnected', () => {
          if ($('phoneStatusPill')) {
            $('phoneStatusPill').textContent = 'Phone Disconnected';
            $('phoneStatusPill').className = 'status-pill';
          }
        });

        socket.on('controller:orientation', (data) => {
          if (engine && typeof engine.updateOrientation === 'function') engine.updateOrientation(data);
        });
        socket.on('controller:swing', (data) => {
          if (engine && typeof engine.handleSwing === 'function') engine.handleSwing(data);
        });
        socket.on('controller:calibration', (data) => {
          if (data.calibrated && $('phoneStatusPill')) {
            $('phoneStatusPill').textContent = 'Phone Calibrated ✓';
          }
        });

        socket.on('match:state', (snap) => {
          if (snap && snap.match) updateMatchUI(snap.match);
        });
      }
    } catch (err) {
      console.warn('Pairing server unavailable, running in local TV mode.', err.message);
      if ($('phoneStatusPill')) $('phoneStatusPill').textContent = 'Local Keyboard Mode';
    }
  }

  initRoomAndSocket();
})();
