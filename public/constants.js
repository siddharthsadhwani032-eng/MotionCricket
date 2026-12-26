/**
 * MOTION CRICKET 3D — Shared Constants & Definitions
 * Bowling variations, shot catalog, field presets, graphics profiles, bowlers.
 */
(function (global) {
  'use strict';

  const BOWLERS = [
    { name: 'A. SHARMA', style: 'Right-Arm Express Fast', category: 'fast', skin: '#c68d65', hair: '#151210', jersey: '#1b3f8b', accent: '#f5b700', arm: 'right', maxSpeed: 151 },
    { name: 'R. PATEL', style: 'Right-Arm Swing Bowler', category: 'fast', skin: '#b97f56', hair: '#1a1512', jersey: '#0d6e6e', accent: '#56e39f', arm: 'right', maxSpeed: 141 },
    { name: 'K. VERMA', style: 'Left-Arm Fast Medium', category: 'fast', skin: '#cfa078', hair: '#1f1814', jersey: '#7a1c32', accent: '#ff9e00', arm: 'left', maxSpeed: 145 },
    { name: 'V. NAIR', style: 'Right-Arm Off-Spin', category: 'spin', skin: '#a9714b', hair: '#12100e', jersey: '#1e2f5c', accent: '#38bdf8', arm: 'right', maxSpeed: 94 },
    { name: 'D. RAO', style: 'Right-Arm Leg-Spin', category: 'spin', skin: '#bc865f', hair: '#191410', jersey: '#3b1d6a', accent: '#c084fc', arm: 'right', maxSpeed: 92 },
  ];

  // 15 Fast Bowling Variations + 9 Spin Bowling Variations
  const DELIVERIES = {
    fast: [
      { id: 'fast', name: 'Fast Delivery', speedMin: 135, speedMax: 144, lengthZ: -11.5, swing: 0.25, seam: 0.1, bounce: 1.0, wideChance: 0 },
      { id: 'express', name: 'Express Pace', speedMin: 146, speedMax: 154, lengthZ: -12.0, swing: 0.15, seam: 0.15, bounce: 1.08, wideChance: 0 },
      { id: 'inswing', name: 'Inswing', speedMin: 134, speedMax: 142, lengthZ: -13.6, swing: -1.65, seam: -0.25, bounce: 0.96, wideChance: 0 },
      { id: 'outswing', name: 'Outswing', speedMin: 134, speedMax: 143, lengthZ: -13.4, swing: 1.75, seam: 0.3, bounce: 0.96, wideChance: 0 },
      { id: 'yorker', name: 'Yorker', speedMin: 136, speedMax: 147, lengthZ: -17.3, swing: -0.4, seam: 0.05, bounce: 0.65, wideChance: 0 },
      { id: 'wide_yorker', name: 'Wide Yorker', speedMin: 132, speedMax: 143, lengthZ: -17.1, swing: 0.85, seam: 0.0, bounce: 0.62, lineOffset: 0.95 },
      { id: 'bouncer', name: 'Bouncer', speedMin: 138, speedMax: 148, lengthZ: -6.8, swing: 0.0, seam: 0.1, bounce: 1.38, wideChance: 0 },
      { id: 'short', name: 'Short-Pitched', speedMin: 133, speedMax: 142, lengthZ: -8.8, swing: 0.15, seam: 0.2, bounce: 1.24, wideChance: 0 },
      { id: 'good', name: 'Good Length', speedMin: 132, speedMax: 141, lengthZ: -11.9, swing: 0.35, seam: 0.4, bounce: 1.02, wideChance: 0 },
      { id: 'full', name: 'Full Length', speedMin: 133, speedMax: 142, lengthZ: -15.0, swing: 0.55, seam: 0.1, bounce: 0.88, wideChance: 0 },
      { id: 'slower', name: 'Slower Ball', speedMin: 108, speedMax: 120, lengthZ: -13.2, swing: -0.25, seam: 0.3, bounce: 0.85, wideChance: 0 },
      { id: 'off_cutter', name: 'Off-Cutter', speedMin: 118, speedMax: 129, lengthZ: -12.4, swing: 0.1, seam: -1.4, bounce: 0.92, wideChance: 0 },
      { id: 'leg_cutter', name: 'Leg-Cutter', speedMin: 119, speedMax: 130, lengthZ: -12.4, swing: -0.1, seam: 1.45, bounce: 0.93, wideChance: 0 },
      { id: 'knuckleball', name: 'Knuckleball', speedMin: 104, speedMax: 116, lengthZ: -14.2, swing: 0.05, seam: 0.55, bounce: 0.78, wideChance: 0 },
      { id: 'wide', name: 'Wide Delivery', speedMin: 128, speedMax: 138, lengthZ: -13.0, swing: 0.9, seam: 0.0, bounce: 0.95, lineOffset: 1.38, isWide: true },
    ],
    spin: [
      { id: 'off_spin', name: 'Off-Spin', speedMin: 82, speedMax: 92, lengthZ: -13.4, swing: 0.18, seam: -2.35, bounce: 0.96 },
      { id: 'leg_spin', name: 'Leg-Spin', speedMin: 80, speedMax: 91, lengthZ: -13.8, swing: -0.2, seam: 2.55, bounce: 1.02 },
      { id: 'googly', name: 'Googly', speedMin: 81, speedMax: 90, lengthZ: -13.6, swing: 0.1, seam: -2.4, bounce: 0.98 },
      { id: 'top_spinner', name: 'Top-Spinner', speedMin: 84, speedMax: 93, lengthZ: -12.9, swing: 0.0, seam: 0.25, bounce: 1.28 },
      { id: 'flipper', name: 'Flipper', speedMin: 88, speedMax: 96, lengthZ: -14.4, swing: 0.0, seam: 0.4, bounce: 0.68 },
      { id: 'slider', name: 'Slider', speedMin: 89, speedMax: 97, lengthZ: -13.6, swing: 0.35, seam: 0.85, bounce: 0.82 },
      { id: 'arm_ball', name: 'Arm Ball', speedMin: 86, speedMax: 95, lengthZ: -13.8, swing: -0.9, seam: -0.2, bounce: 0.92 },
      { id: 'carrom', name: 'Carrom Ball', speedMin: 82, speedMax: 91, lengthZ: -13.2, swing: 0.2, seam: 2.2, bounce: 0.97 },
      { id: 'doosra', name: 'Doosra', speedMin: 83, speedMax: 92, lengthZ: -13.5, swing: -0.15, seam: 2.3, bounce: 1.0 },
    ],
  };

  // Standard 11-player cricket field (x: +off-side / right from batter view, z: -toward bowler, +behind batter)
  // Coordinates in meters relative to stadium center (0, 0, 0); batter stands around (0, 0, 8.85)
  const FIELD_PRESETS = {
    balanced: [
      { role: 'Wicketkeeper', x: 0.0, z: 12.2, speed: 6.2, skill: 0.94, isKeeper: true },
      { role: 'First Slip', x: 2.6, z: 11.4, speed: 5.5, skill: 0.88 },
      { role: 'Second Slip', x: 4.5, z: 10.6, speed: 5.4, skill: 0.84 },
      { role: 'Third Man', x: 26.0, z: 22.0, speed: 7.4, skill: 0.82 },
      { role: 'Point', x: 18.5, z: 5.5, speed: 7.8, skill: 0.88 },
      { role: 'Cover', x: 21.0, z: -6.5, speed: 7.9, skill: 0.90 },
      { role: 'Extra Cover', x: 15.0, z: -18.5, speed: 7.5, skill: 0.86 },
      { role: 'Mid-Off', x: 7.5, z: -24.0, speed: 7.4, skill: 0.85 },
      { role: 'Mid-On', x: -8.0, z: -24.0, speed: 7.3, skill: 0.84 },
      { role: 'Mid-Wicket', x: -22.0, z: -7.5, speed: 7.7, skill: 0.87 },
      { role: 'Square Leg', x: -20.5, z: 8.5, speed: 7.6, skill: 0.85 },
      { role: 'Fine Leg', x: -24.0, z: 27.0, speed: 7.2, skill: 0.80 },
    ],
    attacking: [
      { role: 'Wicketkeeper', x: 0.0, z: 12.0, speed: 6.4, skill: 0.95, isKeeper: true },
      { role: 'First Slip', x: 2.2, z: 11.3, speed: 5.6, skill: 0.90 },
      { role: 'Second Slip', x: 4.0, z: 10.6, speed: 5.5, skill: 0.86 },
      { role: 'Point', x: 13.5, z: 5.0, speed: 7.9, skill: 0.90 },
      { role: 'Cover', x: 15.5, z: -5.5, speed: 8.0, skill: 0.91 },
      { role: 'Extra Cover', x: 12.5, z: -16.5, speed: 7.6, skill: 0.86 },
      { role: 'Mid-Off', x: 6.0, z: -21.0, speed: 7.4, skill: 0.85 },
      { role: 'Mid-On', x: -6.5, z: -21.0, speed: 7.4, skill: 0.85 },
      { role: 'Mid-Wicket', x: -16.0, z: -6.0, speed: 7.8, skill: 0.87 },
      { role: 'Square Leg', x: -14.0, z: 8.0, speed: 7.6, skill: 0.85 },
      { role: 'Deep Fine Leg', x: -26.0, z: 34.0, speed: 7.4, skill: 0.82 },
    ],
    defensive: [
      { role: 'Wicketkeeper', x: 0.0, z: 12.5, speed: 6.2, skill: 0.94, isKeeper: true },
      { role: 'Third Man', x: 34.0, z: 26.0, speed: 7.6, skill: 0.84 },
      { role: 'Deep Point', x: 42.0, z: 2.0, speed: 7.9, skill: 0.87 },
      { role: 'Cover', x: 24.0, z: -8.0, speed: 7.8, skill: 0.89 },
      { role: 'Long-Off', x: 18.0, z: -42.0, speed: 7.9, skill: 0.88 },
      { role: 'Long-On', x: -18.0, z: -42.0, speed: 7.9, skill: 0.88 },
      { role: 'Deep Mid-Wicket', x: -40.0, z: -16.0, speed: 8.0, skill: 0.87 },
      { role: 'Mid-Wicket', x: -22.0, z: -4.0, speed: 7.6, skill: 0.85 },
      { role: 'Deep Square Leg', x: -40.0, z: 12.0, speed: 7.7, skill: 0.85 },
      { role: 'Fine Leg', x: -30.0, z: 30.0, speed: 7.5, skill: 0.82 },
      { role: 'Extra Cover', x: 22.0, z: -22.0, speed: 7.5, skill: 0.84 },
    ],
  };

  // Graphics Quality Profiles (adaptive — never forces native 4K on weak GPUs)
  const GRAPHICS_PRESETS = {
    low: { label: 'Low', pixelRatioMax: 1.0, shadows: false, shadowMapSize: 512, crowdCount: 450, antialias: false, fogDensity: 0.0045 },
    medium: { label: 'Medium', pixelRatioMax: 1.25, shadows: true, shadowMapSize: 1024, crowdCount: 1100, antialias: true, fogDensity: 0.0038 },
    high: { label: 'High', pixelRatioMax: 1.6, shadows: true, shadowMapSize: 2048, crowdCount: 2200, antialias: true, fogDensity: 0.0032 },
    ultra: { label: 'Ultra', pixelRatioMax: 2.0, shadows: true, shadowMapSize: 4096, crowdCount: 3600, antialias: true, fogDensity: 0.0028 },
  };

  // All 26 Batting Shots across Ground, Lofted, and Special categories
  const SHOT_LIST = [
    'Straight Drive', 'Cover Drive', 'Off Drive', 'On Drive', 'Square Drive',
    'Flick', 'Leg Glance', 'Square Cut', 'Late Cut', 'Defensive Block',
    'Forward Defence', 'Back-Foot Defence', 'Lofted Straight Drive', 'Lofted Cover Drive',
    'Inside-Out Shot', 'Lofted Flick', 'Lofted On Drive', 'Slog', 'Slog Sweep',
    'Pull Shot', 'Hook Shot', 'Sweep', 'Reverse Sweep', 'Paddle Sweep',
    'Ramp Shot', 'Upper Cut', 'Switch Hit',
  ];

  // Pitch dimensions (real cricket proportions in meters)
  const PITCH = {
    length: 20.12,        // 22 yards between stumps
    width: 3.05,          // 10 feet
    batterStumpZ: 10.06,  // Batter's end stumps
    bowlerStumpZ: -10.06, // Bowler's end stumps
    poppingCreaseZ: 8.84, // 4 feet in front of stumps
    batterZ: 8.65,        // Batter stance position
    stumpHeight: 0.71,
    stumpWidth: 0.2286,
    boundaryRadius: 56.0, // Playable boundary rope radius
    ballRadius: 0.036,    // Real cricket ball radius (~7.2cm diameter)
  };

  global.MC_CONSTANTS = {
    BOWLERS,
    DELIVERIES,
    FIELD_PRESETS,
    GRAPHICS_PRESETS,
    SHOT_LIST,
    PITCH,
  };
})(window);
