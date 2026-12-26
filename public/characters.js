/**
 * MOTION CRICKET 3D — Realistic Human Characters & First-Person Bat Rig
 * - First-person batting gloves, hands & willow bat (with SIDDHARTH branding on back)
 * - Articulated human-proportioned AI bowler with run-up, gather, release & reactions
 * - 11 AI fielders (WK crouching, slips, ring, deep fielders)
 * - Automated batting runner animated between the wickets
 */
(function (global) {
  'use strict';

  function buildHumanRig(THREE, opts = {}) {
    const skinColor = opts.skin || '#c68d65';
    const hairColor = opts.hair || '#181412';
    const jerseyColor = opts.jersey || '#1b3f8b';
    const trouserColor = opts.trouser || '#f1f5f9';
    const accentColor = opts.accent || '#38bdf8';

    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });
    const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.72 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: trouserColor, roughness: 0.76 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    // Pelvis / Hips
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), trouserMat);
    pelvis.position.y = 0.94;
    pelvis.castShadow = true;
    root.add(pelvis);

    // Torso (athletic tapered chest)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), jerseyMat);
    torso.position.y = 1.28;
    torso.castShadow = true;
    root.add(torso);

    // Jersey chest stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.08, 0.25), accentMat);
    stripe.position.y = 1.38;
    root.add(stripe);

    // Head & Facial features
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), skinMat);
    neck.position.y = 1.60;
    root.add(neck);

    const head = new THREE.Group();
    head.position.y = 1.75;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
    skull.scale.set(0.92, 1.08, 0.98);
    skull.castShadow = true;
    head.add(skull);

    // Hair cap
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 0.025;
    hair.rotation.x = -0.15;
    head.add(hair);

    // Nose & Eyes
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.04), skinMat);
    nose.position.set(0, -0.01, 0.12);
    head.add(nose);
    [-0.042, 0.042].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeMat);
      eye.position.set(ex, 0.02, 0.112);
      head.add(eye);
    });
    root.add(head);

    // Arms (pivoted at shoulders)
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.27, 1.50, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.26, 10), jerseyMat);
      sleeve.position.y = -0.13;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.29, 10), skinMat);
      forearm.position.y = -0.39;
      forearm.castShadow = true;
      pivot.add(forearm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), opts.glove ? new THREE.MeshStandardMaterial({ color: 0xf8fafc }) : skinMat);
      hand.position.y = -0.55;
      pivot.add(hand);
      return pivot;
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    root.add(leftArm, rightArm);

    // Legs (pivoted at hips)
    const makeLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.11, 0.90, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.44, 10), trouserMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      pivot.add(thigh);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.42, 10), trouserMat);
      shin.position.y = -0.62;
      shin.castShadow = true;
      pivot.add(shin);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoeMat);
      shoe.position.set(0, -0.86, 0.05);
      pivot.add(shoe);
      return pivot;
    };

    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    root.add(leftLeg, rightLeg);

    return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg };
  }

  /**
   * First-person batting hands, padded gloves, and ultra-detailed English willow bat
   * with bold "SIDDHARTH" branding on the back face.
   */
  function createFirstPersonBatRig(THREE) {
    const T = global.MC_TEXTURES.createWillowBatTextures(THREE);
    const pivot = new THREE.Group();

    const bladeGeo = new THREE.BoxGeometry(0.112, 0.56, 0.048);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd4b072, roughness: 0.65 });
    const frontMat = new THREE.MeshStandardMaterial({ map: T.frontMap, roughness: 0.55 });
    const backMat = new THREE.MeshStandardMaterial({ map: T.backMap, roughness: 0.38, metalness: 0.18 });

    // Order in BoxGeometry: +X, -X, +Y, -Y, +Z (facing camera/back of bat), -Z (facing bowler/front face)
    const blade = new THREE.Mesh(bladeGeo, [edgeMat, edgeMat, edgeMat, edgeMat, backMat, frontMat]);
    blade.position.set(0, -0.36, 0);
    blade.castShadow = true;
    pivot.add(blade);

    // Subtle ridge spine on back of bat
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.44, 0.015),
      new THREE.MeshStandardMaterial({ color: 0x0f2354, roughness: 0.3, metalness: 0.4 })
    );
    spine.position.set(0, -0.32, 0.028);
    pivot.add(spine);

    // Handle + Rubber Grip
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 0.28, 12),
      new THREE.MeshStandardMaterial({ map: T.gripMap, roughness: 0.78 })
    );
    handle.position.set(0, 0.05, 0);
    handle.castShadow = true;
    pivot.add(handle);

    // Top & Bottom Batting Gloves holding the handle
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const gloveTrim = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    const makeGlove = (yPos, sideOffset) => {
      const g = new THREE.Group();
      g.position.set(sideOffset, yPos, 0.02);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.085), gloveMat);
      palm.castShadow = true;
      g.add(palm);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.028, 0.09), gloveTrim);
      pad.position.set(0, 0.018, 0.015);
      g.add(pad);
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.09, 10), cuffMat);
      wrist.rotation.z = sideOffset > 0 ? -Math.PI / 2.2 : Math.PI / 2.2;
      wrist.position.set(sideOffset * 1.4, -0.01, 0.02);
      g.add(wrist);
      return g;
    };

    const topGlove = makeGlove(0.11, -0.02);
    const bottomGlove = makeGlove(0.01, 0.025);
    pivot.add(topGlove, bottomGlove);

    return { pivot, blade, topGlove, bottomGlove };
  }

  class BowlerController {
    constructor(THREE, scene, profile) {
      this.THREE = THREE;
      this.scene = scene;
      this.profile = profile;
      this.rig = buildHumanRig(THREE, profile);
      this.scene.add(this.rig.root);
      this.state = 'idle'; // idle | runup | deliver | followthrough | celebrate | disappointed
      this.timer = 0;
      this.releaseTriggered = false;
      this.startZ = -21.5;
      this.releaseZ = global.MC_CONSTANTS.PITCH.bowlerStumpZ + 0.65;
      this.reset();
    }

    setProfile(profile) {
      this.scene.remove(this.rig.root);
      this.profile = profile;
      this.rig = buildHumanRig(this.THREE, profile);
      this.scene.add(this.rig.root);
      this.reset();
    }

    reset() {
      this.state = 'idle';
      this.timer = 0;
      this.releaseTriggered = false;
      const armSign = this.profile.arm === 'left' ? -1 : 1;
      this.rig.root.position.set(armSign * 0.4, 0, this.startZ);
      this.rig.root.rotation.set(0, 0, 0);
      this.rig.leftArm.rotation.set(0, 0, 0);
      this.rig.rightArm.rotation.set(0, 0, 0);
      this.rig.leftLeg.rotation.set(0, 0, 0);
      this.rig.rightLeg.rotation.set(0, 0, 0);
      this.rig.torso.rotation.set(0, 0, 0);
    }

    startDelivery() {
      this.reset();
      this.state = 'runup';
    }

    celebrate() {
      this.state = 'celebrate';
      this.timer = 0;
    }

    reactDisappointed() {
      this.state = 'disappointed';
      this.timer = 0;
    }

    update(dt, onRelease, onStep) {
      this.timer += dt;
      const r = this.rig;
      const arm = this.profile.arm === 'left' ? r.leftArm : r.rightArm;
      const nonArm = this.profile.arm === 'left' ? r.rightArm : r.leftArm;
      const runDuration = this.profile.category === 'fast' ? 1.85 : 1.35;

      if (this.state === 'idle') {
        r.leftArm.rotation.x = Math.sin(this.timer * 2.0) * 0.05;
        r.rightArm.rotation.x = -Math.sin(this.timer * 2.0) * 0.05;
      } else if (this.state === 'runup') {
        const p = Math.min(1, this.timer / runDuration);
        r.root.position.z = this.startZ + (this.releaseZ - this.startZ) * p;
        const strideFreq = this.profile.category === 'fast' ? 16 : 11;
        const s = Math.sin(this.timer * strideFreq);
        r.leftLeg.rotation.x = s * 0.72;
        r.rightLeg.rotation.x = -s * 0.72;
        r.leftArm.rotation.x = -s * 0.55;
        r.rightArm.rotation.x = s * 0.55;
        r.root.position.y = Math.abs(Math.cos(this.timer * strideFreq)) * 0.08;
        if (onStep && Math.abs(s) > 0.96) onStep();

        if (p >= 1) {
          this.state = 'deliver';
          this.timer = 0;
        }
      } else if (this.state === 'deliver') {
        const dp = Math.min(1, this.timer / 0.34);
        arm.rotation.x = -Math.PI * 0.15 - dp * Math.PI * 1.65;
        nonArm.rotation.x = -0.7 + dp * 1.1;
        r.torso.rotation.x = dp * 0.25;
        r.root.position.z += dt * 2.8;
        r.root.position.y = Math.sin(dp * Math.PI) * 0.22;

        if (dp >= 0.62 && !this.releaseTriggered) {
          this.releaseTriggered = true;
          if (onRelease) onRelease();
        }
        if (dp >= 1) {
          this.state = 'followthrough';
          this.timer = 0;
        }
      } else if (this.state === 'followthrough') {
        const fp = Math.min(1, this.timer / 1.0);
        r.root.position.z += dt * (2.6 * (1 - fp));
        r.torso.rotation.x = 0.25 * (1 - fp);
        arm.rotation.x = Math.PI * 0.25 * (1 - fp);
        r.leftLeg.rotation.x *= 0.88;
        r.rightLeg.rotation.x *= 0.88;
        if (fp >= 1) this.state = 'idle';
      } else if (this.state === 'celebrate') {
        r.leftArm.rotation.x = -Math.PI * 0.85;
        r.rightArm.rotation.x = -Math.PI * 0.85;
        r.leftArm.rotation.z = -0.35;
        r.rightArm.rotation.z = 0.35;
        r.root.position.y = Math.abs(Math.sin(this.timer * 7)) * 0.28;
      } else if (this.state === 'disappointed') {
        r.leftArm.rotation.x = -0.5;
        r.rightArm.rotation.x = -0.5;
        r.torso.rotation.x = 0.15;
        r.head.rotation.x = 0.25;
      }
    }
  }

  class FielderManager {
    constructor(THREE, scene, presetName = 'balanced') {
      this.THREE = THREE;
      this.scene = scene;
      this.fielders = [];
      this.setFormation(presetName);
    }

    setFormation(presetName = 'balanced') {
      this.fielders.forEach((f) => this.scene.remove(f.rig.root));
      this.fielders = [];
      const positions = global.MC_CONSTANTS.FIELD_PRESETS[presetName] || global.MC_CONSTANTS.FIELD_PRESETS.balanced;

      positions.forEach((cfg) => {
        const rig = buildHumanRig(this.THREE, {
          skin: '#b8825b',
          jersey: cfg.isKeeper ? '#0284c7' : '#1e3a8a',
          accent: cfg.isKeeper ? '#facc15' : '#38bdf8',
          trouser: '#f8fafc',
          glove: Boolean(cfg.isKeeper),
        });
        rig.root.position.set(cfg.x, 0, cfg.z);
        rig.root.lookAt(0, 0, global.MC_CONSTANTS.PITCH.batterZ);
        if (cfg.isKeeper) {
          rig.torso.rotation.x = 0.32;
          rig.leftLeg.rotation.x = -0.45;
          rig.rightLeg.rotation.x = -0.45;
          rig.root.position.y = -0.14;
        }
        this.scene.add(rig.root);
        this.fielders.push({
          ...cfg,
          rig,
          homePos: new this.THREE.Vector3(cfg.x, cfg.isKeeper ? -0.14 : 0, cfg.z),
          chasing: false,
          celebrating: false,
        });
      });
    }

    reset() {
      this.fielders.forEach((f) => {
        f.rig.root.position.copy(f.homePos);
        f.rig.root.lookAt(0, 0, global.MC_CONSTANTS.PITCH.batterZ);
        f.rig.leftLeg.rotation.x = f.isKeeper ? -0.45 : 0;
        f.rig.rightLeg.rotation.x = f.isKeeper ? -0.45 : 0;
        f.rig.leftArm.rotation.set(0, 0, 0);
        f.rig.rightArm.rotation.set(0, 0, 0);
        f.chasing = false;
        f.celebrating = false;
      });
    }

    celebrateAll() {
      this.fielders.forEach((f) => {
        f.celebrating = true;
      });
    }

    update(dt, elapsed, ball) {
      const result = { caught: false, stopped: false, fielder: null };
      if (!ball) return result;

      // Only chase when ball has been hit
      if (ball.hitByBat && !ball.crossedBoundary) {
        let nearestIdx = 0;
        let minDist = Infinity;
        this.fielders.forEach((f, idx) => {
          const d = Math.hypot(f.rig.root.position.x - ball.pos.x, f.rig.root.position.z - ball.pos.z);
          if (d < minDist) {
            minDist = d;
            nearestIdx = idx;
          }
        });

        this.fielders.forEach((f, idx) => {
          if (f.celebrating) {
            f.rig.leftArm.rotation.x = -Math.PI * 0.85;
            f.rig.rightArm.rotation.x = -Math.PI * 0.85;
            return;
          }
          if (idx === nearestIdx || Math.hypot(f.rig.root.position.x - ball.pos.x, f.rig.root.position.z - ball.pos.z) < 16) {
            const tx = ball.pos.x;
            const tz = ball.pos.z;
            const dx = tx - f.rig.root.position.x;
            const dz = tz - f.rig.root.position.z;
            const dist = Math.hypot(dx, dz);

            if (dist > 0.6) {
              const step = Math.min(dist, f.speed * dt);
              f.rig.root.position.x += (dx / dist) * step;
              f.rig.root.position.z += (dz / dist) * step;
              f.rig.root.position.y = 0;
              f.rig.root.lookAt(tx, 0, tz);
              const runCycle = Math.sin(elapsed * 14 + idx);
              f.rig.leftLeg.rotation.x = runCycle * 0.65;
              f.rig.rightLeg.rotation.x = -runCycle * 0.65;
              f.rig.leftArm.rotation.x = -runCycle * 0.55;
              f.rig.rightArm.rotation.x = runCycle * 0.55;
            }

            // Catch check (ball still in the air, reachable height, never bounced)
            if (ball.bounceCount === 0 && dist < 1.35 && ball.pos.y >= 0.45 && ball.pos.y <= 2.35 && Math.hypot(ball.vel.x, ball.vel.z) < 34) {
              if (Math.random() < f.skill * 0.88) {
                result.caught = true;
                result.fielder = f.role;
              }
            }

            // Ground stop check
            if (ball.bounceCount >= 1 && dist < 1.25 && ball.pos.y <= 0.85) {
              result.stopped = true;
              result.fielder = f.role;
            }
          }
        });
      } else {
        this.fielders.forEach((f) => {
          if (f.celebrating) {
            f.rig.leftArm.rotation.x = -Math.PI * 0.85;
            f.rig.rightArm.rotation.x = -Math.PI * 0.85;
            f.rig.root.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.18;
          }
        });
      }

      return result;
    }
  }

  global.MC_CHARACTERS = {
    buildHumanRig,
    createFirstPersonBatRig,
    BowlerController,
    FielderManager,
  };
})(window);
