/**
 * MOTION CRICKET 3D — Realistic Cricket Ball Physics Engine
 * Handles gravity, aerodynamic drag, Magnus swing, seam deviation, spin turn,
 * pitch bounce, rolling friction, stumps/LBW rules, boundary detection, and trajectory prediction.
 */
(function (global) {
  'use strict';

  const GRAVITY = -9.81;

  class BallPhysics {
    constructor(THREE) {
      this.THREE = THREE;
      this.pos = new THREE.Vector3(0, 2.05, -10.5);
      this.vel = new THREE.Vector3(0, 0, 0);
      this.spin = new THREE.Vector3(0, 0, 0);
      this.swingForce = 0; // lateral acceleration in flight (m/s^2)
      this.seamBreak = 0;  // lateral kick upon pitching (m/s)
      this.bounceFactor = 1.0;
      this.hasBounced = false;
      this.bounceCount = 0;
      this.pitchPoint = null;
      this.hitByBat = false;
      this.releaseSpeedKmh = 0;
      this.active = false;
      this.isDead = false;
      this.radius = global.MC_CONSTANTS.PITCH.ballRadius;
      this.hitStumps = false;
      this.crossedBoundary = false;
      this.boundaryType = null; // 4 or 6
      this.trail = [];
    }

    /**
     * Launch a realistic bowling delivery calculated from physical velocity targeting
     * the delivery's desired pitch coordinate (lengthZ) and batter arrival line.
     */
    launchDelivery(delivery, bowler, batterHand = 'right') {
      const P = global.MC_CONSTANTS.PITCH;
      const speedKmh = delivery.speedMin + Math.random() * (delivery.speedMax - delivery.speedMin);
      const speedMs = speedKmh / 3.6;

      // Release point beside bowler's bowling arm
      const armSign = bowler.arm === 'left' ? -1 : 1;
      const startX = armSign * (0.36 + (Math.random() - 0.5) * 0.08);
      const startY = bowler.category === 'fast' ? 2.12 : 1.98;
      const startZ = P.bowlerStumpZ + 0.65;

      // Target pitch point in world Z (from bowler at -10.06 toward batter at +8.65)
      // Constants encode lengthZ from -6.8 (bouncer) to -17.3 (yorker) on a 0..-20 scale relative to batter
      const distFromBatterEnd = Math.max(1.2, Math.min(13.5, 20.12 + delivery.lengthZ));
      const targetZ = P.batterStumpZ - distFromBatterEnd;

      // Mirror line slightly for left-hander if needed
      const handSign = batterHand === 'left' ? -1 : 1;
      const baseLineOffset = delivery.lineOffset !== undefined
        ? delivery.lineOffset * handSign
        : ((Math.random() - 0.42) * 0.42) * handSign;

      // Compensate slightly for swing so ball ends up near the intended corridor
      const swingAccel = (delivery.swing || 0) * (Math.random() * 0.35 + 0.82);
      const tToPitch = Math.max(0.22, (targetZ - startZ) / Math.max(16, speedMs * 0.94));
      const targetX = baseLineOffset - 0.5 * swingAccel * tToPitch * tToPitch * 0.55;

      const vx = (targetX - startX) / tToPitch;
      const vz = (targetZ - startZ) / tToPitch;
      // Solve y(t) = startY + vy*t + 0.5*g*t^2 = radius
      const vy = (this.radius - startY - 0.5 * GRAVITY * tToPitch * tToPitch) / tToPitch;

      this.pos.set(startX, startY, startZ);
      this.vel.set(vx, vy, vz);

      // Actual simulated release speed in km/h (never fake/random!)
      this.releaseSpeedKmh = this.vel.length() * 3.6;
      this.swingForce = swingAccel;
      this.seamBreak = (delivery.seam || 0) * (delivery.category === 'spin' ? 1.0 : 0.95);
      this.bounceFactor = delivery.bounce || 1.0;
      this.hasBounced = false;
      this.bounceCount = 0;
      this.pitchPoint = null;
      this.hitByBat = false;
      this.hitStumps = false;
      this.crossedBoundary = false;
      this.boundaryType = null;
      this.active = true;
      this.isDead = false;
      this.trail = [this.pos.clone()];
    }

    /**
     * Step physics simulation by dt seconds.
     * Returns an event object if something noteworthy happened this frame.
     */
    step(dt) {
      if (!this.active || this.isDead) return null;
      const P = global.MC_CONSTANTS.PITCH;
      let event = null;

      // Air resistance (quadratic-ish drag approximation)
      const speed = this.vel.length();
      const dragFactor = this.hitByBat ? 0.011 : 0.0085;
      const dragAccel = speed * dragFactor;
      if (speed > 0.01) {
        this.vel.x -= (this.vel.x / speed) * dragAccel * dt;
        this.vel.y -= (this.vel.y / speed) * dragAccel * dt;
        this.vel.z -= (this.vel.z / speed) * dragAccel * dt;
      }

      // Gravity
      this.vel.y += GRAVITY * dt;

      // In-flight swing (Magnus / seam aerodynamics before pitching)
      if (!this.hasBounced && !this.hitByBat) {
        this.vel.x += this.swingForce * dt;
      }

      // Integrate position
      this.pos.addScaledVector(this.vel, dt);

      // Record trail
      if (this.trail.length === 0 || this.trail[this.trail.length - 1].distanceToSquared(this.pos) > 0.08) {
        this.trail.push(this.pos.clone());
        if (this.trail.length > 90) this.trail.shift();
      }

      // Ground / pitch bounce detection
      if (this.pos.y <= this.radius && this.vel.y < 0) {
        this.pos.y = this.radius;
        const impactVy = Math.abs(this.vel.y);
        const onPitch = Math.abs(this.pos.x) <= P.width * 0.6 && Math.abs(this.pos.z) <= P.length * 0.58;

        if (!this.hasBounced) {
          this.hasBounced = true;
          this.pitchPoint = this.pos.clone();
          // Seam / spin kick right on first pitch
          if (!this.hitByBat) {
            this.vel.x += this.seamBreak;
          }
        }
        this.bounceCount += 1;

        if (impactVy > 0.85) {
          const restitution = this.hitByBat
            ? (onPitch ? 0.56 : 0.44)
            : Math.max(0.32, Math.min(0.84, 0.58 * this.bounceFactor));
          this.vel.y = impactVy * restitution;
          // Surface friction slows horizontal speed slightly on each bounce
          const friction = onPitch ? 0.90 : 0.78;
          this.vel.x *= friction;
          this.vel.z *= friction;
          event = { type: 'bounce', intensity: Math.min(1, impactVy / 10), pos: this.pos.clone() };
        } else {
          // Ground rolling
          this.vel.y = 0;
          const rollDrag = onPitch ? 1.85 : 3.45;
          const hSpeed = Math.hypot(this.vel.x, this.vel.z);
          if (hSpeed > 0.05) {
            const nextSpeed = Math.max(0, hSpeed - rollDrag * dt);
            const scale = nextSpeed / hSpeed;
            this.vel.x *= scale;
            this.vel.z *= scale;
          } else {
            this.vel.set(0, 0, 0);
            event = { type: 'stopped', pos: this.pos.clone() };
          }
        }
      } else if (this.pos.y <= this.radius + 0.005 && Math.abs(this.vel.y) < 0.08) {
        // Pure rolling on grass
        const hSpeed = Math.hypot(this.vel.x, this.vel.z);
        const onPitch = Math.abs(this.pos.x) <= P.width * 0.6 && Math.abs(this.pos.z) <= P.length * 0.58;
        const rollDrag = onPitch ? 1.85 : 3.45;
        if (hSpeed > 0.06) {
          const nextSpeed = Math.max(0, hSpeed - rollDrag * dt);
          const scale = nextSpeed / hSpeed;
          this.vel.x *= scale;
          this.vel.z *= scale;
        } else {
          this.vel.set(0, 0, 0);
          event = { type: 'stopped', pos: this.pos.clone() };
        }
      }

      // Check batter-end stumps collision
      if (!this.hitByBat && !this.hitStumps) {
        const dz = this.pos.z - P.batterStumpZ;
        if (dz >= -0.09 && dz <= 0.14 && Math.abs(this.pos.x) <= P.stumpWidth * 0.65 && this.pos.y <= P.stumpHeight + 0.04) {
          this.hitStumps = true;
          this.vel.multiplyScalar(0.35);
          this.vel.z *= -0.5;
          event = { type: 'stumps', pos: this.pos.clone() };
        }
      }

      // Boundary rope detection (only when ball is struck by bat)
      if (this.hitByBat && !this.crossedBoundary) {
        const dist = Math.hypot(this.pos.x, this.pos.z);
        if (dist >= P.boundaryRadius) {
          this.crossedBoundary = true;
          this.boundaryType = this.bounceCount === 0 ? 6 : 4;
          event = { type: 'boundary', runs: this.boundaryType, pos: this.pos.clone() };
        }
      }

      return event;
    }

    /**
     * Simplified but consistent cricket LBW rule check.
     * Considers pitching line, impact line, and projected stump trajectory.
     */
    checkLBW(batterHand = 'right') {
      const P = global.MC_CONSTANTS.PITCH;
      if (this.hitByBat || !this.hasBounced || !this.pitchPoint) return false;
      // Pitching outside leg stump? Not out
      const legSideSign = batterHand === 'left' ? 1 : -1;
      if (this.pitchPoint.x * legSideSign > P.stumpWidth * 0.72) return false;
      // Impact must be near stumps corridor
      if (Math.abs(this.pos.x) > P.stumpWidth * 1.15) return false;
      // Project linearly to stumps Z
      if (this.vel.z <= 2) return false;
      const tToStumps = (P.batterStumpZ - this.pos.z) / this.vel.z;
      if (tToStumps < 0 || tToStumps > 0.35) return false;
      const projX = this.pos.x + this.vel.x * tToStumps;
      const projY = this.pos.y + this.vel.y * tToStumps + 0.5 * GRAVITY * tToStumps * tToStumps;
      return Math.abs(projX) <= P.stumpWidth * 0.58 && projY >= 0.05 && projY <= P.stumpHeight + 0.02;
    }

    /**
     * Predict where the ball will land (y <= radius) for AI fielder interception & catches.
     */
    predictLanding() {
      const p = this.pos.clone();
      const v = this.vel.clone();
      let t = 0;
      const dt = 0.04;
      while (t < 4.5) {
        v.y += GRAVITY * dt;
        const spd = v.length();
        const drag = spd * 0.011;
        if (spd > 0.01) {
          v.addScaledVector(v, -drag * dt / spd);
        }
        p.addScaledVector(v, dt);
        t += dt;
        if (p.y <= this.radius && v.y < 0) {
          return { pos: p, time: t, willBounce: true };
        }
      }
      return { pos: p, time: t, willBounce: false };
    }
  }

  global.MC_PHYSICS = BallPhysics;
})(window);
