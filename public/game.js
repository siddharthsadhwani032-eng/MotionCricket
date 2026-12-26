/**
 * MOTION CRICKET 3D — Core First-Person 3D Game Engine
 * - First-person batting camera with subtle breathing, head tracking, and impact shake
 * - Full 360° bat rotation mirrored from smartphone orientation
 * - Intelligent AI bowler choosing from 15 fast & 9 spin variations
 * - Complete shot recognition (27 shots across Ground, Lofted, Special)
 * - Slow-motion ball-follow replays for 4, 6, Wicket, and Catch
 * - Automatic running between wickets
 * - Keyboard/mouse fallback swing controls directly on TV if no phone is paired
 */
(function (global) {
  'use strict';

  class MotionCricketEngine {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.cb = callbacks;
      this.THREE = global.THREE;
      if (!this.THREE) {
        console.error('Three.js failed to load.');
        return;
      }

      this.settings = {
        handedness: 'right',
        graphics: 'high',
        timeOfDay: 'night',
        sensitivity: 1.0,
        powerScale: 1.0,
        cameraShake: true,
        fieldPreset: 'balanced',
      };

      this.mode = 'match';
      this.paused = false;
      this.isRunning = false;
      this.elapsed = 0;
      this.lastFrameTime = 0;

      // State machine: menu | intro | ready | runup | in_flight | ball_live | replay | outcome_pause
      this.phase = 'menu';
      this.phaseTimer = 0;
      this.deliveryCooldown = 0;
      this.pendingOutcome = null;

      // AI Bowling state
      this.bowlerIndex = 0;
      this.currentBowler = global.MC_CONSTANTS.BOWLERS[0];
      this.currentDelivery = null;
      this.recentDeliveries = [];
      this.playerShotHistory = [];
      this.legalBallsSeen = 0;

      // 360° Controller Orientation & Swing state
      this.controllerOri = { alpha: 0, beta: 0, gamma: 0, roll: 0, pitch: 0, yaw: 0 };
      this.swingAnim = { active: false, t: 0, dur: 0.42, dirX: 0, loft: 0.2, power: 0.8 };
      this.swingTriggeredThisBall = false;
      this.cameraShakeAmt = 0;

      // Automated runner animation
      this.runnerActive = false;
      this.runnerRuns = 0;
      this.runnerProgress = 0;

      // Replay Recorder
      this.replayFrames = [];
      this.replayActive = false;
      this.replayIdx = 0;
      this.replayType = '';

      this._initThree();
      this._initTrail();
      this._bindKeyboardFallback();
      this.lastFrameTime = performance.now();
      this._loop(this.lastFrameTime);
    }

    _initThree() {
      const THREE = this.THREE;
      const preset = global.MC_CONSTANTS.GRAPHICS_PRESETS[this.settings.graphics] || global.MC_CONSTANTS.GRAPHICS_PRESETS.high;

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: preset.antialias,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioMax));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = preset.shadows;
      if (THREE.PCFSoftShadowMap) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.ACESFilmicToneMapping && this.renderer.toneMapping !== undefined) {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
      }

      this.scene = new THREE.Scene();

      // First-person batsman eye-level camera (standing at popping crease looking down the pitch)
      this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.08, 420);
      this.baseCamPos = new THREE.Vector3(0.0, 1.66, global.MC_CONSTANTS.PITCH.batterZ + 0.15);
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(0, 1.05, -8.5);
      this.scene.add(this.camera);

      // Stadium, Bowler, Fielders, Runner
      this.stadium = new global.MC_STADIUM(THREE, this.scene, this.settings.graphics);
      this.bowler = new global.MC_CHARACTERS.BowlerController(THREE, this.scene, this.currentBowler);
      this.fielders = new global.MC_CHARACTERS.FielderManager(THREE, this.scene, this.settings.fieldPreset);

      // Animated Non-Striker / Automated Running Batter
      this.runnerRig = global.MC_CHARACTERS.buildHumanRig(THREE, {
        skin: '#c48b62',
        jersey: '#0284c7',
        accent: '#facc15',
        trouser: '#f8fafc',
        glove: true,
      });
      this.runnerRig.root.visible = false;
      this.scene.add(this.runnerRig.root);

      // Cricket Ball Mesh + Physics
      this.physics = new global.MC_PHYSICS(THREE);
      const ballTex = global.MC_TEXTURES.createCricketBallTexture(THREE);
      this.ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(global.MC_CONSTANTS.PITCH.ballRadius * 1.45, 20, 16), // slightly enhanced visibility on TV
        new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.32, metalness: 0.12 })
      );
      this.ballMesh.castShadow = true;
      this.ballMesh.visible = false;
      this.scene.add(this.ballMesh);

      // First-Person Hands, Gloves & Willow Bat attached to Camera Rig
      this.batRig = global.MC_CHARACTERS.createFirstPersonBatRig(THREE);
      this.batAnchor = new THREE.Group();
      this.batAnchor.add(this.batRig.pivot);
      this._applyHandednessOffset();
      this.camera.add(this.batAnchor);

      window.addEventListener('resize', () => this._onResize());
    }

    _initTrail() {
      const THREE = this.THREE;
      const geo = new THREE.BufferGeometry();
      const maxPts = 60;
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.95, linewidth: 2 });
      this.trailLine = new THREE.Line(geo, mat);
      this.trailLine.visible = false;
      this.scene.add(this.trailLine);
    }

    _updateTrail() {
      if (!this.physics.hitByBat && this.phase !== 'in_flight') {
        this.trailLine.visible = false;
        return;
      }
      const pts = this.physics.trail;
      if (pts.length < 2) return;
      this.trailLine.visible = true;
      const arr = this.trailLine.geometry.attributes.position.array;
      const count = Math.min(pts.length, 60);
      for (let i = 0; i < count; i++) {
        const p = pts[pts.length - count + i];
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y;
        arr[i * 3 + 2] = p.z;
      }
      this.trailLine.geometry.setDrawRange(0, count);
      this.trailLine.geometry.attributes.position.needsUpdate = true;
      this.trailLine.material.color.setHex(this.physics.hitByBat ? (this.physics.bounceCount === 0 ? 0xfacc15 : 0x38bdf8) : 0xff5555);
    }

    _applyHandednessOffset() {
      const sign = this.settings.handedness === 'left' ? -1 : 1;
      this.batAnchor.position.set(sign * 0.22, -0.32, -0.68);
      this.batRig.pivot.rotation.set(0.28, sign * -0.18, sign * 0.14);
    }

    _onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    _bindKeyboardFallback() {
      window.addEventListener('keydown', (e) => {
        if (this.paused || !['in_flight', 'runup'].includes(this.phase)) return;
        const k = e.key.toLowerCase();
        if (k === ' ' || k === 'arrowup' || k === 'w') {
          this.handleSwing({ vx: 0, vy: 0.7, vz: 1, power: 1.0, loftIntent: k === 'w' ? 0.85 : 0.2, direction: 'straight', source: 'keyboard' });
        } else if (k === 'arrowleft' || k === 'a') {
          this.handleSwing({ vx: -1, vy: 0.35, vz: 0.8, power: 0.92, loftIntent: 0.25, direction: 'leg', source: 'keyboard' });
        } else if (k === 'arrowright' || k === 'd') {
          this.handleSwing({ vx: 1, vy: 0.35, vz: 0.8, power: 0.92, loftIntent: 0.25, direction: 'off', source: 'keyboard' });
        } else if (k === 's' || k === 'arrowdown') {
          this.handleSwing({ vx: 0, vy: -0.2, vz: 0.4, power: 0.35, loftIntent: -0.2, direction: 'defend', source: 'keyboard' });
        } else if (k === 'q') {
          this.handleSwing({ vx: -1.1, vy: 0.6, vz: 0.6, power: 1.15, loftIntent: 0.7, direction: 'pull', source: 'keyboard' });
        } else if (k === 'e') {
          this.handleSwing({ vx: 1.1, vy: 0.5, vz: 0.5, power: 1.1, loftIntent: 0.45, direction: 'cut', source: 'keyboard' });
        }
      });
    }

    // -----------------------------------------------------------------------
    // Public Controls Called by TV UI / Socket Layer
    // -----------------------------------------------------------------------
    applySettings(next = {}) {
      Object.assign(this.settings, next);
      if (!this.THREE || !this.batAnchor) return;
      this._applyHandednessOffset();
      if (next.timeOfDay) this.stadium.setTimeOfDay(next.timeOfDay);
      if (next.fieldPreset) this.fielders.setFormation(next.fieldPreset);
      if (next.graphics) {
        const preset = global.MC_CONSTANTS.GRAPHICS_PRESETS[next.graphics] || global.MC_CONSTANTS.GRAPHICS_PRESETS.high;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioMax));
        this.renderer.shadowMap.enabled = preset.shadows;
        this.stadium.quality = next.graphics;
        this.stadium._buildCrowd(preset.crowdCount);
      }
    }

    startSession(mode = 'match') {
      this.mode = mode;
      this.paused = false;
      this.isRunning = true;
      this.legalBallsSeen = 0;
      this.bowlerIndex = 0;
      this.currentBowler = global.MC_CONSTANTS.BOWLERS[0];
      this.bowler.setProfile(this.currentBowler);
      this.fielders.reset();
      this.stadium.resetStumps();
      this.phase = 'ready';
      this.phaseTimer = 1.4;
      this.replayActive = false;
      if (global.MC_SOUND) global.MC_SOUND.unlock();
      if (this.cb.onBowlerChange) this.cb.onBowlerChange(this.currentBowler);
    }

    stopToMenu() {
      this.isRunning = false;
      this.paused = false;
      this.phase = 'menu';
      this.replayActive = false;
      this.ballMesh.visible = false;
      this.trailLine.visible = false;
      this.runnerRig.root.visible = false;
      this.stadium.resetStumps();
      this.fielders.reset();
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(0, 1.05, -8.5);
    }

    updateInStadiumScoreboards(m) {
      if (this.stadium && this.stadium.updateInStadiumBoards) this.stadium.updateInStadiumBoards(m);
    }

    togglePause(flag) {
      this.paused = typeof flag === 'boolean' ? flag : !this.paused;
      return this.paused;
    }

    updateOrientation(data) {
      const s = this.settings.sensitivity || 1.0;
      this.controllerOri.alpha = (data.alpha || 0) * s;
      this.controllerOri.beta = (data.beta || 0) * s;
      this.controllerOri.gamma = (data.gamma || 0) * s;
      this.controllerOri.roll = (data.roll || 0) * s;
      this.controllerOri.pitch = (data.pitch || 0) * s;
      this.controllerOri.yaw = (data.yaw || 0) * s;
    }

    // -----------------------------------------------------------------------
    // AI Bowling Intelligence
    // -----------------------------------------------------------------------
    _selectNextDelivery() {
      const pool = global.MC_CONSTANTS.DELIVERIES[this.currentBowler.category] || global.MC_CONSTANTS.DELIVERIES.fast;
      // Avoid repeating the last 2 deliveries
      let candidates = pool.filter((d) => !this.recentDeliveries.slice(-2).includes(d.id));
      if (candidates.length === 0) candidates = pool;

      // Adapt slightly to player shot history in Match/Challenge modes
      if (this.mode !== 'practice' && this.playerShotHistory.length >= 3) {
        const last = this.playerShotHistory.slice(-3);
        const loftedCount = last.filter((s) => s.lofted).length;
        if (loftedCount >= 2 && this.currentBowler.category === 'fast') {
          const surprise = candidates.filter((d) => ['bouncer', 'slower', 'yorker', 'wide_yorker'].includes(d.id));
          if (surprise.length > 0 && Math.random() < 0.65) {
            candidates = surprise;
          }
        }
      }

      // Challenge mode increases speed bias
      let choice = candidates[Math.floor(Math.random() * candidates.length)];
      if (this.mode === 'challenge') {
        choice = { ...choice, speedMin: choice.speedMin + 4, speedMax: choice.speedMax + 6 };
      }

      this.recentDeliveries.push(choice.id);
      if (this.recentDeliveries.length > 6) this.recentDeliveries.shift();
      return { ...choice, category: this.currentBowler.category };
    }

    _beginNextBall() {
      this.stadium.resetStumps();
      this.fielders.reset();
      this.runnerRig.root.visible = false;
      this.runnerActive = false;
      this.replayFrames = [];
      this.replayActive = false;
      this.swingTriggeredThisBall = false;
      this.pendingOutcome = null;
      this.ballMesh.visible = false;
      this.trailLine.visible = false;

      // Rotate bowler every 6 legal balls
      if (this.legalBallsSeen > 0 && this.legalBallsSeen % 6 === 0 && this.mode !== 'practice') {
        this.bowlerIndex = (this.bowlerIndex + 1) % global.MC_CONSTANTS.BOWLERS.length;
        this.currentBowler = global.MC_CONSTANTS.BOWLERS[this.bowlerIndex];
        this.bowler.setProfile(this.currentBowler);
        if (this.cb.onBowlerChange) this.cb.onBowlerChange(this.currentBowler);
      }

      this.currentDelivery = this._selectNextDelivery();
      this.phase = 'runup';
      this.phaseTimer = 0;
      this.bowler.startDelivery();

      if (this.cb.onDeliveryStart) {
        this.cb.onDeliveryStart({
          bowlerName: this.currentBowler.name,
          bowlerStyle: this.currentBowler.style,
          deliveryType: this.currentDelivery.name,
        });
      }
    }

    // -----------------------------------------------------------------------
    // Swing Recognition & Bat-Ball Physics Resolution
    // -----------------------------------------------------------------------
    handleSwing(swingData = {}) {
      if (this.paused || !this.isRunning) return;
      const sign = this.settings.handedness === 'left' ? -1 : 1;
      const power = Math.max(0.2, Math.min(1.4, (swingData.power || 0.8) * (this.settings.powerScale || 1.0)));

      // Trigger first-person bat swing visual immediately
      this.swingAnim = {
        active: true,
        t: 0,
        dur: 0.38,
        dirX: swingData.vx || 0,
        loft: swingData.loftIntent || 0.2,
        power,
      };
      if (global.MC_SOUND) global.MC_SOUND.playWhoosh();

      if (this.phase !== 'in_flight' || this.swingTriggeredThisBall || this.physics.hitByBat) return;
      this.swingTriggeredThisBall = true;

      // Check timing based on ball distance from batter's hitting plane (z ~ 8.45)
      const P = global.MC_CONSTANTS.PITCH;
      const hitZ = P.batterZ - 0.15;
      const distZ = hitZ - this.physics.pos.z; // positive = ball approaching (early), negative = ball past (late)
      const absDist = Math.abs(distZ);

      let timingLabel = 'MISSED';
      let quality = 0;
      let isEdge = false;
      let isMiss = false;

      if (absDist < 0.72) {
        timingLabel = 'PERFECT!';
        quality = 1.0;
      } else if (absDist < 1.38) {
        timingLabel = 'GOOD TIMING!';
        quality = 0.82;
      } else if (absDist < 2.25) {
        timingLabel = distZ > 0 ? 'EARLY!' : 'LATE!';
        quality = 0.56;
      } else if (absDist < 3.15) {
        timingLabel = 'EDGED!';
        quality = 0.32;
        isEdge = true;
      } else {
        timingLabel = 'MISSED!';
        isMiss = true;
      }

      if (isMiss) {
        if (this.cb.onShotFeedback) {
          this.cb.onShotFeedback({ timing: 'MISSED!', shotName: 'Swing & Miss', power: Math.round(power * 100) });
        }
        return;
      }

      // Recognize cricket shot from motion vector, loft intent & ball height
      const shotName = this._recognizeShot(swingData, this.physics.pos, sign);
      this.playerShotHistory.push({ shotName, lofted: swingData.loftIntent > 0.45 });
      if (this.playerShotHistory.length > 10) this.playerShotHistory.shift();

      // Calculate outgoing ball physics vector
      const exitSpeedMs = isEdge
        ? 16 + Math.random() * 10
        : (14 + power * 23) * (0.45 + quality * 0.58);

      let dirX = (swingData.vx || 0) * 0.82;
      if (isEdge) {
        dirX = sign * (0.55 + Math.random() * 0.35);
      } else if (Math.abs(dirX) < 0.08) {
        dirX = (Math.random() - 0.5) * 0.25;
      }

      let dirZ = isEdge ? 0.85 : -1.0;
      if (shotName.includes('Cut') || shotName.includes('Glance')) dirZ = -0.35;
      if (shotName.includes('Sweep') || shotName.includes('Pull') || shotName.includes('Hook')) dirZ = -0.45;
      if (shotName.includes('Ramp') || shotName.includes('Upper')) dirZ = 0.65;

      let elevDeg = 6;
      if (isEdge) {
        elevDeg = 22 + Math.random() * 18;
      } else if (shotName.includes('Defence') || shotName.includes('Block')) {
        elevDeg = 2;
      } else if (swingData.loftIntent > 0.52 || shotName.includes('Lofted') || shotName.includes('Slog')) {
        elevDeg = 24 + quality * 15 + (Math.random() - 0.4) * 6;
      } else if (swingData.loftIntent > 0.28) {
        elevDeg = 14 + Math.random() * 9;
      } else {
        elevDeg = 3 + Math.random() * 6;
      }

      const horizLen = Math.hypot(dirX, dirZ) || 1;
      const elevRad = (elevDeg * Math.PI) / 180;
      const horizSpeed = exitSpeedMs * Math.cos(elevRad);

      this.physics.vel.set(
        (dirX / horizLen) * horizSpeed,
        exitSpeedMs * Math.sin(elevRad),
        (dirZ / horizLen) * horizSpeed
      );
      this.physics.hitByBat = true;
      this.physics.bounceCount = 0; // reset bounce count post-bat for accurate 4 vs 6 detection!
      this.phase = 'ball_live';
      this.phaseTimer = 0;

      // Audio & Camera Punch
      if (global.MC_SOUND) {
        global.MC_SOUND.playBatImpact(quality, isEdge);
        if (quality >= 0.9 && power > 0.75) {
          global.MC_SOUND.playCrowdReaction('cheer');
        }
      }
      if (this.settings.cameraShake) {
        this.cameraShakeAmt = 0.03 + quality * power * 0.055;
      }

      const feedbackTiming = quality >= 0.98 && power > 0.85 ? 'CLEAN HIT!' : timingLabel;
      if (this.cb.onShotFeedback) {
        this.cb.onShotFeedback({
          timing: feedbackTiming,
          shotName,
          power: Math.round(power * 100),
          exitSpeedKmh: Math.round(exitSpeedMs * 3.6),
        });
      }
      this.pendingShotMeta = { shotName, timing: feedbackTiming };
    }

    _recognizeShot(swing, ballPos, handSign) {
      const x = (swing.vx || 0) * handSign; // normalized: +off-side, -leg-side
      const loft = swing.loftIntent || 0;
      const power = swing.power || 0.7;
      const highBall = ballPos.y > 1.25;
      const lowBall = ballPos.y < 0.55;

      if (swing.direction === 'defend' || (power < 0.4 && loft < 0.1)) {
        return ballPos.z < 7.8 ? 'Forward Defence' : 'Back-Foot Defence';
      }
      if (loft > 0.75 && power > 0.95 && x < -0.3) return 'Slog Sweep';
      if (loft > 0.7 && Math.abs(x) < 0.35) return 'Lofted Straight Drive';
      if (loft > 0.65 && x >= 0.35) return 'Lofted Cover Drive';
      if (loft > 0.65 && x <= -0.35) return 'Slog';
      if (highBall && x < -0.3) return power > 0.9 ? 'Hook Shot' : 'Pull Shot';
      if (highBall && x > 0.4) return loft > 0.45 ? 'Upper Cut' : 'Square Cut';
      if (lowBall && x < -0.35) return swing.direction === 'sweep' ? 'Sweep' : 'Paddle Sweep';
      if (swing.direction === 'reverse') return 'Reverse Sweep';
      if (swing.direction === 'ramp') return 'Ramp Shot';
      if (Math.abs(x) < 0.25) return 'Straight Drive';
      if (x >= 0.25 && x < 0.62) return 'Cover Drive';
      if (x >= 0.62 && x < 0.9) return 'Off Drive';
      if (x >= 0.9) return 'Square Drive';
      if (x <= -0.25 && x > -0.6) return 'On Drive';
      if (x <= -0.6 && x > -0.9) return 'Flick';
      return 'Leg Glance';
    }

    // -----------------------------------------------------------------------
    // Outcome Evaluation, Automatic Running & Cinematic Replays
    // -----------------------------------------------------------------------
    _concludeDelivery(outcome) {
      if (this.phase === 'outcome_pause' || this.phase === 'replay') return;

      const isWide = Boolean(this.currentDelivery?.isWide) && !this.physics.hitByBat;
      const finalOutcome = {
        extraType: isWide ? 'wide' : outcome.extraType || null,
        runsOffBat: isWide ? 0 : outcome.runsOffBat || 0,
        extraRuns: outcome.extraRuns || 0,
        isWicket: isWide ? false : Boolean(outcome.isWicket),
        wicketType: outcome.wicketType || null,
        speedKmh: this.physics.releaseSpeedKmh,
        shotName: this.pendingShotMeta?.shotName || (isWide ? 'Wide Left' : 'Leave'),
        timing: this.pendingShotMeta?.timing || (isWide ? 'WIDE' : 'MISSED'),
        deliveryType: this.currentDelivery?.name || 'Good Length',
        bowlerName: this.currentBowler.name,
      };
      this.pendingShotMeta = null;

      if (!finalOutcome.extraType) this.legalBallsSeen += 1;

      // Reactions & Sounds
      if (finalOutcome.isWicket) {
        this.bowler.celebrate();
        this.fielders.celebrateAll();
        this.stadium.triggerCrowdExcitement(1.0);
        if (global.MC_SOUND) {
          global.MC_SOUND.playCrowdReaction('wicket');
          global.MC_SOUND.playAnnouncement('wicket');
        }
      } else if (finalOutcome.runsOffBat === 6) {
        this.bowler.reactDisappointed();
        this.stadium.triggerCrowdExcitement(1.0);
        if (global.MC_SOUND) {
          global.MC_SOUND.playCrowdReaction('six');
          global.MC_SOUND.playAnnouncement('six');
        }
      } else if (finalOutcome.runsOffBat === 4) {
        this.bowler.reactDisappointed();
        this.stadium.triggerCrowdExcitement(0.82);
        if (global.MC_SOUND) {
          global.MC_SOUND.playCrowdReaction('four');
          global.MC_SOUND.playAnnouncement('four');
        }
      } else if (finalOutcome.runsOffBat > 0) {
        this.stadium.triggerCrowdExcitement(0.32);
        if (global.MC_SOUND) global.MC_SOUND.playCrowdReaction('light');
        // Trigger automated runner animation between wickets
        this.runnerActive = true;
        this.runnerRuns = finalOutcome.runsOffBat;
        this.runnerProgress = 0;
        this.runnerRig.root.visible = true;
      }

      if (this.stadium && this.stadium.showOutcomePopup) {
        if (finalOutcome.isWicket) this.stadium.showOutcomePopup('OUT!', '#f43f5e');
        else if (finalOutcome.runsOffBat === 6) this.stadium.showOutcomePopup('6', '#facc15');
        else if (finalOutcome.runsOffBat === 4) this.stadium.showOutcomePopup('4', '#38bdf8');
        else if (finalOutcome.runsOffBat > 0) this.stadium.showOutcomePopup(String(finalOutcome.runsOffBat), '#22c55e');
        else if (!finalOutcome.extraType) this.stadium.showOutcomePopup('0', '#94a3b8');
      }
      if (this.cb.onOutcome) this.cb.onOutcome(finalOutcome);

      // Launch slow-motion replay on Four, Six, or Wicket!
      const shouldReplay =
        (finalOutcome.runsOffBat === 4 || finalOutcome.runsOffBat === 6 || finalOutcome.isWicket) &&
        this.replayFrames.length > 18;

      if (shouldReplay) {
        this.replayActive = true;
        this.replayIdx = 0;
        this.replayType = finalOutcome.isWicket ? `${finalOutcome.wicketType.toUpperCase()} REPLAY` : finalOutcome.runsOffBat === 6 ? 'MASSIVE SIX REPLAY' : 'BOUNDARY FOUR REPLAY';
        this.phase = 'replay';
        this.phaseTimer = 0;
        if (this.cb.onReplayState) this.cb.onReplayState({ active: true, label: this.replayType });
      } else {
        this.phase = 'outcome_pause';
        this.phaseTimer = 2.0;
      }
    }

    _estimateSafeRuns(ballPos) {
      const dist = Math.hypot(ballPos.x, ballPos.z);
      if (dist >= 44) return 3;
      if (dist >= 29) return 2;
      if (dist >= 16) return 1;
      return 0;
    }

    // -----------------------------------------------------------------------
    // Main Frame Loop
    // -----------------------------------------------------------------------
    _loop(now) {
      requestAnimationFrame((t) => this._loop(t));
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      if (this.paused) {
        this.renderer.render(this.scene, this.camera);
        return;
      }

      this.elapsed += dt;
      this.stadium.update(dt, this.elapsed);

      if (this.phase === 'menu') {
        // Cinematic slow stadium orbit behind batter for live menu backdrop
        const a = this.elapsed * 0.14;
        this.camera.position.set(Math.sin(a) * 28, 11.5, Math.cos(a) * 32);
        this.camera.lookAt(0, 1.5, 0);
        this.batAnchor.visible = false;
      } else if (this.phase === 'replay' && this.replayActive) {
        this.batAnchor.visible = false;
        this.replayIdx += dt * 28; // slow-motion playback
        const idx = Math.floor(this.replayIdx);
        if (idx >= this.replayFrames.length) {
          this.replayActive = false;
          if (this.cb.onReplayState) this.cb.onReplayState({ active: false, label: '' });
          this.phase = 'outcome_pause';
          this.phaseTimer = 1.0;
          this.batAnchor.visible = true;
        } else {
          const f = this.replayFrames[idx];
          this.ballMesh.visible = true;
          this.ballMesh.position.copy(f.ballPos);
          // Smooth broadcast ball-follow camera
          this.camera.position.lerp(
            new this.THREE.Vector3(f.ballPos.x + 6.5, Math.max(2.6, f.ballPos.y + 3.2), f.ballPos.z + 8.5),
            0.14
          );
          this.camera.lookAt(f.ballPos);
        }
      } else {
        this.batAnchor.visible = true;
        this._updateFirstPersonCamera(dt);
        this._updateFirstPersonBat(dt);
        this._updateGameplayState(dt);
      }

      this._updateTrail();
      this.renderer.render(this.scene, this.camera);
    }

    _updateFirstPersonCamera(dt) {
      const breathY = Math.sin(this.elapsed * 1.9) * 0.012;
      const swayX = Math.sin(this.elapsed * 0.9) * 0.008;
      let shakeX = 0, shakeY = 0;
      if (this.cameraShakeAmt > 0.001) {
        shakeX = (Math.random() - 0.5) * this.cameraShakeAmt;
        shakeY = (Math.random() - 0.5) * this.cameraShakeAmt;
        this.cameraShakeAmt = Math.max(0, this.cameraShakeAmt - dt * 0.24);
      }
      this.camera.position.set(
        this.baseCamPos.x + swayX + shakeX,
        this.baseCamPos.y + breathY + shakeY,
        this.baseCamPos.z
      );

      // Steady pro batting camera (zero dizzy VR head movement — keeps stadium scoreboards & pitch locked!)
      if (this.phase === 'ball_live' && this.ballMesh.visible) {
        const panX = Math.max(-2.2, Math.min(2.2, this.ballMesh.position.x * 0.08));
        this.camera.lookAt(panX, 1.55, -22);
      } else {
        this.camera.lookAt(0, 1.55, -22);
      }
    }

    _updateFirstPersonBat(dt) {
      const sign = this.settings.handedness === 'left' ? -1 : 1;
      // Map 360° smartphone orientation smoothly onto the first-person bat pivot
      const degToRad = Math.PI / 180;
      let rx = 0.28 + (this.controllerOri.beta || 0) * degToRad * 0.85;
      let ry = sign * -0.18 + (this.controllerOri.alpha || 0) * degToRad * 0.75;
      let rz = sign * 0.14 - (this.controllerOri.gamma || 0) * degToRad * 0.9;

      if (this.swingAnim.active) {
        this.swingAnim.t += dt;
        const p = Math.min(1, this.swingAnim.t / this.swingAnim.dur);
        const arc = Math.sin(p * Math.PI);
        rx -= arc * (1.25 + this.swingAnim.loft * 0.7);
        ry += arc * (this.swingAnim.dirX * -0.75);
        rz += arc * (this.swingAnim.dirX * 0.95);
        if (p >= 1) this.swingAnim.active = false;
      }

      this.batRig.pivot.rotation.x += (rx - this.batRig.pivot.rotation.x) * Math.min(1, dt * 16);
      this.batRig.pivot.rotation.y += (ry - this.batRig.pivot.rotation.y) * Math.min(1, dt * 16);
      this.batRig.pivot.rotation.z += (rz - this.batRig.pivot.rotation.z) * Math.min(1, dt * 16);
    }

    _updateGameplayState(dt) {
      this.phaseTimer += dt;

      if (this.phase === 'ready') {
        if (this.phaseTimer >= 1.35) this._beginNextBall();
      } else if (this.phase === 'runup') {
        this.bowler.update(
          dt,
          () => {
            this.physics.launchDelivery(this.currentDelivery, this.currentBowler, this.settings.handedness);
            this.ballMesh.visible = true;
            this.phase = 'in_flight';
            this.phaseTimer = 0;
            if (this.cb.onBallReleased) {
              this.cb.onBallReleased({ speedKmh: Math.round(this.physics.releaseSpeedKmh) });
            }
          },
          () => {
            if (global.MC_SOUND && Math.random() < 0.25) global.MC_SOUND.playFootstep();
          }
        );
      } else if (this.phase === 'in_flight' || this.phase === 'ball_live') {
        this.bowler.update(dt);
        // Sub-step physics for accuracy at 150 km/h
        const subSteps = 3;
        const subDt = dt / subSteps;
        let lastEvent = null;
        for (let i = 0; i < subSteps; i++) {
          const ev = this.physics.step(subDt);
          if (ev) lastEvent = ev;
        }
        this.ballMesh.position.copy(this.physics.pos);
        this.ballMesh.rotation.x += dt * 18;
        this.ballMesh.rotation.z += dt * (this.physics.seamBreak * 6);

        // Save frame for cinematic replay
        if (this.replayFrames.length < 180) {
          this.replayFrames.push({ ballPos: this.physics.pos.clone() });
        }

        if (lastEvent?.type === 'bounce' && global.MC_SOUND) {
          global.MC_SOUND.playBounce(lastEvent.intensity);
        }
        if (lastEvent?.type === 'stumps') {
          this.stadium.dislodgeBatterStumps();
          if (global.MC_SOUND) global.MC_SOUND.playStumps();
          this._concludeDelivery({ isWicket: true, wicketType: 'Bowled' });
          return;
        }
        if (lastEvent?.type === 'boundary') {
          this._concludeDelivery({ runsOffBat: lastEvent.runs });
          return;
        }

        // Update AI fielders
        const fRes = this.fielders.update(dt, this.elapsed, this.physics);
        if (fRes.caught) {
          this._concludeDelivery({ isWicket: true, wicketType: `Caught (${fRes.fielder})` });
          return;
        }
        if (fRes.stopped || lastEvent?.type === 'stopped' || (this.phase === 'ball_live' && this.phaseTimer > 5.0)) {
          const runs = this._estimateSafeRuns(this.physics.pos);
          this._concludeDelivery({ runsOffBat: runs });
          return;
        }

        // Ball passed batter without hitting bat or stumps
        if (this.phase === 'in_flight' && this.physics.pos.z > global.MC_CONSTANTS.PITCH.batterStumpZ + 2.2) {
          if (!this.swingTriggeredThisBall && this.physics.checkLBW(this.settings.handedness)) {
            this._concludeDelivery({ isWicket: true, wicketType: 'LBW' });
          } else {
            this._concludeDelivery({ runsOffBat: 0 });
          }
        }
      } else if (this.phase === 'outcome_pause') {
        // Animate automatic running between wickets during pause
        if (this.runnerActive) {
          this.runnerProgress += dt * 0.9;
          const legCycle = Math.sin(this.elapsed * 16);
          const trip = Math.min(this.runnerRuns, this.runnerProgress * 2);
          const zNorm = trip % 2 <= 1 ? trip % 1 : 1 - (trip % 1);
          const P = global.MC_CONSTANTS.PITCH;
          this.runnerRig.root.position.set(1.15, 0, P.poppingCreaseZ - zNorm * (P.length - 2.4));
          this.runnerRig.leftLeg.rotation.x = legCycle * 0.7;
          this.runnerRig.rightLeg.rotation.x = -legCycle * 0.7;
          this.runnerRig.leftArm.rotation.x = -legCycle * 0.6;
          this.runnerRig.rightArm.rotation.x = legCycle * 0.6;
        }
        if (this.phaseTimer >= 2.2) {
          if (this.cb.isMatchOver && this.cb.isMatchOver()) {
            this.phase = 'menu';
            return;
          }
          this._beginNextBall();
        }
      }
    }
  }

  global.MotionCricketEngine = MotionCricketEngine;
})(window);
