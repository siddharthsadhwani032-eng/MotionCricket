/**
 * MOTION CRICKET 3D — Procedural High-Resolution PBR Texture Generator
 * Generates realistic grass, pitch clay, willow bat (with SIDDHARTH branding),
 * stitched leather ball, stadium ad boards, and sky dome textures on canvas.
 */
(function (global) {
  'use strict';

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createGrassTextures(THREE) {
    const c = makeCanvas(1024, 1024);
    const ctx = c.getContext('2d');

    // Alternating mowed lawn stripes
    const stripes = 12;
    const sw = c.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f6e27' : '#3a7e31';
      ctx.fillRect(i * sw, 0, sw, c.height);
    }

    // Subtle organic blade variation
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * c.width;
      const y = Math.random() * c.height;
      const alpha = 0.04 + Math.random() * 0.1;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(120,190,85,${alpha})` : `rgba(22,55,18,${alpha})`;
      ctx.fillRect(x, y, 2, 4);
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 6);
    if (THREE.SRGBColorSpace && map.colorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace;

    // Bump map
    const bc = makeCanvas(512, 512);
    const bctx = bc.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 14000; i++) {
      const v = Math.floor(90 + Math.random() * 90);
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
    }
    const bumpMap = new THREE.CanvasTexture(bc);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(8, 8);

    return { map, bumpMap };
  }

  function createPitchTexture(THREE) {
    const c = makeCanvas(512, 2048);
    const ctx = c.getContext('2d');

    // Warm compacted cricket pitch clay
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0, '#c0a276');
    grad.addColorStop(0.5, '#d5bc92');
    grad.addColorStop(1, '#bd9e72');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    // Grain, grass flecks, and soil roughness
    for (let i = 0; i < 20000; i++) {
      const x = Math.random() * c.width;
      const y = Math.random() * c.height;
      const r = Math.random();
      if (r < 0.08) {
        ctx.fillStyle = 'rgba(72, 110, 48, 0.25)';
      } else if (r < 0.5) {
        ctx.fillStyle = 'rgba(130, 96, 58, 0.16)';
      } else {
        ctx.fillStyle = 'rgba(242, 224, 190, 0.18)';
      }
      ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 5);
    }

    // Footmarks & wear patches around good length & creases
    const drawWear = (cx, cy, rx, ry, alpha) => {
      const wg = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      wg.addColorStop(0, `rgba(110, 78, 45, ${alpha})`);
      wg.addColorStop(1, 'rgba(110, 78, 45, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawWear(256, 260, 70, 110, 0.34);
    drawWear(256, 1788, 70, 110, 0.34);
    drawWear(220, 620, 44, 95, 0.25);
    drawWear(292, 1430, 44, 95, 0.25);

    // Hairline pitch cracks
    ctx.strokeStyle = 'rgba(84, 58, 32, 0.42)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) {
      let x = 90 + Math.random() * 332;
      let y = 180 + Math.random() * 1680;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 18;
        y += 8 + Math.random() * 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // White painted pitch markings (bowling, popping, return creases)
    ctx.strokeStyle = 'rgba(255,255,255,0.94)';
    ctx.lineWidth = 10;
    const drawEndCreases = (yStump, dir) => {
      // Bowling crease
      ctx.beginPath();
      ctx.moveTo(108, yStump);
      ctx.lineTo(404, yStump);
      ctx.stroke();
      // Popping crease (1.22m in front of stumps)
      const yPop = yStump + dir * 116;
      ctx.beginPath();
      ctx.moveTo(16, yPop);
      ctx.lineTo(496, yPop);
      ctx.stroke();
      // Return creases
      ctx.beginPath();
      ctx.moveTo(108, yStump - dir * 115);
      ctx.lineTo(108, yPop + dir * 12);
      ctx.moveTo(404, yStump - dir * 115);
      ctx.lineTo(404, yPop + dir * 12);
      ctx.stroke();
    };
    drawEndCreases(132, 1);
    drawEndCreases(2048 - 132, -1);

    const map = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace && map.colorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function createWillowBatTextures(THREE) {
    // Front face (clean English willow with subtle wood grain & knock-in marks)
    const fc = makeCanvas(512, 1024);
    const fctx = fc.getContext('2d');
    const grad = fctx.createLinearGradient(0, 0, fc.width, 0);
    grad.addColorStop(0, '#d8b67b');
    grad.addColorStop(0.5, '#edd19a');
    grad.addColorStop(1, '#d1ad70');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 512, 1024);

    // Fine vertical willow grains
    for (let x = 8; x < 512; x += 22 + Math.random() * 14) {
      fctx.strokeStyle = `rgba(135, 92, 42, ${0.18 + Math.random() * 0.2})`;
      fctx.lineWidth = 2 + Math.random() * 2;
      fctx.beginPath();
      fctx.moveTo(x, 0);
      fctx.bezierCurveTo(x + (Math.random() - 0.5) * 14, 340, x + (Math.random() - 0.5) * 14, 680, x, 1024);
      fctx.stroke();
    }
    // Red cricket-ball impact seam scuffs in sweet spot
    for (let i = 0; i < 16; i++) {
      fctx.fillStyle = 'rgba(138, 22, 22, 0.14)';
      fctx.beginPath();
      fctx.ellipse(256 + (Math.random() - 0.5) * 180, 610 + (Math.random() - 0.5) * 210, 14, 20, Math.random(), 0, Math.PI * 2);
      fctx.fill();
    }
    // Subtle toe wear
    const toeGrad = fctx.createLinearGradient(0, 880, 0, 1024);
    toeGrad.addColorStop(0, 'rgba(65, 45, 22, 0)');
    toeGrad.addColorStop(1, 'rgba(65, 45, 22, 0.35)');
    fctx.fillStyle = toeGrad;
    fctx.fillRect(0, 880, 512, 144);

    const frontMap = new THREE.CanvasTexture(fc);
    if (THREE.SRGBColorSpace && frontMap.colorSpace !== undefined) frontMap.colorSpace = THREE.SRGBColorSpace;

    // Back face with bold professional SIDDHARTH branding!
    const bc = makeCanvas(512, 1024);
    const bctx = bc.getContext('2d');
    bctx.drawImage(fc, 0, 0);

    // Sleek dark metallic spine sticker
    const stickerGrad = bctx.createLinearGradient(0, 140, 0, 830);
    stickerGrad.addColorStop(0, '#091126');
    stickerGrad.addColorStop(0.5, '#0f2354');
    stickerGrad.addColorStop(1, '#050b18');
    bctx.fillStyle = stickerGrad;
    drawRoundRect(bctx, 72, 125, 368, 700, 26);
    bctx.fill();

    // Electric-blue neon accent trim
    bctx.strokeStyle = '#38bdf8';
    bctx.lineWidth = 10;
    bctx.stroke();

    // Inner gold hairline
    bctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    bctx.lineWidth = 3;
    drawRoundRect(bctx, 88, 145, 336, 660, 18);
    bctx.stroke();

    // Small top crest
    bctx.fillStyle = '#38bdf8';
    bctx.font = 'bold 26px "Arial Black", sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('ENGLISH WILLOW • PRO', 256, 205);

    // Vertical bold "SIDDHARTH" branding along the spine
    bctx.save();
    bctx.translate(256, 510);
    bctx.rotate(-Math.PI / 2);
    bctx.fillStyle = '#00d4ff';
    bctx.shadowColor = '#00bfff';
    bctx.shadowBlur = 18;
    bctx.font = '900 84px "Arial Black", Impact, sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('SIDDHARTH', 0, 2);
    bctx.shadowBlur = 0;
    bctx.fillStyle = '#FFFFFF';
    bctx.fillText('SIDDHARTH', 0, 0);
    bctx.restore();

    // Footer tag
    bctx.fillStyle = '#facc15';
    bctx.font = 'bold 24px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('LIMITED EDITION', 256, 775);

    const backMap = new THREE.CanvasTexture(bc);
    if (THREE.SRGBColorSpace && backMap.colorSpace !== undefined) backMap.colorSpace = THREE.SRGBColorSpace;

    // Rubber grip texture
    const gc = makeCanvas(128, 512);
    const gctx = gc.getContext('2d');
    gctx.fillStyle = '#0f172a';
    gctx.fillRect(0, 0, 128, 512);
    for (let y = 0; y < 512; y += 16) {
      gctx.fillStyle = y % 32 === 0 ? '#0284c7' : '#1e293b';
      gctx.fillRect(0, y, 128, 8);
    }
    const gripMap = new THREE.CanvasTexture(gc);
    if (THREE.SRGBColorSpace && gripMap.colorSpace !== undefined) gripMap.colorSpace = THREE.SRGBColorSpace;

    return { frontMap, backMap, gripMap };
  }

  function createCricketBallTexture(THREE) {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#6e0d12');
    grad.addColorStop(0.5, '#a8141c');
    grad.addColorStop(1, '#5a090e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle leather sheen & pores
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,140,140,0.06)' : 'rgba(20,0,0,0.12)';
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
    }

    // Stitched white cricket seam around equator
    ctx.fillStyle = '#e8dfd5';
    ctx.fillRect(0, 120, 512, 16);
    ctx.strokeStyle = '#f8f8f8';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 114); ctx.lineTo(512, 114);
    ctx.moveTo(0, 142); ctx.lineTo(512, 142);
    ctx.stroke();

    const map = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace && map.colorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function createAdBoardTexture(THREE) {
    const brands = [
      { bg: '#0b1d4a', fg: '#38bdf8', text: 'APEX SPORTS' },
      { bg: '#111827', fg: '#facc15', text: 'VOLT ENERGY' },
      { bg: '#4c1d95', fg: '#ffffff', text: 'SKYLINE TV' },
      { bg: '#064e3b', fg: '#6ee7b7', text: 'CRICKET PRO' },
      { bg: '#7f1d1d', fg: '#fca5a5', text: 'VELOCITY GEAR' },
      { bg: '#0f172a', fg: '#e2e8f0', text: 'NOVA BANK' },
    ];
    const c = makeCanvas(2048, 128);
    const ctx = c.getContext('2d');
    const seg = c.width / brands.length;
    brands.forEach((b, i) => {
      ctx.fillStyle = b.bg;
      ctx.fillRect(i * seg, 0, seg, c.height);
      ctx.fillStyle = b.fg;
      ctx.fillRect(i * seg, 0, seg, 6);
      ctx.fillRect(i * seg, c.height - 6, seg, 6);
      ctx.font = '900 44px "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, i * seg + seg / 2, c.height / 2 + 2);
    });
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(3, 1);
    if (THREE.SRGBColorSpace && map.colorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function createSkyTexture(THREE, timeOfDay = 'night') {
    const c = makeCanvas(64, 512);
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (timeOfDay === 'day') {
      grad.addColorStop(0, '#1e64b7');
      grad.addColorStop(0.55, '#68b1f0');
      grad.addColorStop(1, '#dcefff');
    } else if (timeOfDay === 'evening') {
      grad.addColorStop(0, '#1d2b64');
      grad.addColorStop(0.45, '#7c3a6e');
      grad.addColorStop(0.78, '#ea7347');
      grad.addColorStop(1, '#f9c770');
    } else {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.55, '#0b1636');
      grad.addColorStop(1, '#172554');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
    const map = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace && map.colorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  global.MC_TEXTURES = {
    createGrassTextures,
    createPitchTexture,
    createWillowBatTextures,
    createCricketBallTexture,
    createAdBoardTexture,
    createSkyTexture,
  };
})(window);
