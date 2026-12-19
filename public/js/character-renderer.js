// LexiBlade V7 — 2.5D Procedural Skeletal Character, Weapon & Dark-Fantasy Temple Stage Renderer
// Pure Canvas 2D ESM module, zero external assets, 60fps-tuned volumetric cel-shaded anime/fighting-game art.

import { ELEMENT_PALETTES } from './weapons-svg.js';

const DEFAULT_BOSS_THEMES = [
  { name: '遗忘迷雾魔像', body: '#334155', trim: '#64748b', core: '#38bdf8', horns: '#94a3b8' },
  { name: '锈蚀暗影骑士', body: '#451a03', trim: '#b45309', core: '#f97316', horns: '#fbbf24' },
  { name: '语法赤焰魔龙', body: '#4c0519', trim: '#be123c', core: '#f43f5e', horns: '#fda4af' },
  { name: '词魂终焉古神', body: '#3b0764', trim: '#7e22ce', core: '#c084fc', horns: '#f0abfc' }
];

const HERO_CLASS_ACCENTS = {
  blade_master: { primary: '#38bdf8', secondary: '#f43f5e', glow: 'rgba(56, 189, 248, 0.36)', tint: '#38bdf8' },
  arcane_mage: { primary: '#c084fc', secondary: '#fbbf24', glow: 'rgba(192, 132, 252, 0.38)', tint: '#c084fc' },
  aegis_knight: { primary: '#fbbf24', secondary: '#38bdf8', glow: 'rgba(251, 191, 36, 0.36)', tint: '#fbbf24' }
};

export function computeStageScale(h = 265) {
  return Math.min(1.12, Math.max(0.76, (Number(h) || 265) / 265));
}

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

function resolvePalette(element) {
  return ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire;
}

function resolveBossTheme(wave = 1, bossTheme = null) {
  const idx = Math.min(DEFAULT_BOSS_THEMES.length - 1, Math.max(0, (Math.round(Number(wave) || 1) - 1) % 4));
  const base = DEFAULT_BOSS_THEMES[idx];
  if (!bossTheme || typeof bossTheme !== 'object') return base;
  return {
    name: bossTheme.name || base.name,
    body: bossTheme.body || base.body,
    trim: bossTheme.trim || base.trim,
    core: bossTheme.core || base.core,
    horns: bossTheme.horns || base.horns
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPolygon(ctx, pts) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawStar4(ctx, x, y, outerR, innerR = outerR * 0.32, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function isLightTheme() {
  return typeof document === 'undefined' || document.documentElement?.dataset?.theme !== 'dark';
}

function drawGroundShadow(ctx, rx, ry, alpha = 0.55, offsetX = 0) {
  const effAlpha = isLightTheme() ? alpha * 0.72 : alpha;
  ctx.save();
  const g = ctx.createRadialGradient(offsetX, 1, 1, offsetX, 1, rx);
  g.addColorStop(0, `rgba(15, 23, 42, ${effAlpha.toFixed(2)})`);
  g.addColorStop(0.65, `rgba(15, 23, 42, ${(effAlpha * 0.45).toFixed(2)})`);
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(offsetX, 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawContactRimGlow(ctx, x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// 1. ARENA ENVIRONMENT: DUAL-THEME TEMPLE STAGE (DAWN SKY / BRIGHT STARLIGHT)
// ============================================================================

export function drawArenaEnvironment(ctx, w, h, floorY, elapsed = 0, state = {}, stars = []) {
  if (!ctx || !w || !h) return;

  const light = isLightTheme();
  const maxMode = Boolean(state.maxMode);
  const frenzyMode = Boolean(state.frenzyMode);
  const bossVulnerable = Boolean(state.bossVulnerable);
  const bossCharge = clamp01(state.bossCharge);
  const wave = Math.max(1, Math.min(4, Math.round(Number(state.wave) || 1)));
  const heroClass = state.heroClass || 'blade_master';
  const heroAccent = HERO_CLASS_ACCENTS[heroClass] || HERO_CLASS_ACCENTS.blade_master;
  const bossTheme = resolveBossTheme(wave, state.bossTheme);

  const heroBaseX = Number.isFinite(state.heroBaseX) ? state.heroBaseX : w * 0.175;
  const bossBaseX = Number.isFinite(state.bossBaseX) ? state.bossBaseX : w * 0.825;
  const horizonY = floorY - 6;

  ctx.save();

  // --- 1A. Gradient Sky Dome (shifts per theme, wave & MAX Awakening) ---
  const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY + 18);
  if (light) {
    if (maxMode) {
      // MAX Awakening: Blazing Sun-Gold Flare
      skyGrad.addColorStop(0, '#7c2d12');
      skyGrad.addColorStop(0.48, '#c2410c');
      skyGrad.addColorStop(1, '#f59e0b');
    } else if (wave === 4) {
      // Wave 4: Clear Violet Sky Sanctuary
      skyGrad.addColorStop(0, '#2e3c8c');
      skyGrad.addColorStop(0.52, '#5661b8');
      skyGrad.addColorStop(1, '#9699e0');
    } else if (wave === 3) {
      // Wave 3: Rose-Dawn Daybreak
      skyGrad.addColorStop(0, '#423578');
      skyGrad.addColorStop(0.52, '#7a4c8f');
      skyGrad.addColorStop(1, '#c97b84');
    } else if (wave === 2) {
      // Wave 2: Gilded Morning Breeze
      skyGrad.addColorStop(0, '#2d4f94');
      skyGrad.addColorStop(0.52, '#527ec4');
      skyGrad.addColorStop(1, '#a3bce6');
    } else {
      // Wave 1: Clear Azure Dawn Sanctuary
      skyGrad.addColorStop(0, '#2657a3');
      skyGrad.addColorStop(0.52, '#4380d4');
      skyGrad.addColorStop(1, '#85b8f2');
    }
  } else {
    if (maxMode) {
      skyGrad.addColorStop(0, '#291124');
      skyGrad.addColorStop(0.5, '#521c2c');
      skyGrad.addColorStop(1, '#7c2a1f');
    } else if (wave === 4) {
      skyGrad.addColorStop(0, '#151438');
      skyGrad.addColorStop(0.52, '#2c2060');
      skyGrad.addColorStop(1, '#442c7a');
    } else if (wave === 3) {
      skyGrad.addColorStop(0, '#1c1632');
      skyGrad.addColorStop(0.52, '#381f3e');
      skyGrad.addColorStop(1, '#522b45');
    } else if (wave === 2) {
      skyGrad.addColorStop(0, '#142142');
      skyGrad.addColorStop(0.54, '#25345e');
      skyGrad.addColorStop(1, '#3c3a57');
    } else {
      skyGrad.addColorStop(0, '#102042');
      skyGrad.addColorStop(0.52, '#1d3566');
      skyGrad.addColorStop(1, '#2d4c85');
    }
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Upper sky atmospheric wash (morning sun radiance in light / starry nebula in dark)
  const nebGrad = ctx.createRadialGradient(w * 0.5, floorY * 0.24, 10, w * 0.5, floorY * 0.30, w * 0.54);
  if (light) {
    if (maxMode) {
      nebGrad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      nebGrad.addColorStop(0.52, 'rgba(251, 146, 60, 0.16)');
      nebGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    } else if (wave === 3) {
      nebGrad.addColorStop(0, 'rgba(254, 215, 226, 0.24)');
      nebGrad.addColorStop(0.55, 'rgba(253, 186, 116, 0.10)');
      nebGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (wave === 4) {
      nebGrad.addColorStop(0, 'rgba(224, 231, 255, 0.24)');
      nebGrad.addColorStop(0.58, 'rgba(196, 181, 253, 0.10)');
      nebGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      nebGrad.addColorStop(0, 'rgba(255, 251, 235, 0.26)');
      nebGrad.addColorStop(0.52, 'rgba(254, 240, 138, 0.10)');
      nebGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
  } else if (maxMode) {
    nebGrad.addColorStop(0, 'rgba(251, 146, 60, 0.26)');
    nebGrad.addColorStop(0.55, 'rgba(225, 29, 72, 0.14)');
    nebGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    nebGrad.addColorStop(0, wave === 4 ? 'rgba(168, 85, 247, 0.22)' : wave === 3 ? 'rgba(244, 63, 94, 0.18)' : 'rgba(56, 189, 248, 0.18)');
    nebGrad.addColorStop(0.6, 'rgba(30, 58, 138, 0.08)');
    nebGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = nebGrad;
  ctx.fillRect(0, 0, w, floorY + 8);

  // Soft golden-tinted morning clouds drifting in light mode
  if (light) {
    ctx.save();
    const clouds = [
      { bx: 0.16, y: floorY * 0.20, rx: w * 0.14, ry: h * 0.048, speed: 4.5, a: 0.16 },
      { bx: 0.80, y: floorY * 0.24, rx: w * 0.16, ry: h * 0.052, speed: 3.4, a: 0.15 },
      { bx: 0.34, y: floorY * 0.36, rx: w * 0.12, ry: h * 0.036, speed: 2.6, a: 0.11 },
      { bx: 0.68, y: floorY * 0.39, rx: w * 0.13, ry: h * 0.038, speed: 2.9, a: 0.11 }
    ];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const cx = ((c.bx * w + elapsed * c.speed) % (w + c.rx * 2.4)) - c.rx * 1.2;
      const cg = ctx.createRadialGradient(cx, c.y, c.ry * 0.2, cx, c.y, c.rx);
      const tint = maxMode
        ? `rgba(254, 240, 138, ${(c.a * 1.35).toFixed(2)})`
        : wave === 3
          ? `rgba(255, 228, 230, ${(c.a * 1.2).toFixed(2)})`
          : wave === 2
            ? `rgba(254, 243, 199, ${(c.a * 1.25).toFixed(2)})`
            : `rgba(255, 251, 235, ${c.a.toFixed(2)})`;
      cg.addColorStop(0, tint);
      cg.addColorStop(0.62, maxMode ? 'rgba(253, 186, 116, 0.06)' : 'rgba(224, 242, 254, 0.06)');
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Celestial centerpiece: Warm Dawn Sun Halo (light) vs Brightened Eclipse Moon (dark)
  const moonX = w * 0.5;
  const moonY = Math.max(30, floorY * 0.25);
  const moonR = Math.min(28, Math.max(16, h * 0.095));
  ctx.save();
  if (light) {
    // Warm-white sunlit corona (gentle enough so central formation pops vividly)
    const sunHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.25, moonX, moonY, moonR * 3.1);
    sunHalo.addColorStop(0, maxMode ? 'rgba(255, 251, 235, 0.62)' : 'rgba(255, 251, 235, 0.48)');
    sunHalo.addColorStop(0.38, maxMode ? 'rgba(253, 224, 71, 0.34)' : 'rgba(254, 243, 199, 0.24)');
    sunHalo.addColorStop(1, 'rgba(255, 251, 235, 0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm morning sun disc
    ctx.fillStyle = maxMode ? 'rgba(254, 249, 195, 0.50)' : 'rgba(255, 251, 235, 0.36)';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 0.88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = maxMode ? 'rgba(254, 240, 138, 0.68)' : 'rgba(255, 251, 235, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.stroke();

    // Delicate golden temple astrolabe ring
    ctx.strokeStyle = maxMode ? 'rgba(254, 240, 138, 0.58)' : 'rgba(254, 243, 199, 0.44)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(moonX, moonY, moonR * 1.9, moonR * 0.36, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.globalAlpha = maxMode ? 0.42 : 0.30;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.7, moonX, moonY, moonR * 2.5);
    moonHalo.addColorStop(0, maxMode ? '#fbbf24' : bossTheme.core);
    moonHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = maxMode ? '#fde68a' : '#e2e8f0';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.stroke();

    // Thin tilted celestial ring around moon
    ctx.strokeStyle = maxMode ? 'rgba(251, 191, 36, 0.62)' : 'rgba(186, 230, 253, 0.48)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(moonX, moonY, moonR * 1.85, moonR * 0.36, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // --- 1B. Twinkling Starfield (dark) / Sunlit Morning Dust Motes (light) ---
  const starList = Array.isArray(stars) && stars.length > 0
    ? stars
    : Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 73 + 17) % 100) / 100,
      y: ((i * 41 + 9) % 58) / 100,
      r: 0.7 + (i % 4) * 0.35,
      phase: i * 1.1
    }));

  for (let i = 0; i < starList.length; i++) {
    const s = starList[i];
    const tw = 0.5 + 0.5 * Math.sin(elapsed * 2.1 + (s.phase || 0));
    if (light) {
      // Gentle drifting golden-white sunlit sky motes
      const alpha = 0.14 + 0.34 * tw;
      const sx = ((s.x * w + elapsed * (3 + (i % 3) * 1.4)) % w);
      const sy = s.y * h + Math.sin(elapsed * 1.2 + i) * 2.5;
      ctx.fillStyle = (maxMode || i % 3 === 0)
        ? `rgba(254, 243, 199, ${alpha.toFixed(2)})`
        : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (s.r || 1) * 1.05, 0, Math.PI * 2);
      ctx.fill();

      if ((s.r || 1) > 1.75 && tw > 0.78) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = '#fffbeb';
        drawStar4(ctx, sx, sy, 3.8, 0.85, elapsed * 0.4);
        ctx.fill();
        ctx.restore();
      }
    } else {
      const alpha = 0.26 + 0.58 * tw;
      const sx = s.x * w;
      const sy = s.y * h;
      ctx.fillStyle = maxMode
        ? `rgba(254, 215, 170, ${alpha.toFixed(2)})`
        : `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r || 1, 0, Math.PI * 2);
      ctx.fill();

      // Subtle 4-point sparkle on brightest stars
      if ((s.r || 1) > 1.75 && tw > 0.72) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.82;
        ctx.fillStyle = maxMode ? '#fef08a' : '#e0f2fe';
        drawStar4(ctx, sx, sy, 4.4, 0.95, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // --- 1C. Far Temple Spires & Mountain Ridges (flanking valley leaves center clear) ---
  ctx.save();
  if (light) {
    ctx.fillStyle = maxMode
      ? 'rgba(124, 45, 18, 0.48)'
      : wave === 3
        ? 'rgba(91, 65, 118, 0.44)'
        : wave === 4
          ? 'rgba(62, 74, 138, 0.44)'
          : 'rgba(56, 91, 140, 0.44)';
  } else {
    ctx.fillStyle = maxMode ? 'rgba(64, 22, 32, 0.66)' : 'rgba(20, 36, 70, 0.72)';
  }
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  // Left distant citadel spires
  ctx.lineTo(0, horizonY - h * 0.36);
  ctx.lineTo(w * 0.04, horizonY - h * 0.44);
  ctx.lineTo(w * 0.075, horizonY - h * 0.28);
  ctx.lineTo(w * 0.11, horizonY - h * 0.50);
  ctx.lineTo(w * 0.145, horizonY - h * 0.29);
  ctx.lineTo(w * 0.21, horizonY - h * 0.22);
  // Low central temple aqueduct valley
  ctx.lineTo(w * 0.31, horizonY - h * 0.10);
  ctx.lineTo(w * 0.50, horizonY - h * 0.075);
  ctx.lineTo(w * 0.69, horizonY - h * 0.10);
  // Right distant spires
  ctx.lineTo(w * 0.79, horizonY - h * 0.23);
  ctx.lineTo(w * 0.855, horizonY - h * 0.32);
  ctx.lineTo(w * 0.89, horizonY - h * 0.52);
  ctx.lineTo(w * 0.925, horizonY - h * 0.30);
  ctx.lineTo(w * 0.96, horizonY - h * 0.45);
  ctx.lineTo(w, horizonY - h * 0.34);
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Midground weathered Runic Stone Pillars & Broken Arch Silhouettes
  const pillarColor = light
    ? (maxMode
      ? 'rgba(138, 56, 22, 0.62)'
      : wave === 3
        ? 'rgba(104, 72, 128, 0.62)'
        : 'rgba(72, 106, 152, 0.66)')
    : (maxMode ? 'rgba(84, 30, 32, 0.74)' : 'rgba(29, 48, 88, 0.82)');
  const pillarEdge = light
    ? (maxMode ? 'rgba(254, 240, 138, 0.50)' : 'rgba(255, 251, 235, 0.44)')
    : (maxMode ? 'rgba(251, 146, 60, 0.28)' : 'rgba(186, 230, 253, 0.24)');
  const pillars = [
    { x: w * 0.055, pw: Math.max(14, w * 0.026), ph: h * 0.48, broken: false, side: 'left' },
    { x: w * 0.265, pw: Math.max(10, w * 0.018), ph: h * 0.30, broken: true, side: 'left' },
    { x: w * 0.735, pw: Math.max(10, w * 0.018), ph: h * 0.31, broken: true, side: 'right' },
    { x: w * 0.945, pw: Math.max(14, w * 0.026), ph: h * 0.49, broken: false, side: 'right' }
  ];

  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const left = p.x - p.pw * 0.5;
    const top = horizonY - p.ph;
    ctx.fillStyle = pillarColor;
    ctx.beginPath();
    ctx.moveTo(left - 2, horizonY);
    ctx.lineTo(left, top + (p.broken ? 7 : 0));
    if (p.broken) {
      ctx.lineTo(left + p.pw * 0.38, top + 2);
      ctx.lineTo(left + p.pw * 0.62, top + 11);
      ctx.lineTo(left + p.pw, top + 4);
    } else {
      ctx.lineTo(left - 3, top);
      ctx.lineTo(left + p.pw + 3, top);
      ctx.lineTo(left + p.pw, top + 6);
    }
    ctx.lineTo(left + p.pw + 2, horizonY);
    ctx.closePath();
    ctx.fill();

    // Inner-facing rim light on pillar
    ctx.strokeStyle = pillarEdge;
    ctx.lineWidth = light ? 1.2 : 1;
    ctx.beginPath();
    const rimX = p.side === 'left' ? left + p.pw : left;
    ctx.moveTo(rimX, top + 6);
    ctx.lineTo(rimX, horizonY);
    ctx.stroke();

    // Faint glowing carved vertical rune channel on pillar
    const runePulse = (light ? 0.32 : 0.26) + 0.16 * Math.sin(elapsed * 2.4 + i * 1.4);
    ctx.strokeStyle = p.side === 'left'
      ? (maxMode
        ? `rgba(254, 240, 138, ${runePulse.toFixed(2)})`
        : light
          ? `rgba(224, 242, 254, ${runePulse.toFixed(2)})`
          : `rgba(56, 189, 248, ${runePulse.toFixed(2)})`)
      : `rgba(244, 63, 94, ${Math.min(0.85, runePulse + bossCharge * 0.22).toFixed(2)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(p.x, top + 16);
    ctx.lineTo(p.x, horizonY - 14);
    ctx.stroke();
  }

  // Floating fractured ancient rune obelisks in upper far flanks
  const obelisks = [
    { x: w * 0.115, y: horizonY - h * 0.56, r: 9, phase: 0.4, color: maxMode ? '#fef08a' : heroAccent.primary },
    { x: w * 0.885, y: horizonY - h * 0.58, r: 9.5, phase: 2.3, color: bossTheme.core }
  ];
  for (let i = 0; i < obelisks.length; i++) {
    const ob = obelisks[i];
    const bob = Math.sin(elapsed * 1.5 + ob.phase) * 4;
    ctx.save();
    ctx.translate(ob.x, ob.y + bob);
    ctx.fillStyle = light ? 'rgba(66, 98, 146, 0.80)' : 'rgba(28, 46, 84, 0.86)';
    ctx.strokeStyle = light ? 'rgba(255, 251, 235, 0.48)' : 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1;
    drawPolygon(ctx, [
      [0, -ob.r * 1.8],
      [ob.r * 0.72, -ob.r * 0.2],
      [ob.r * 0.35, ob.r * 1.4],
      [-ob.r * 0.45, ob.r * 1.1],
      [-ob.r * 0.75, -ob.r * 0.35]
    ]);
    ctx.fill();
    ctx.stroke();

    // Small glowing rune glyph inside floating obelisk
    ctx.strokeStyle = ob.color;
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(elapsed * 3 + ob.phase);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, -ob.r * 0.85);
    ctx.lineTo(0, ob.r * 0.55);
    ctx.moveTo(-ob.r * 0.3, -ob.r * 0.2);
    ctx.lineTo(ob.r * 0.3, -ob.r * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // --- 1D. Distant Horizon Mist Glow (full-sky rect avoids any hard horizontal edge) ---
  const mistGrad = ctx.createRadialGradient(w * 0.5, horizonY + 4, 8, w * 0.5, horizonY + 4, Math.max(w * 0.52, h * 0.72));
  if (light) {
    if (maxMode) {
      mistGrad.addColorStop(0, 'rgba(254, 240, 138, 0.38)');
      mistGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.16)');
      mistGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    } else if (bossVulnerable) {
      mistGrad.addColorStop(0, 'rgba(244, 63, 94, 0.24)');
      mistGrad.addColorStop(0.46, 'rgba(251, 191, 36, 0.10)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (wave === 2) {
      // Wave 2 warm amber dawn horizon glow
      mistGrad.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
      mistGrad.addColorStop(0.48, 'rgba(251, 146, 60, 0.13)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (wave === 3) {
      mistGrad.addColorStop(0, 'rgba(253, 164, 175, 0.26)');
      mistGrad.addColorStop(0.48, 'rgba(251, 191, 36, 0.10)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      mistGrad.addColorStop(0, 'rgba(255, 251, 235, 0.28)');
      mistGrad.addColorStop(0.48, 'rgba(186, 230, 253, 0.14)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
  } else if (maxMode) {
    mistGrad.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
    mistGrad.addColorStop(0.42, 'rgba(225, 29, 72, 0.16)');
    mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (bossVulnerable) {
    mistGrad.addColorStop(0, 'rgba(244, 63, 94, 0.24)');
    mistGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.09)');
    mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    mistGrad.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
    mistGrad.addColorStop(0.48, 'rgba(99, 102, 241, 0.09)');
    mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, 0, w, horizonY + 4);

  // --- 1E. Perspective Stone Slab Floor & Embedded Runic Circuitry ---
  const floorH = Math.max(24, h - horizonY);
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  if (light) {
    if (maxMode) {
      floorGrad.addColorStop(0, '#9a4a1c');
      floorGrad.addColorStop(0.48, '#6e3015');
      floorGrad.addColorStop(1, '#471c10');
    } else {
      floorGrad.addColorStop(0, '#5c7aa6');
      floorGrad.addColorStop(0.48, '#425d87');
      floorGrad.addColorStop(1, '#2f456b');
    }
  } else if (maxMode) {
    floorGrad.addColorStop(0, '#4f2018');
    floorGrad.addColorStop(0.48, '#2e151f');
    floorGrad.addColorStop(1, '#170c1a');
  } else {
    floorGrad.addColorStop(0, '#2a3e66');
    floorGrad.addColorStop(0.48, '#1b2b4a');
    floorGrad.addColorStop(1, '#121e36');
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, w, floorH + 2);

  // Perspective converging stone slab joints
  const vpX = w * 0.5;
  const vpY = horizonY - h * 0.32;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, w, floorH + 2);
  ctx.clip();

  const slabStroke = light
    ? (maxMode ? 'rgba(254, 240, 138, 0.34)' : 'rgba(254, 243, 199, 0.26)')
    : (maxMode ? 'rgba(251, 191, 36, 0.28)' : 'rgba(186, 230, 253, 0.22)');
  ctx.strokeStyle = slabStroke;
  ctx.lineWidth = light ? 1.1 : 1.05;
  for (let i = -7; i <= 7; i++) {
    const topX = vpX + i * (w * 0.078);
    const botX = vpX + (topX - vpX) * ((h - vpY) / (horizonY - vpY));
    ctx.beginPath();
    ctx.moveTo(topX, horizonY);
    ctx.lineTo(botX, h + 2);
    ctx.stroke();
  }

  // Horizontal perspective stone courses
  const rowFracs = [0.16, 0.40, 0.72];
  for (let i = 0; i < rowFracs.length; i++) {
    const ry = horizonY + floorH * rowFracs[i];
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
  }

  // Embedded glowing energy circuit veins linking hero pedestal <-> center <-> boss pedestal
  const circuitY = floorY + 2;
  const veinAlpha = (maxMode ? 0.56 : frenzyMode ? 0.40 : 0.28) + (light ? 0.12 : 0.04);
  const heroCircuitGrad = ctx.createLinearGradient(heroBaseX, circuitY, w * 0.5, circuitY);
  heroCircuitGrad.addColorStop(0, maxMode ? '#fef08a' : (light ? '#e0f2fe' : heroAccent.primary));
  heroCircuitGrad.addColorStop(1, light ? 'rgba(254, 243, 199, 0.16)' : 'rgba(56, 189, 248, 0.12)');
  ctx.strokeStyle = heroCircuitGrad;
  ctx.globalAlpha = Math.min(0.95, veinAlpha + 0.08 * Math.sin(elapsed * 4.5));
  ctx.lineWidth = maxMode ? 2.2 : 1.65;
  ctx.beginPath();
  ctx.moveTo(heroBaseX + 36, circuitY);
  ctx.lineTo(w * 0.34, circuitY);
  ctx.lineTo(w * 0.37, circuitY + 5);
  ctx.lineTo(w * 0.48, circuitY + 5);
  ctx.stroke();

  const bossCircuitGrad = ctx.createLinearGradient(bossBaseX, circuitY, w * 0.5, circuitY);
  bossCircuitGrad.addColorStop(0, bossVulnerable ? '#f43f5e' : bossTheme.core);
  bossCircuitGrad.addColorStop(1, 'rgba(244, 63, 94, 0.12)');
  ctx.strokeStyle = bossCircuitGrad;
  ctx.globalAlpha = Math.min(0.95, veinAlpha + bossCharge * 0.24 + 0.08 * Math.sin(elapsed * 4.5 + 1.5));
  ctx.beginPath();
  ctx.moveTo(bossBaseX - 38, circuitY);
  ctx.lineTo(w * 0.66, circuitY);
  ctx.lineTo(w * 0.63, circuitY + 5);
  ctx.lineTo(w * 0.52, circuitY + 5);
  ctx.stroke();

  // MAX Mode glowing floor cracks radiating from center
  if (maxMode) {
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.36 + 0.18 * Math.sin(elapsed * 9)).toFixed(2)})`;
    ctx.lineWidth = 1.55;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(vpX + i * (w * 0.11), horizonY);
      ctx.lineTo(vpX + i * (w * 0.19), h);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Illuminated stone arena horizon rim lip
  const lipGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
  if (light) {
    lipGrad.addColorStop(0, 'rgba(255, 251, 235, 0.26)');
    lipGrad.addColorStop(0.2, maxMode ? 'rgba(254, 240, 138, 0.85)' : 'rgba(224, 242, 254, 0.68)');
    lipGrad.addColorStop(0.5, maxMode ? 'rgba(255, 251, 235, 0.94)' : 'rgba(254, 243, 199, 0.72)');
    lipGrad.addColorStop(0.8, bossVulnerable ? 'rgba(244, 63, 94, 0.82)' : 'rgba(253, 164, 175, 0.56)');
    lipGrad.addColorStop(1, 'rgba(255, 251, 235, 0.26)');
  } else {
    lipGrad.addColorStop(0, 'rgba(186, 230, 253, 0.18)');
    lipGrad.addColorStop(0.2, maxMode ? 'rgba(251, 191, 36, 0.72)' : 'rgba(56, 189, 248, 0.52)');
    lipGrad.addColorStop(0.5, maxMode ? 'rgba(254, 240, 138, 0.88)' : 'rgba(226, 232, 240, 0.45)');
    lipGrad.addColorStop(0.8, bossVulnerable ? 'rgba(244, 63, 94, 0.78)' : 'rgba(244, 63, 94, 0.44)');
    lipGrad.addColorStop(1, 'rgba(186, 230, 253, 0.18)');
  }
  ctx.strokeStyle = lipGrad;
  ctx.lineWidth = maxMode ? 2.2 : 1.7;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w, horizonY);
  ctx.stroke();

  // --- 1F. Left & Right Combatant Ground Pedestal Glows ---
  const heroPedRx = Math.min(58, Math.max(36, w * 0.088));
  const bossPedRx = Math.min(66, Math.max(42, w * 0.098));
  const pedRy = Math.min(13, Math.max(8, floorH * 0.28));
  const pedY = floorY + 2;

  // Hero pedestal
  ctx.save();
  const heroPulse = 0.75 + 0.25 * Math.sin(elapsed * 3.4);
  const heroCol = maxMode ? '#fef08a' : heroAccent.primary;
  const hGlow = ctx.createRadialGradient(heroBaseX, pedY, 4, heroBaseX, pedY, heroPedRx * 1.15);
  hGlow.addColorStop(0, maxMode ? 'rgba(251, 191, 36, 0.42)' : heroAccent.glow);
  hGlow.addColorStop(0.65, maxMode ? 'rgba(249, 115, 22, 0.16)' : 'rgba(56, 189, 248, 0.12)');
  hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hGlow;
  ctx.beginPath();
  ctx.ellipse(heroBaseX, pedY, heroPedRx * 1.15, pedRy * 1.35, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = light && !maxMode ? '#e0f2fe' : heroCol;
  ctx.globalAlpha = (light ? 0.50 : 0.42) * heroPulse;
  ctx.lineWidth = light ? 1.5 : 1.3;
  ctx.beginPath();
  ctx.ellipse(heroBaseX, pedY, heroPedRx * 0.88, pedRy * 0.85, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating rune ticks on hero pedestal
  ctx.globalAlpha = (light ? 0.56 : 0.48) * heroPulse;
  ctx.setLineDash([5, 7]);
  ctx.lineDashOffset = -elapsed * 16;
  ctx.beginPath();
  ctx.ellipse(heroBaseX, pedY, heroPedRx * 0.64, pedRy * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Boss pedestal
  ctx.save();
  const bossPulse = bossVulnerable
    ? 0.55 + 0.45 * Math.sin(elapsed * 13)
    : 0.72 + 0.28 * Math.sin(elapsed * 2.8 + 1.1);
  const bossCol = bossVulnerable ? '#f43f5e' : bossTheme.core;
  const bGlow = ctx.createRadialGradient(bossBaseX, pedY, 5, bossBaseX, pedY, bossPedRx * 1.18);
  bGlow.addColorStop(0, bossVulnerable ? 'rgba(244, 63, 94, 0.48)' : 'rgba(244, 63, 94, 0.28)');
  bGlow.addColorStop(0.65, 'rgba(126, 34, 206, 0.12)');
  bGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bGlow;
  ctx.beginPath();
  ctx.ellipse(bossBaseX, pedY, bossPedRx * 1.18, pedRy * 1.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = bossCol;
  ctx.globalAlpha = (light ? 0.48 : 0.38) * bossPulse + bossCharge * 0.28;
  ctx.lineWidth = bossVulnerable ? 2.1 : 1.5;
  ctx.beginPath();
  ctx.ellipse(bossBaseX, pedY, bossPedRx * 0.9, pedRy * 0.9, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = (light ? 0.52 : 0.45) * bossPulse + bossCharge * 0.28;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = elapsed * 18;
  ctx.beginPath();
  ctx.ellipse(bossBaseX, pedY, bossPedRx * 0.66, pedRy * 0.64, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // --- 1G. Boss Vulnerable Crimson Edge Alert Pulse ---
  if (bossVulnerable) {
    const alertA = 0.12 + 0.14 * (0.5 + 0.5 * Math.sin(elapsed * 10));
    const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.66);
    edgeGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
    edgeGrad.addColorStop(1, `rgba(225, 29, 72, ${alertA.toFixed(3)})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

// ============================================================================
// 2. HIGH-DETAIL 10-ARCHETYPE WEAPON RENDERER
// ============================================================================

export function drawWeaponDetailed(ctx, opts = {}) {
  const {
    x = 0,
    y = 0,
    weaponType = 'blade',
    weaponElement = 'fire',
    weaponStar = 0,
    elapsed = 0,
    lunge = 0,
    casting = 0,
    scale = 1,
    isAfterimage = false,
    tintColor = null
  } = opts;

  const pal = resolvePalette(weaponElement);
  const star = Math.max(0, Math.min(3, Math.round(Number(weaponStar) || 0)));
  const strike = clamp01(lunge);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Dynamic combat swing angle per weapon type (angled forward-right in heroic guard so face/chest stay crystal clear!)
  let baseAngle = 0.36;
  let swingDelta = strike * 0.92;
  if (weaponType === 'bow') {
    baseAngle = 0.04;
    swingDelta = -strike * 0.14;
  } else if (weaponType === 'shield') {
    baseAngle = 0.08;
    swingDelta = strike * 0.24;
  } else if (weaponType === 'grimoire') {
    baseAngle = -0.08;
    swingDelta = -strike * 0.14;
  } else if (weaponType === 'spear') {
    baseAngle = 0.58;
    swingDelta = strike * 0.56;
  } else if (weaponType === 'staff') {
    baseAngle = 0.26;
    swingDelta = strike * 0.52 - casting * 0.18;
  } else if (weaponType === 'scythe') {
    baseAngle = 0.24;
    swingDelta = strike * 0.88;
  } else if (weaponType === 'hammer' || weaponType === 'axe') {
    baseAngle = 0.42;
    swingDelta = strike * 0.88;
  }
  const idleSway = Math.sin(elapsed * 3.5) * 0.045;
  ctx.rotate(baseAngle + idleSway + swingDelta);

  // Fast silhouette path for afterimages
  if (isAfterimage) {
    ctx.fillStyle = tintColor || pal.primary;
    ctx.strokeStyle = tintColor || pal.primary;
    ctx.lineWidth = 3;
    if (weaponType === 'bow') {
      ctx.beginPath();
      ctx.arc(0, -10, 22, -Math.PI * 0.56, Math.PI * 0.56);
      ctx.stroke();
    } else if (weaponType === 'shield') {
      drawPolygon(ctx, [[0, -24], [15, -15], [13, 7], [0, 19], [-13, 7], [-15, -15]]);
      ctx.fill();
    } else if (weaponType === 'grimoire') {
      roundRectPath(ctx, -14, -22, 28, 18, 3);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-4, 10);
      ctx.lineTo(-4, -46);
      ctx.lineTo(0, -56);
      ctx.lineTo(5, -46);
      ctx.lineTo(4, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // --- Star-Tier Evolution Aura (1★ Cyan, 2★ Gold, 3★ Mythic Purple-Gold) ---
  if (star >= 1) {
    const auraCol = star >= 3 ? '#c084fc' : star === 2 ? '#fbbf24' : '#38bdf8';
    const auraSec = star >= 3 ? '#fde047' : star === 2 ? '#fef08a' : '#bae6fd';
    const centerY = weaponType === 'shield' || weaponType === 'grimoire' ? -6 : -26;
    const auraR = 20 + star * 6;

    ctx.save();
    drawContactRimGlow(ctx, 0, centerY, auraR * 1.15, auraCol, 0.26 + 0.10 * Math.sin(elapsed * 6));

    // Rotating evolution star ring
    ctx.translate(0, centerY);
    ctx.strokeStyle = auraSec;
    ctx.globalAlpha = 0.45 + 0.18 * Math.sin(elapsed * 5);
    ctx.lineWidth = star >= 3 ? 1.6 : 1.2;
    ctx.setLineDash(star >= 3 ? [6, 4] : [4, 7]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 + star * 2.5, 22 + star * 3, elapsed * (star >= 3 ? 2.2 : 1.3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (star >= 2) {
      const count = star >= 3 ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const a = elapsed * (star >= 3 ? 3.2 : 2.1) + (i * Math.PI * 2) / count;
        const sx = Math.cos(a) * (13 + star * 2.2);
        const sy = Math.sin(a) * (20 + star * 2.5);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = i % 2 === 0 ? auraSec : auraCol;
        drawStar4(ctx, sx, sy, star >= 3 ? 4.4 : 3.4, 1.3, elapsed * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Subtle weapon-edge glow (single lightweight shadowBlur for hero weapon)
  const metalGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, pal.secondary);
    g.addColorStop(0.45, pal.primary);
    g.addColorStop(1, pal.dark);
    return g;
  };
  const goldTrim = star >= 2 ? '#fde047' : '#fbbf24';
  const outlineDark = '#0b1121';

  ctx.save();
  ctx.shadowColor = star >= 3 ? '#e879f9' : pal.primary;
  ctx.shadowBlur = 7 + star * 3;

  switch (weaponType) {
    case 'staff': {
      // Ornate twisted arcane staff
      const shaftGrad = ctx.createLinearGradient(-3, 22, 3, -34);
      shaftGrad.addColorStop(0, '#78350f');
      shaftGrad.addColorStop(0.5, '#d6b48c');
      shaftGrad.addColorStop(1, '#fbbf24');
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, -32);
      ctx.stroke();

      ctx.strokeStyle = shaftGrad;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, 21);
      ctx.lineTo(0, -31);
      ctx.stroke();

      // Golden collar & flowing rune ribbon
      ctx.fillStyle = goldTrim;
      roundRectPath(ctx, -4.5, -31, 9, 5, 2);
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3, -27);
      ctx.quadraticCurveTo(-13, -22 + Math.sin(elapsed * 7) * 3, -15, -11);
      ctx.stroke();

      // Crescent golden prongs
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -42, 10.5, 0.35, Math.PI * 2 - 0.35);
      ctx.stroke();

      // Faceted levitating elemental crystal core
      const bob = Math.sin(elapsed * 5) * 1.5;
      ctx.fillStyle = metalGrad(-6, -49 + bob, 6, -35 + bob);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      drawPolygon(ctx, [
        [0, -51 + bob],
        [6.5, -42 + bob],
        [0, -33 + bob],
        [-6.5, -42 + bob]
      ]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.5, -44 + bob, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'spear': {
      // Long steel polearm + winged dragon spearhead + pennant
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(0, -30);
      ctx.stroke();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 23);
      ctx.lineTo(0, -29);
      ctx.stroke();

      // Crimson-gold grip bands & fluttering war pennant
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-2, -26);
      ctx.quadraticCurveTo(-14, -24 + Math.sin(elapsed * 9) * 3.5, -20, -14);
      ctx.lineTo(-14, -12 + Math.cos(elapsed * 8) * 2.5);
      ctx.quadraticCurveTo(-9, -19, -2, -20);
      ctx.closePath();
      ctx.fill();

      // Winged guard collar
      ctx.fillStyle = goldTrim;
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 1.1;
      drawPolygon(ctx, [[0, -31], [10, -27], [6, -23], [0, -25], [-6, -23], [-10, -27]]);
      ctx.fill();
      ctx.stroke();

      // Razor fluted spearhead
      ctx.fillStyle = metalGrad(-7, -58, 7, -28);
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.3;
      drawPolygon(ctx, [[0, -59], [7.5, -36], [3.5, -28], [-3.5, -28], [-7.5, -36]]);
      ctx.fill();
      ctx.stroke();

      // Specular central ridge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -55);
      ctx.lineTo(0, -30);
      ctx.stroke();
      break;
    }

    case 'bow': {
      // Sculpted recurve elemental bow + nocked blazing energy arrow
      const pull = 4 + (strike + casting) * 6;
      // Bowstring
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.lineTo(-6 - pull, -9);
      ctx.lineTo(-4, 14);
      ctx.stroke();

      // Recurve limbs
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.bezierCurveTo(16, -28, 18, -14, 10, -9);
      ctx.bezierCurveTo(18, -4, 16, 10, -4, 14);
      ctx.stroke();

      ctx.strokeStyle = metalGrad(-4, -32, 16, 14);
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.bezierCurveTo(16, -28, 18, -14, 10, -9);
      ctx.bezierCurveTo(18, -4, 16, 10, -4, 14);
      ctx.stroke();

      // Golden grip riser
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(10, -14);
      ctx.lineTo(10, -4);
      ctx.stroke();

      // Nocked blazing elemental arrow
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6 - pull, -9);
      ctx.lineTo(24, -9);
      ctx.stroke();

      ctx.fillStyle = pal.primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      drawPolygon(ctx, [[30, -9], [20, -14], [22, -9], [20, -4]]);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'axe': {
      // Reinforced haft + massive twin-horned battleaxe head
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -40);
      ctx.stroke();

      ctx.strokeStyle = '#b08968';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(0, -39);
      ctx.stroke();

      // Top spear spike
      ctx.fillStyle = goldTrim;
      drawPolygon(ctx, [[0, -50], [4, -38], [-4, -38]]);
      ctx.fill();

      // Forward crescent razor axe head
      ctx.fillStyle = metalGrad(2, -42, 22, -16);
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2, -37);
      ctx.quadraticCurveTo(18, -44, 23, -29);
      ctx.quadraticCurveTo(21, -15, 6, -15);
      ctx.quadraticCurveTo(10, -25, 2, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular razor edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(15, -40);
      ctx.quadraticCurveTo(23, -30, 17, -18);
      ctx.stroke();

      // Back counter-beak spike
      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 1.2;
      drawPolygon(ctx, [[-2, -34], [-14, -30], [-10, -24], [-2, -26]]);
      ctx.fill();
      ctx.stroke();

      // Central core gem
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(0, -30, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shield': {
      // Royal beveled heater combat shield with 8-point star crest
      ctx.fillStyle = metalGrad(-15, -24, 15, 20);
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 2.6;
      drawPolygon(ctx, [
        [0, -26],
        [16, -19],
        [15, 4],
        [0, 20],
        [-15, 4],
        [-16, -19]
      ]);
      ctx.fill();
      ctx.stroke();

      // Recessed inner plate
      ctx.fillStyle = pal.dark;
      ctx.globalAlpha = 0.55;
      drawPolygon(ctx, [
        [0, -20],
        [11, -15],
        [10, 2],
        [0, 14],
        [-10, 2],
        [-11, -15]
      ]);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Embossed star crest & glowing crystal boss
      ctx.fillStyle = pal.secondary;
      drawStar4(ctx, 0, -4, 9.5, 3.6, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'daggers': {
      // Twin curved assassin fang-blades (main forward + secondary reverse arc)
      const drawSingleDagger = (ox, oy, rot, len) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(rot);
        // Grip
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(0, -3);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Swept crossguard
        ctx.strokeStyle = goldTrim;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-6, -3);
        ctx.lineTo(6, -1);
        ctx.stroke();
        // Curved serrated blade
        ctx.fillStyle = metalGrad(-4, -len, 6, -2);
        ctx.strokeStyle = pal.secondary;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-3, -3);
        ctx.quadraticCurveTo(-5, -len * 0.58, 3, -len);
        ctx.quadraticCurveTo(7, -len * 0.45, 3, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(1, -5);
        ctx.quadraticCurveTo(4, -len * 0.5, 2.5, -len + 2);
        ctx.stroke();
        ctx.restore();
      };

      drawSingleDagger(0, 0, 0.12, 34);
      drawSingleDagger(-9, 6, -0.78, 28);
      break;
    }

    case 'scythe': {
      // Tall dark polearm + sweeping crescent reaper blade
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 5.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 24);
      ctx.quadraticCurveTo(3, -8, 0, -40);
      ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 23);
      ctx.quadraticCurveTo(3, -8, 0, -39);
      ctx.stroke();

      // Collar ring
      ctx.fillStyle = goldTrim;
      ctx.beginPath();
      ctx.arc(0, -38, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Sweeping crescent scythe blade
      ctx.fillStyle = metalGrad(0, -46, 32, -14);
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, -41);
      ctx.bezierCurveTo(18, -50, 34, -36, 32, -12);
      ctx.bezierCurveTo(24, -24, 13, -30, 0, -31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Razor inner highlight arc
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(3, -41);
      ctx.bezierCurveTo(19, -46, 31, -34, 30, -16);
      ctx.stroke();

      // Rear spike counterweight
      ctx.fillStyle = pal.dark;
      drawPolygon(ctx, [[-1, -40], [-13, -38], [-4, -34]]);
      ctx.fill();
      break;
    }

    case 'grimoire': {
      // Levitating open gilded spellbook + projecting elemental rune circle
      const bob = Math.sin(elapsed * 4.2) * 2.5;
      ctx.translate(4, -14 + bob);
      ctx.scale(1.18, 1.18);

      // Floating magic ring above open pages
      ctx.save();
      ctx.translate(0, -15);
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.78 + 0.2 * Math.sin(elapsed * 6);
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      drawStar4(ctx, 0, 0, 5, 1.6, elapsed * 2.5);
      ctx.fill();
      ctx.restore();

      // Open dark leather cover wings
      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 1.8;
      drawPolygon(ctx, [[-17, -2], [-2, 3], [17, -2], [14, 11], [0, 15], [-14, 11]]);
      ctx.fill();
      ctx.stroke();

      // Glowing open parchment pages
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(-7, 2, -14, 2);
      ctx.lineTo(-15, -6);
      ctx.quadraticCurveTo(-6, -7, 0, -1);
      ctx.quadraticCurveTo(6, -7, 15, -6);
      ctx.lineTo(14, 2);
      ctx.quadraticCurveTo(7, 2, 0, 8);
      ctx.closePath();
      ctx.fill();

      // Glowing rune text lines on pages
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-11, -3);
      ctx.lineTo(-3, -1);
      ctx.moveTo(-11, 0.5);
      ctx.lineTo(-4, 2);
      ctx.moveTo(3, -1);
      ctx.lineTo(11, -3);
      ctx.moveTo(4, 2);
      ctx.lineTo(11, 0.5);
      ctx.stroke();
      break;
    }

    case 'hammer': {
      // Heavy reinforced shaft + beveled hexagonal warhammer head with glowing core vents
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 6.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -38);
      ctx.stroke();

      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(0, -37);
      ctx.stroke();

      // Top crown spike
      ctx.fillStyle = goldTrim;
      drawPolygon(ctx, [[0, -49], [4.5, -39], [-4.5, -39]]);
      ctx.fill();

      // Massive beveled hammer block
      ctx.fillStyle = metalGrad(-15, -40, 15, -20);
      ctx.strokeStyle = goldTrim;
      ctx.lineWidth = 1.8;
      drawPolygon(ctx, [
        [-13, -40],
        [13, -40],
        [17, -34],
        [17, -26],
        [13, -20],
        [-13, -20],
        [-17, -26],
        [-17, -34]
      ]);
      ctx.fill();
      ctx.stroke();

      // Glowing elemental vents on impact faces
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(-15, -34, 3, 8);
      ctx.fillRect(12, -34, 3, 8);
      ctx.fillStyle = '#ffffff';
      drawStar4(ctx, 0, -30, 5.2, 2, 0);
      ctx.fill();
      break;
    }

    case 'blade':
    default: {
      // Heroic rune broadsword/katana with fuller, specular edge, winged crossguard & pommel gem
      // Grip
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -6);
      ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 13);
      ctx.lineTo(0, -6);
      ctx.stroke();

      // Pommel jewel
      ctx.fillStyle = goldTrim;
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 15.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tapered elemental blade
      const bladeLen = 54 + star * 2.5;
      ctx.fillStyle = metalGrad(-6, -bladeLen, 7, -8);
      ctx.strokeStyle = star >= 3 ? '#fef08a' : pal.secondary;
      ctx.lineWidth = 1.4;
      drawPolygon(ctx, [
        [-5.2, -8],
        [-4.5, -bladeLen + 11],
        [0.8, -bladeLen],
        [5.2, -bladeLen + 13],
        [4.8, -8]
      ]);
      ctx.fill();
      ctx.stroke();

      // Inner dark fuller groove & razor white highlight ridge
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(-1.2, -12);
      ctx.lineTo(-1.2, -bladeLen + 18);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(1.6, -10);
      ctx.lineTo(1.6, -bladeLen + 12);
      ctx.lineTo(0.8, -bladeLen + 1);
      ctx.stroke();

      // Winged metallic crossguard + central gem
      ctx.fillStyle = goldTrim;
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 1.2;
      drawPolygon(ctx, [
        [-11, -10.5],
        [-4, -7],
        [4, -7],
        [11, -10.5],
        [8, -4.5],
        [0, -3.5],
        [-8, -4.5]
      ]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(0, -7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 3. THREE MASTERPIECE HERO CLASSES (2.5D LAYERED SKELETAL ART)
// ============================================================================

function drawCastingSigil(ctx, x, y, casting, element, elapsed) {
  if (casting <= 0.02) return;
  const pal = resolvePalette(element);
  const r = 10 + casting * 10;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, casting * 1.15);

  drawContactRimGlow(ctx, 0, 0, r * 1.7, pal.primary, 0.55);

  ctx.rotate(elapsed * 4.2);
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inscribed arcane triangle
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const px = Math.cos(a) * r * 0.86;
    const py = Math.sin(a) * r * 0.86;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  drawStar4(ctx, 0, 0, 4.5, 1.5, -elapsed * 5);
  ctx.fill();
  ctx.restore();
}

function drawHeroMaxAura(ctx, elapsed, floorOffset = 0) {
  ctx.save();
  const pulse = 0.65 + 0.35 * Math.sin(elapsed * 11);
  const g = ctx.createRadialGradient(0, -48, 6, 0, -48, 56 + pulse * 8);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.38)');
  g.addColorStop(0.5, 'rgba(249, 115, 22, 0.24)');
  g.addColorStop(1, 'rgba(225, 29, 72, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -48, 58 + pulse * 8, 0, Math.PI * 2);
  ctx.fill();

  // Rising anime flame wisps behind hero
  for (let i = -2; i <= 2; i++) {
    const fx = i * 11;
    const fh = 38 + Math.sin(elapsed * 13 + i * 1.9) * 14;
    const sway = Math.sin(elapsed * 11 + i) * 5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.32)' : 'rgba(244, 63, 94, 0.26)';
    ctx.beginPath();
    ctx.moveTo(fx - 6, floorOffset);
    ctx.quadraticCurveTo(fx + sway, floorOffset - fh * 0.55, fx + sway * 0.4, floorOffset - fh);
    ctx.quadraticCurveTo(fx - sway * 0.6, floorOffset - fh * 0.55, fx + 6, floorOffset);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHeroShieldDome(ctx, elapsed, heroClass) {
  const accent = HERO_CLASS_ACCENTS[heroClass] || HERO_CLASS_ACCENTS.blade_master;
  const col = heroClass === 'aegis_knight' ? '#fbbf24' : '#38bdf8';
  const pulse = 0.8 + 0.2 * Math.sin(elapsed * 5.2);
  ctx.save();
  ctx.translate(2, -52);

  // Translucent energy dome
  const domeG = ctx.createRadialGradient(0, 0, 26, 0, 0, 56);
  domeG.addColorStop(0, 'rgba(56, 189, 248, 0.02)');
  domeG.addColorStop(0.76, heroClass === 'aegis_knight' ? 'rgba(251, 191, 36, 0.14)' : 'rgba(56, 189, 248, 0.14)');
  domeG.addColorStop(1, heroClass === 'aegis_knight' ? 'rgba(254, 240, 138, 0.36)' : 'rgba(186, 230, 253, 0.34)');
  ctx.fillStyle = domeG;
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer rim + rotating dashed arcane ring
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.72 * pulse;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 56, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accent.secondary;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 10]);
  ctx.lineDashOffset = -elapsed * 24;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBladeMaster(ctx, params) {
  const {
    elapsed, strike, hurtAmt, castAmt, weaponType, weaponElement,
    weaponStar, hasWeapon, maxMode, isAfterimage, tintColor
  } = params;

  const breath = Math.sin(elapsed * 3.8) * 1.4;
  const lean = 0.09 + strike * 0.24 - hurtAmt * 0.22;
  const speedFreq = 8.5 + strike * 7 + (maxMode ? 4 : 0);

  // Fast KOF dash afterimage silhouette
  if (isAfterimage) {
    ctx.save();
    ctx.rotate(lean);
    ctx.fillStyle = tintColor || '#38bdf8';
    // Twin scarf tails
    const w1 = Math.sin(elapsed * speedFreq) * 5;
    ctx.beginPath();
    ctx.moveTo(-4, -68);
    ctx.quadraticCurveTo(-24, -72 + w1, -44, -56 + w1);
    ctx.lineTo(-39, -48 + w1);
    ctx.quadraticCurveTo(-18, -60, -4, -60);
    ctx.closePath();
    ctx.fill();
    // Agile torso + legs + helmet silhouette
    drawPolygon(ctx, [
      [-18, -1], [-10, -24], [-6, -42], [-11, -67], [11, -67],
      [9, -41], [17, -20], [18, 0], [10, 0], [8, -19], [1, -34], [-6, -20], [-11, -1]
    ]);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(4, -81, 10.5, 0, Math.PI * 2);
    ctx.fill();
    if (hasWeapon) {
      drawWeaponDetailed(ctx, {
        x: 20 + strike * 6, y: -46 + breath, weaponType, weaponElement, weaponStar,
        elapsed, lunge: strike, isAfterimage: true, tintColor: tintColor || '#38bdf8'
      });
    }
    ctx.restore();
    return;
  }

  // 0. Ground shadow
  drawGroundShadow(ctx, 28, 6.5, 0.56, strike * 4);

  ctx.save();
  ctx.translate(strike * 4 - hurtAmt * 5, 0);
  ctx.rotate(lean);

  const ink = '#090e1a';
  const w1 = Math.sin(elapsed * speedFreq) * (4.5 + strike * 3.5);
  const w2 = Math.cos(elapsed * (speedFreq * 0.86) + 0.9) * (5 + strike * 3);

  // 1. Twin-Tailed Split Crimson Scarf (behind body)
  const scarfGrad = ctx.createLinearGradient(-4, -70, -44, -46);
  scarfGrad.addColorStop(0, '#be123c');
  scarfGrad.addColorStop(0.55, '#f43f5e');
  scarfGrad.addColorStop(1, '#fb7185');

  // Lower tail
  ctx.fillStyle = '#9f1239';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -65 + breath);
  ctx.bezierCurveTo(-18, -62 + w2 * 0.5, -28, -48 + w2, -41, -38 + w1 * 0.7);
  ctx.lineTo(-35, -33 + w1 * 0.7);
  ctx.bezierCurveTo(-24, -44 + w2, -14, -55, -2, -59 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper main whipping tail
  ctx.fillStyle = scarfGrad;
  ctx.beginPath();
  ctx.moveTo(-3, -70 + breath);
  ctx.bezierCurveTo(-19, -76 + w1 * 0.6, -32, -64 + w1, -46, -54 + w2 * 0.8);
  ctx.lineTo(-42, -47 + w2 * 0.8);
  ctx.bezierCurveTo(-28, -56 + w1, -16, -65, -2, -63 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing dark-teal anime ponytail hair from helmet back
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, -84 + breath);
  ctx.quadraticCurveTo(-18, -89 + w1 * 0.4, -27, -75 + w2 * 0.5);
  ctx.lineTo(-20, -76 + w2 * 0.4);
  ctx.quadraticCurveTo(-15, -72 + w1 * 0.3, -24, -67 + w1 * 0.4);
  ctx.quadraticCurveTo(-12, -74, -3, -76 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Back Arm + Hovering Off-Hand Cyan Energy Short-Blade
  ctx.save();
  const offHandX = castAmt > 0.05 ? 16 * castAmt - 14 * (1 - castAmt) : -17 - strike * 5;
  const offHandY = castAmt > 0.05 ? -58 * castAmt - 48 * (1 - castAmt) : -48 + breath;

  // Back upper & forearm
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -63 + breath);
  ctx.lineTo((offHandX - 8) * 0.5 - 3, (offHandY - 63) * 0.5 + 4);
  ctx.lineTo(offHandX, offHandY);
  ctx.stroke();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4.6;
  ctx.stroke();

  // Floating off-hand cyan phantom energy dagger (elongates during lunge!)
  ctx.save();
  ctx.translate(offHandX - 2, offHandY - 2);
  ctx.rotate(castAmt > 0.1 ? -0.3 : -0.75 - strike * 0.55);
  const daggerLen = 22 + strike * 16 + (maxMode ? 6 : 0);
  const dgGrad = ctx.createLinearGradient(0, 0, 0, -daggerLen);
  dgGrad.addColorStop(0, '#0284c7');
  dgGrad.addColorStop(0.5, '#38bdf8');
  dgGrad.addColorStop(1, '#ecfeff');
  ctx.fillStyle = dgGrad;
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 8;
  drawPolygon(ctx, [[-2.4, 2], [0, -daggerLen], [2.6, -daggerLen * 0.35], [1.8, 2]]);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  ctx.restore();

  // 3. Back Leg (planted back-left in agile lunge)
  const legDark = ctx.createLinearGradient(-18, -36, -6, 0);
  legDark.addColorStop(0, '#0f172a');
  legDark.addColorStop(1, '#1e293b');
  ctx.fillStyle = legDark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  // Thigh
  drawPolygon(ctx, [[-8, -40], [1, -39], [-7, -21], [-14, -22]]);
  ctx.fill();
  ctx.stroke();
  // Shin greave + boot
  drawPolygon(ctx, [[-14, -22], [-7, -21], [-14, -5], [-21, -2], [-15, 0], [-11, -3]]);
  ctx.fill();
  ctx.stroke();
  // Back knee guard
  ctx.fillStyle = '#334155';
  drawPolygon(ctx, [[-15, -24], [-7, -24], [-9, -18], [-15, -19]]);
  ctx.fill();
  ctx.stroke();

  // 4. Front Leg (dynamic bent leading combat leg)
  const frontThighGrad = ctx.createLinearGradient(-2, -40, 18, -20);
  frontThighGrad.addColorStop(0, '#172554');
  frontThighGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = frontThighGrad;
  drawPolygon(ctx, [[0, -40], [9, -39], [16, -21], [8, -20]]);
  ctx.fill();
  ctx.stroke();

  // Armored shin greave & pointed combat sabaton
  const greaveGrad = ctx.createLinearGradient(8, -21, 20, 0);
  greaveGrad.addColorStop(0, '#334155');
  greaveGrad.addColorStop(0.5, '#1e293b');
  greaveGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = greaveGrad;
  drawPolygon(ctx, [[8, -20], [16, -21], [15, -6], [23, -1], [12, 0], [8, -6]]);
  ctx.fill();
  ctx.stroke();

  // Cyan metallic knee-cop & shin trim highlight
  ctx.fillStyle = '#475569';
  drawPolygon(ctx, [[9, -24], [17, -23], [16, -18], [9, -19]]);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(15, -20);
  ctx.lineTo(14.5, -7);
  ctx.stroke();

  // 5. Torso & Dark-Cobalt Steel Chest Armor
  const chestGrad = ctx.createLinearGradient(-10, -70 + breath, 12, -39);
  chestGrad.addColorStop(0, '#1e3a8a');
  chestGrad.addColorStop(0.45, '#172554');
  chestGrad.addColorStop(1, '#0b132b');
  ctx.fillStyle = chestGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [
    [-11, -66 + breath],
    [11, -67 + breath],
    [9, -48 + breath * 0.5],
    [7, -38],
    [-7, -38],
    [-9, -48 + breath * 0.5]
  ]);
  ctx.fill();
  ctx.stroke();

  // Layered chest plate bevel & cyan specular edge
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(10, -66 + breath);
  ctx.lineTo(8.5, -49 + breath * 0.5);
  ctx.stroke();

  // Vivid crimson diagonal slash-strap across chest
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  drawPolygon(ctx, [
    [-10, -64 + breath],
    [-5, -66 + breath],
    [9, -46 + breath * 0.5],
    [6, -42 + breath * 0.5]
  ]);
  ctx.fill();
  ctx.stroke();

  // Silver belt buckle & fluttering waist tasset flap
  ctx.fillStyle = '#334155';
  ctx.fillRect(-8, -42, 16, 4.5);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-1.5, -41.5, 5, 3.2);
  ctx.fillStyle = '#be123c';
  ctx.beginPath();
  ctx.moveTo(-7, -38);
  ctx.quadraticCurveTo(-15, -31 + w1 * 0.3, -17, -23 + w2 * 0.3);
  ctx.lineTo(-10, -24 + w2 * 0.3);
  ctx.quadraticCurveTo(-8, -32, -2, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson scarf neck collar wrap
  ctx.fillStyle = '#e11d48';
  roundRectPath(ctx, -7, -72 + breath, 16, 6.5, 3);
  ctx.fill();
  ctx.stroke();

  // 6. Head & Streamlined Assassin Half-Visor Combat Helmet
  ctx.save();
  ctx.translate(3, -81 + breath);
  ctx.rotate(-hurtAmt * 0.16);

  // Helmet dome (sleek pearl-steel gradient)
  const helmGrad = ctx.createLinearGradient(-8, -12, 10, 10);
  helmGrad.addColorStop(0, '#f8fafc');
  helmGrad.addColorStop(0.5, '#cbd5e1');
  helmGrad.addColorStop(1, '#475569');
  ctx.fillStyle = helmGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.quadraticCurveTo(-12, -10, 0, -12);
  ctx.quadraticCurveTo(11, -11, 11, -1);
  ctx.lineTo(8, 7);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Aerodynamic swept wing-crest on side of helmet
  ctx.fillStyle = '#1e3a8a';
  drawPolygon(ctx, [[-3, -9], [-16, -14], [-10, -5], [-2, -3]]);
  ctx.fill();
  ctx.stroke();

  // Crimson headband band across brow
  ctx.fillStyle = '#e11d48';
  drawPolygon(ctx, [[-10, -6], [10, -5], [9, -2], [-10, -3]]);
  ctx.fill();

  // Dark sculpted lower half-mask + glowing luminous cyan visor
  ctx.fillStyle = '#0f172a';
  drawPolygon(ctx, [[0, -3], [11, -2], [9, 6], [0, 7]]);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = maxMode ? '#fef08a' : '#22d3ee';
  ctx.shadowColor = maxMode ? '#fbbf24' : '#22d3ee';
  ctx.shadowBlur = 9;
  drawPolygon(ctx, [[2, -2], [10.5, -1.5], [9, 1.8], [3, 1.5]]);
  ctx.fill();
  // Anime eye light-trail streak
  ctx.strokeStyle = maxMode ? 'rgba(254, 240, 138, 0.8)' : 'rgba(103, 232, 249, 0.8)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(-10, -2 + w1 * 0.15);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 7. Front Shoulder Pauldron + Two-Segment Articulated Weapon Arm
  const shX = 4;
  const shY = -63 + breath;
  const elbX = 11 + strike * 3;
  const elbY = -51 + breath;
  const handX = 20 + strike * 7;
  const handY = -47 + breath - strike * 4;

  // Draw equipped weapon BEHIND fingers / IN hand grip
  if (hasWeapon) {
    drawWeaponDetailed(ctx, {
      x: handX + 1,
      y: handY,
      weaponType,
      weaponElement,
      weaponStar,
      elapsed,
      lunge: strike,
      casting: castAmt,
      scale: 0.96
    });
  }

  // Bicep & forearm with glowing ice-blue energy bracer
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.lineTo(elbX, elbY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.lineTo(elbX, elbY);
  ctx.stroke();

  // Ice-blue energy bracer forearm
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(elbX, elbY);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(elbX + 2, elbY + 1);
  ctx.lineTo(handX - 1, handY + 1);
  ctx.stroke();

  // Clenched armored glove
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(handX, handY, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sleek angular shoulder pauldron with crimson stripe
  const paulGrad = ctx.createLinearGradient(shX - 7, shY - 8, shX + 9, shY + 6);
  paulGrad.addColorStop(0, '#64748b');
  paulGrad.addColorStop(0.5, '#1e293b');
  paulGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = paulGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  drawPolygon(ctx, [
    [shX - 8, shY - 4],
    [shX + 4, shY - 8],
    [shX + 10, shY + 1],
    [shX + 1, shY + 6],
    [shX - 6, shY + 2]
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(shX - 5, shY - 1);
  ctx.lineTo(shX + 6, shY - 3);
  ctx.stroke();

  // Casting sigil at off-hand when typing letters
  if (castAmt > 0.02) {
    drawCastingSigil(ctx, offHandX + 10, offHandY - 4, castAmt, weaponElement, elapsed);
  }

  ctx.restore();
}

function drawArcaneMage(ctx, params) {
  const {
    elapsed, strike, hurtAmt, castAmt, weaponType, weaponElement,
    weaponStar, hasWeapon, maxMode, isAfterimage, tintColor
  } = params;

  const hoverY = -7 + Math.sin(elapsed * 2.8) * 3.2;
  const lean = 0.03 + strike * 0.16 - hurtAmt * 0.2;

  // Fast afterimage silhouette
  if (isAfterimage) {
    ctx.save();
    ctx.translate(0, hoverY);
    ctx.rotate(lean);
    ctx.fillStyle = tintColor || '#c084fc';
    // Robe silhouette + iconic pointed witch/archmage hat
    drawPolygon(ctx, [[-11, -66], [11, -66], [18, -4], [-24, -4]]);
    ctx.fill();
    drawPolygon(ctx, [[-23, -84], [24, -83], [8, -89], [-7, -108], [-11, -88]]);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -79, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 0. Ground shadow + delicate floating levitation star ring
  drawGroundShadow(ctx, 24, 5.5, 0.44, 0);
  ctx.save();
  ctx.strokeStyle = maxMode ? '#fbbf24' : '#c084fc';
  ctx.globalAlpha = 0.42 + 0.18 * Math.sin(elapsed * 4.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, -1, 19, 4.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(strike * 4 - hurtAmt * 5, hoverY);
  ctx.rotate(lean);

  const ink = '#0b081a';
  const robeWave = Math.sin(elapsed * 4.2) * 3.2;
  const robeWave2 = Math.cos(elapsed * 3.6 + 1.2) * 2.8;

  // 1. Dual Counter-Rotating Gilded Amethyst Astrolabe (behind back!)
  ctx.save();
  ctx.translate(-3, -58);

  // Soft arcane backdrop aura
  drawContactRimGlow(ctx, 0, 0, 38, maxMode ? '#fbbf24' : '#a855f7', 0.22 + castAmt * 0.22);

  // Outer gilded star-compass ring
  ctx.save();
  ctx.rotate(elapsed * (0.55 + castAmt * 1.4));
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, Math.PI * 2);
  ctx.stroke();

  // 12 degree ticks & 4 cardinal diamond stars
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const isCard = i % 3 === 0;
    const r0 = isCard ? 26 : 28.5;
    const r1 = isCard ? 35 : 31.5;
    ctx.strokeStyle = isCard ? '#fde047' : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = isCard ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
    if (isCard) {
      ctx.fillStyle = '#fef08a';
      drawStar4(ctx, Math.cos(a) * 31, Math.sin(a) * 31, 3.6, 1.2, a);
      ctx.fill();
    }
  }
  ctx.restore();

  // Inner counter-rotating amethyst constellation ring
  ctx.save();
  ctx.rotate(-elapsed * (0.9 + castAmt * 2.0));
  ctx.strokeStyle = 'rgba(216, 180, 254, 0.62)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 21.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inscribed hexagram lines
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.36)';
  ctx.lineWidth = 0.9;
  for (let t = 0; t < 2; t++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = t * Math.PI + (i * Math.PI * 2) / 3;
      const px = Math.cos(a) * 20.5;
      const py = Math.sin(a) * 20.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // 2. Flowing Inner Nebula Cloak Mantle
  const cloakGrad = ctx.createLinearGradient(-12, -68, -28, -2);
  cloakGrad.addColorStop(0, '#1e1b4b');
  cloakGrad.addColorStop(0.6, '#312e81');
  cloakGrad.addColorStop(1, '#4c1d95');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, -66);
  ctx.quadraticCurveTo(-24 - robeWave * 0.4, -36, -32 - robeWave, -6);
  ctx.quadraticCurveTo(-18, -1, -6, -8);
  ctx.lineTo(14, -8);
  ctx.quadraticCurveTo(21 + robeWave2 * 0.4, -34, 10, -65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny shimmering stars inside cloak hem
  ctx.fillStyle = '#fde68a';
  const cloakStars = [[-22, -16], [-16, -26], [-25, -10], [-11, -13]];
  for (let i = 0; i < cloakStars.length; i++) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(elapsed * 4 + i * 1.7);
    ctx.beginPath();
    ctx.arc(cloakStars[i][0] - robeWave * 0.4, cloakStars[i][1], 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Slender hovering boots peeking beneath robe hem
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1;
  drawPolygon(ctx, [[-8, -10], [-3, -10], [-2, -2], [-9, -3]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[3, -10], [8, -10], [11, -2], [3, -3]]);
  ctx.fill();
  ctx.stroke();

  // 3. Layered Violet & Starlight-Blue Pleated Archmage Robe
  const robeGrad = ctx.createLinearGradient(-10, -66, 14, -6);
  robeGrad.addColorStop(0, '#581c87');
  robeGrad.addColorStop(0.45, '#4c1d95');
  robeGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-9, -65);
  ctx.lineTo(10, -65);
  ctx.quadraticCurveTo(13, -44, 17 + robeWave2 * 0.4, -9);
  ctx.quadraticCurveTo(7, -4, 0, -9);
  ctx.quadraticCurveTo(-9, -4, -18 - robeWave * 0.5, -8);
  ctx.quadraticCurveTo(-11, -40, -9, -65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold filigree hem trim & vertical pleats
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-17 - robeWave * 0.5, -10);
  ctx.quadraticCurveTo(-8, -6, 0, -11);
  ctx.quadraticCurveTo(8, -6, 16 + robeWave2 * 0.4, -11);
  ctx.stroke();

  // Center royal gilded rune stole
  const stoleGrad = ctx.createLinearGradient(0, -63, 0, -10);
  stoleGrad.addColorStop(0, '#fef08a');
  stoleGrad.addColorStop(0.5, '#f59e0b');
  stoleGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = stoleGrad;
  drawPolygon(ctx, [[-3, -63], [5, -63], [7, -14], [1, -9], [-5, -14]]);
  ctx.fill();
  ctx.fillStyle = '#3b0764';
  drawPolygon(ctx, [[-1.5, -56], [3.5, -56], [4.5, -18], [1, -14], [-2.5, -18]]);
  ctx.fill();

  // High ornate gilded mantle collar & star-core chest gem
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.1;
  drawPolygon(ctx, [[-12, -67], [-6, -73], [1, -67], [8, -73], [13, -66], [9, -61], [-9, -61]]);
  ctx.fill();
  ctx.stroke();

  // Faceted Amethyst Star-Core Chest Brooch
  ctx.save();
  ctx.fillStyle = maxMode ? '#fde047' : '#e879f9';
  ctx.shadowColor = maxMode ? '#fbbf24' : '#c084fc';
  ctx.shadowBlur = 8;
  drawPolygon(ctx, [[1, -64], [5, -58], [1, -52], [-3, -58]]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0.5, -59, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Far (Left) Arm Extended Holding Levitating Arcane Orb!
  const orbX = 29 + castAmt * 5 + strike * 4;
  const orbY = -60 - castAmt * 8 + Math.sin(elapsed * 4.5) * 2.2;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -60);
  ctx.quadraticCurveTo(18, -54, orbX - 4, orbY + 11);
  ctx.stroke();
  ctx.strokeStyle = '#4c1d95';
  ctx.lineWidth = 4.6;
  ctx.stroke();
  // Gold sleeve cuff
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(orbX - 4, orbY + 11, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting Arcane Plasma Orb (flares dramatically on casting!)
  ctx.save();
  ctx.translate(orbX, orbY);
  const orbR = 6.2 + castAmt * 2.8 + (maxMode ? 1.5 : 0);
  drawContactRimGlow(ctx, 0, 0, orbR * 2.8, castAmt > 0.1 ? resolvePalette(weaponElement).primary : '#e879f9', 0.45 + castAmt * 0.4);

  // Dual tilted orbital rings around orb
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbR * 1.65, orbR * 0.52, elapsed * 2.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e879f9';
  ctx.beginPath();
  ctx.ellipse(0, 0, orbR * 1.45, orbR * 0.48, -elapsed * 2.8 + 1.1, 0, Math.PI * 2);
  ctx.stroke();

  const orbGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, orbR);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.45, castAmt > 0.15 ? resolvePalette(weaponElement).secondary : '#f0abfc');
  orbGrad.addColorStop(1, castAmt > 0.15 ? resolvePalette(weaponElement).primary : '#7e22ce');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(0, 0, orbR, 0, Math.PI * 2);
  ctx.fill();

  // Casting rune stream shooting forward from orb
  if (castAmt > 0.08) {
    ctx.strokeStyle = resolvePalette(weaponElement).secondary;
    ctx.lineWidth = 2.2 * castAmt;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(orbR, 0);
    ctx.quadraticCurveTo(orbR + 12, -6 * Math.sin(elapsed * 18), orbR + 22 * castAmt, -3);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Head, Flowing Silver-Lavender Hair & Iconic Pointed Astral Archmage Hat
  ctx.save();
  ctx.translate(2, -77);
  ctx.rotate(-hurtAmt * 0.16);

  // Back hair locks
  ctx.fillStyle = '#ddd6fe';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.quadraticCurveTo(-13, 6, -15 - robeWave * 0.3, 14);
  ctx.lineTo(-8 - robeWave * 0.2, 11);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Face in mystical hood shadow
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(1, 0, 8.8, 0, Math.PI * 2);
  ctx.fill();

  // Glowing violet-magenta eyes
  ctx.save();
  ctx.fillStyle = maxMode ? '#fef08a' : '#f0abfc';
  ctx.shadowColor = maxMode ? '#fbbf24' : '#e879f9';
  ctx.shadowBlur = 8;
  drawPolygon(ctx, [[1.5, -1.5], [5.5, -1], [4.5, 1.4], [1.8, 1]]);
  ctx.fill();
  drawPolygon(ctx, [[6.8, -1], [9.2, -0.8], [8.5, 1.2], [6.6, 1]]);
  ctx.fill();
  ctx.restore();

  // Front silver-lavender bangs
  ctx.fillStyle = '#e9d5ff';
  drawPolygon(ctx, [[-7, -5], [6, -6], [2, -1], [-3, -3], [-6, 3]]);
  ctx.fill();

  // Grand Pointed Star-Patterned Archmage Hat!
  const hatGrad = ctx.createLinearGradient(-16, -32, 16, -6);
  hatGrad.addColorStop(0, '#6b21a8');
  hatGrad.addColorStop(0.55, '#3b0764');
  hatGrad.addColorStop(1, '#1e1b4b');

  // Sweeping wide brim
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.quadraticCurveTo(0, -13, 24, -4);
  ctx.quadraticCurveTo(4, -1, -24, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall crooked star-mage spire
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.quadraticCurveTo(-11, -22, -6, -31);
  ctx.quadraticCurveTo(4, -22, 11, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold hatband & star glyph on cone
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10.5, -8.5);
  ctx.quadraticCurveTo(0, -11, 10.5, -8.5);
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  drawStar4(ctx, -1, -17, 3.6, 1.2, 0.2);
  ctx.fill();

  // Floating tilted golden star-ring halo orbiting the hat spire!
  ctx.save();
  ctx.translate(-5, -24 + Math.sin(elapsed * 3.2) * 1.4);
  ctx.rotate(-0.22);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 3.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  const haloAng = elapsed * 2.8;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(Math.cos(haloAng) * 12, Math.sin(haloAng) * 3.6, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 6. Near (Right) Wide Bell-Sleeve Arm & Main Weapon Grip
  const handX = 16 + strike * 8;
  const handY = -43 - strike * 5;

  if (hasWeapon) {
    drawWeaponDetailed(ctx, {
      x: handX + 2,
      y: handY,
      weaponType,
      weaponElement,
      weaponStar,
      elapsed,
      lunge: strike,
      casting: castAmt,
      scale: 0.96
    });
  }

  // Flowing bell sleeve
  ctx.fillStyle = '#581c87';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -61);
  ctx.quadraticCurveTo(4, -56, handX, handY - 2);
  ctx.lineTo(handX - 2, handY + 6);
  ctx.quadraticCurveTo(0, -44, -8, -53);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hand gripping weapon
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(handX, handY, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAegisKnight(ctx, params) {
  const {
    elapsed, strike, hurtAmt, castAmt, weaponType, weaponElement,
    weaponStar, hasWeapon, heroShield, maxMode, isAfterimage, tintColor
  } = params;

  const breath = Math.sin(elapsed * 2.9) * 1.1;
  const lean = 0.04 + strike * 0.18 - hurtAmt * 0.18;
  const wingsActive = heroShield > 0 || strike > 0.08 || maxMode || castAmt > 0.15;

  // Fast afterimage silhouette
  if (isAfterimage) {
    ctx.save();
    ctx.rotate(lean);
    ctx.fillStyle = tintColor || '#fbbf24';
    // Cape + broad plate + plumed helm silhouette
    drawPolygon(ctx, [[-14, -66], [-34, -8], [-10, -10], [-14, 0], [-6, 0], [-3, -24], [5, -24], [9, 0], [18, 0], [15, -36], [18, -68], [-16, -68]]);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -82, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 0. Heavy armored contact shadow
  drawGroundShadow(ctx, 32, 7.2, 0.62, strike * 3);

  ctx.save();
  ctx.translate(strike * 4 - hurtAmt * 4, 0);
  ctx.rotate(lean);

  const ink = '#0b1121';
  const capeWave = Math.sin(elapsed * 3.6) * 3.2;

  // 1. Radiant Translucent Holy Light Wings (unfurled when shielded / lunging / MAX / casting!)
  const wingAlpha = wingsActive ? (0.58 + 0.18 * Math.sin(elapsed * 7)) : 0.16;
  const wingSpread = wingsActive ? (1.0 + strike * 0.18 + (maxMode ? 0.12 : 0)) : 0.58;
  const wingFlap = Math.sin(elapsed * (wingsActive ? 6.5 : 2.8)) * 0.08;

  ctx.save();
  ctx.translate(-8, -64 + breath);
  ctx.rotate(wingFlap);
  ctx.scale(wingSpread, wingSpread);
  ctx.globalAlpha = wingAlpha;

  const drawFeatherTier = (ang, len, wid, colTop, colBot) => {
    ctx.save();
    ctx.rotate(ang);
    const fg = ctx.createLinearGradient(0, 0, -len, 0);
    fg.addColorStop(0, colTop);
    fg.addColorStop(1, colBot);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-len * 0.55, -wid, -len, -wid * 0.25);
    ctx.quadraticCurveTo(-len * 0.62, wid * 0.65, 0, wid * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Upper, mid, lower seraph wing tiers
  drawFeatherTier(0.52, 42, 11, '#fef9c3', 'rgba(251, 191, 36, 0.15)');
  drawFeatherTier(0.18, 38, 9.5, '#fde68a', 'rgba(245, 158, 11, 0.12)');
  drawFeatherTier(-0.18, 31, 8, '#fcd34d', 'rgba(56, 189, 248, 0.10)');
  ctx.restore();

  // 2. Heavy Double-Layer Imperial Crimson-Gold War Cape
  const capeGrad = ctx.createLinearGradient(-12, -68, -36, -6);
  capeGrad.addColorStop(0, '#991b1b');
  capeGrad.addColorStop(0.55, '#dc2626');
  capeGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = capeGrad;
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-12, -66 + breath);
  ctx.quadraticCurveTo(-26, -38, -36 - capeWave, -7);
  ctx.lineTo(-10 - capeWave * 0.4, -5);
  ctx.lineTo(-2, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. Heavy Mithril Armored Legs & Sabaton Boots
  const steelGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, '#e2e8f0');
    g.addColorStop(0.78, '#94a3b8');
    g.addColorStop(1, '#475569');
    return g;
  };
  const goldGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.5, '#f59e0b');
    g.addColorStop(1, '#92400e');
    return g;
  };

  // Back leg
  ctx.fillStyle = steelGrad(-18, -40, -6, 0);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [[-11, -40], [-1, -40], [-6, -21], [-14, -21]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[-15, -21], [-6, -21], [-9, -5], [-19, 0], [-7, 0], [-5, -5]]);
  ctx.fill();
  ctx.stroke();
  // Winged gold knee guard (back)
  ctx.fillStyle = goldGrad(-15, -25, -5, -17);
  drawPolygon(ctx, [[-16, -24], [-6, -24], [-8, -18], [-14, -18]]);
  ctx.fill();
  ctx.stroke();

  // Royal crimson tabard hanging between legs
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.3;
  drawPolygon(ctx, [[-4, -40], [7, -40], [8, -14], [1.5, -10], [-5, -14]]);
  ctx.fill();
  ctx.stroke();

  // Front leg
  ctx.fillStyle = steelGrad(2, -40, 18, 0);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [[1, -40], [12, -40], [16, -21], [7, -21]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[7, -21], [16, -21], [16, -5], [24, 0], [8, 0], [7, -5]]);
  ctx.fill();
  ctx.stroke();
  // Winged gold knee guard (front)
  ctx.fillStyle = goldGrad(6, -25, 17, -17);
  drawPolygon(ctx, [[6, -24], [17, -25], [16, -18], [8, -18]]);
  ctx.fill();
  ctx.stroke();

  // 4. Polyhedral Mithril Cuirass, Golden Cross Filigree & Sapphire Core
  ctx.fillStyle = steelGrad(-15, -70 + breath, 17, -38);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, [
    [-15, -68 + breath],
    [0, -72 + breath],
    [16, -68 + breath],
    [13, -46 + breath * 0.4],
    [10, -38],
    [-10, -38],
    [-13, -46 + breath * 0.4]
  ]);
  ctx.fill();
  ctx.stroke();

  // Golden border ribs & holy cross emblem
  ctx.fillStyle = goldGrad(-12, -68, 12, -42);
  ctx.fillRect(-1.5, -67 + breath, 5, 25);
  ctx.fillRect(-11, -59 + breath, 24, 4.2);

  // Armored belt & gold tasset plates
  ctx.fillStyle = goldGrad(-12, -42, 12, -37);
  roundRectPath(ctx, -12, -42, 24, 5, 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Azure Sapphire Sternum Reactor Core
  ctx.save();
  ctx.fillStyle = maxMode ? '#fef08a' : '#38bdf8';
  ctx.shadowColor = maxMode ? '#fbbf24' : '#38bdf8';
  ctx.shadowBlur = 9;
  drawPolygon(ctx, [[1, -63 + breath], [6, -57 + breath], [1, -51 + breath], [-4, -57 + breath]]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0.5, -58 + breath, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Back Monumental Pauldron
  ctx.fillStyle = goldGrad(-22, -74, -8, -58);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  drawPolygon(ctx, [[-11, -71 + breath], [-22, -69 + breath], [-20, -57 + breath], [-11, -59 + breath]]);
  ctx.fill();
  ctx.stroke();

  // 5. Off-Hand Radiant Translucent Holy Energy Tower Shield (held proudly forward!)
  if (!(hasWeapon && weaponType === 'shield')) {
    ctx.save();
    const shOffX = 25 + hurtAmt * 4 + castAmt * 4;
    const shOffY = -49 + breath - castAmt * 4;
    ctx.translate(shOffX, shOffY);
    ctx.rotate(0.06 - hurtAmt * 0.12);

    const shieldGrad = ctx.createLinearGradient(-10, -24, 12, 22);
    shieldGrad.addColorStop(0, 'rgba(254, 249, 195, 0.72)');
    shieldGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.42)');
    shieldGrad.addColorStop(1, 'rgba(245, 158, 11, 0.48)');
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    drawPolygon(ctx, [
      [0, -25],
      [12, -18],
      [11, 8],
      [0, 22],
      [-9, 8],
      [-10, -18]
    ]);
    ctx.fill();
    ctx.stroke();

    // Embossed holy cross relief on energy tower shield
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(1, -17);
    ctx.lineTo(1, 14);
    ctx.moveTo(-6, -6);
    ctx.lineTo(8, -6);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Heavy Full-Visor Paladin Helm with Tall Sweeping Gold-Crimson Plume
  ctx.save();
  ctx.translate(2, -82 + breath);
  ctx.rotate(-hurtAmt * 0.14);

  // Sweeping high royal crimson-and-gold feathered plume
  const plumeGrad = ctx.createLinearGradient(0, -24, -26, 2);
  plumeGrad.addColorStop(0, '#fbbf24');
  plumeGrad.addColorStop(0.35, '#ef4444');
  plumeGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = plumeGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.bezierCurveTo(-4, -26, -21, -24, -27 - capeWave * 0.5, -5);
  ctx.quadraticCurveTo(-18, -11, -12, -6);
  ctx.quadraticCurveTo(-11, -14, -2, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden plume crest holder
  ctx.fillStyle = '#fbbf24';
  drawPolygon(ctx, [[-4, -11], [4, -14], [7, -9], [-2, -8]]);
  ctx.fill();

  // Faceted angular mithril great-helm
  ctx.fillStyle = steelGrad(-10, -12, 12, 10);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [
    [-10, 5],
    [-11, -7],
    [-2, -12],
    [9, -9],
    [12, 1],
    [7, 9],
    [-6, 9]
  ]);
  ctx.fill();
  ctx.stroke();

  // Gold crown brow ridge & glowing golden visor eye slit
  ctx.fillStyle = '#f59e0b';
  drawPolygon(ctx, [[-10, -5], [11, -4], [10, -1.5], [-10, -2.5]]);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  drawPolygon(ctx, [[1, -2], [11.5, -1.5], [10.5, 2.8], [1, 2.5]]);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 9;
  ctx.fillRect(3.5, -0.8, 6.5, 2.4);
  ctx.restore();
  ctx.restore();

  // 7. Front Monumental Lion-Wing Pauldron + Heavy Gauntlet & Main Weapon
  const shX = -2;
  const shY = -63 + breath;
  const elbX = 6 + strike * 4;
  const elbY = -49 + breath;
  const handX = 16 + strike * 9;
  const handY = -46 + breath - strike * 5;

  if (hasWeapon) {
    drawWeaponDetailed(ctx, {
      x: handX + 1,
      y: handY,
      weaponType,
      weaponElement,
      weaponStar,
      elapsed,
      lunge: strike,
      casting: castAmt,
      scale: 1.02
    });
  }

  // Heavy articulated gauntlet arm
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.lineTo(elbX, elbY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6.2;
  ctx.stroke();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(elbX, elbY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Gauntlet fist
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Monumental multi-layered Lion/Wing Mithril-Gold Pauldron
  ctx.fillStyle = steelGrad(shX - 10, shY - 12, shX + 12, shY + 8);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [
    [shX - 10, shY - 6],
    [shX + 2, shY - 12],
    [shX + 12, shY - 3],
    [shX + 8, shY + 7],
    [shX - 8, shY + 5]
  ]);
  ctx.fill();
  ctx.stroke();

  // Golden lion-wing crest overlay on pauldron
  ctx.fillStyle = goldGrad(shX - 8, shY - 10, shX + 10, shY + 4);
  drawPolygon(ctx, [
    [shX - 8, shY - 6],
    [shX + 2, shY - 11],
    [shX + 10, shY - 3],
    [shX + 2, shY - 1],
    [shX - 6, shY - 1]
  ]);
  ctx.fill();
  ctx.stroke();

  if (castAmt > 0.02) {
    drawCastingSigil(ctx, 28, -56, castAmt, weaponElement, elapsed);
  }

  ctx.restore();
}

export function drawHeroCharacter(ctx, opts = {}) {
  if (!ctx) return;
  const {
    x = 0,
    y = 0,
    scale = 1,
    heroClass = 'blade_master',
    elapsed = 0,
    lunge = 0,
    hurt = 0,
    casting = 0,
    weaponType = 'blade',
    weaponElement = 'fire',
    weaponStar = 0,
    hasWeapon = false,
    heroShield = 0,
    maxMode = false,
    isAfterimage = false,
    tintColor = null
  } = opts;

  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const strike = clamp01(lunge);
  const hurtAmt = clamp01(hurt);
  const castAmt = clamp01(casting);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Subtle hurt blink modulation (avoids expensive ctx.filter)
  if (!isAfterimage && hurtAmt > 0.1) {
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(elapsed * 44);
  }

  // KOF MAX Mode blazing aura behind hero
  if (!isAfterimage && maxMode) {
    drawHeroMaxAura(ctx, elapsed, 2);
  }

  const params = {
    elapsed,
    strike,
    hurtAmt,
    castAmt,
    weaponType,
    weaponElement,
    weaponStar,
    hasWeapon,
    heroShield,
    maxMode,
    isAfterimage,
    tintColor
  };

  if (heroClass === 'arcane_mage') {
    drawArcaneMage(ctx, params);
  } else if (heroClass === 'aegis_knight') {
    drawAegisKnight(ctx, params);
  } else {
    drawBladeMaster(ctx, params);
  }

  // Crisp anime impact hit flash rim (lightweight, zero ctx.filter)
  if (!isAfterimage && hurtAmt > 0.25) {
    drawContactRimGlow(ctx, 0, -52, 42, '#fda4af', hurtAmt * 0.45);
  }

  // Active energy shield dome around hero
  if (!isAfterimage && heroShield > 0) {
    drawHeroShieldDome(ctx, elapsed, heroClass);
  }

  ctx.restore();
}

// ============================================================================
// 4. FOUR EPIC BOSS ARCHETYPES (FACING LEFT TOWARD HERO)
// ============================================================================

function drawBossGolem(ctx, params) {
  const { theme, elapsed, strike, hurtAmt, charge, vulnerable } = params;
  const hover = -13 + Math.sin(elapsed * 2.2) * 4.5;
  const ink = '#060a14';

  drawGroundShadow(ctx, 40, 9, 0.52, -strike * 6);

  ctx.save();
  ctx.translate(-strike * 10 + hurtAmt * 8, hover);
  ctx.rotate(-strike * 0.14 + hurtAmt * 0.16);

  // 1. Swirling spectral mist tail beneath floating stone pelvis
  const mistWave = Math.sin(elapsed * 4.4) * 5;
  const mistGrad = ctx.createLinearGradient(0, -36, 0, 12);
  mistGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  mistGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.45)');
  mistGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = mistGrad;
  ctx.beginPath();
  ctx.moveTo(-20, -34);
  ctx.quadraticCurveTo(-18 + mistWave, -8, -4 + mistWave * 0.6, 11);
  ctx.quadraticCurveTo(10 - mistWave * 0.4, -5, 22, -34);
  ctx.closePath();
  ctx.fill();

  // 2. Back Floating Monolith Pauldron (right side)
  const rBob = Math.sin(elapsed * 2.8 + 1.2) * 3.5;
  const stoneGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#64748b');
    g.addColorStop(0.45, theme.body);
    g.addColorStop(1, '#0f172a');
    return g;
  };
  ctx.fillStyle = stoneGrad(20, -96 + rBob, 48, -64 + rBob);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  drawPolygon(ctx, [
    [22, -88 + rBob],
    [36, -98 + rBob],
    [48, -82 + rBob],
    [43, -63 + rBob],
    [25, -67 + rBob]
  ]);
  ctx.fill();
  ctx.stroke();
  // Etched cyan rune on right pauldron
  ctx.strokeStyle = vulnerable ? '#fb7185' : theme.core;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(35, -90 + rBob);
  ctx.lineTo(35, -72 + rBob);
  ctx.moveTo(30, -81 + rBob);
  ctx.lineTo(41, -81 + rBob);
  ctx.stroke();

  // 3. Cracked Basalt Armored Torso with Split Glowing Rib-Chasm
  // Glowing internal chest chasm backdrop
  const coreCol = vulnerable ? '#f43f5e' : theme.core;
  drawContactRimGlow(ctx, -2, -62, 34 + charge * 12, coreCol, 0.52 + charge * 0.3);

  // Left chest armor plate
  ctx.fillStyle = stoneGrad(-30, -94, -4, -34);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  drawPolygon(ctx, [
    [-26, -88],
    [-7, -94],
    [-6, -74],
    [-12, -61],
    [-6, -47],
    [-10, -34],
    [-23, -44],
    [-29, -66]
  ]);
  ctx.fill();
  ctx.stroke();

  // Right chest armor plate
  ctx.fillStyle = stoneGrad(4, -94, 28, -34);
  drawPolygon(ctx, [
    [6, -94],
    [26, -86],
    [28, -64],
    [21, -43],
    [8, -34],
    [6, -48],
    [11, -61],
    [6, -74]
  ]);
  ctx.fill();
  ctx.stroke();

  // Specular stone bevel lines
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-24, -86);
  ctx.lineTo(-9, -91);
  ctx.moveTo(8, -91);
  ctx.lineTo(24, -84);
  ctx.stroke();

  // Rotating Runic Diamond Core floating inside cracked chest!
  ctx.save();
  ctx.translate(-1, -61);
  ctx.strokeStyle = vulnerable ? '#fef08a' : '#bae6fd';
  ctx.lineWidth = 1.4;
  ctx.rotate(elapsed * (1.8 + charge * 4.5));
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.rotate(-elapsed * (3.6 + charge * 6));
  ctx.fillStyle = vulnerable ? '#fde047' : coreCol;
  ctx.shadowColor = coreCol;
  ctx.shadowBlur = 12;
  drawPolygon(ctx, [[0, -11], [8, 0], [0, 11], [-8, 0]]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Front Floating Monolith Pauldron (left side, closer to Hero)
  const lBob = Math.sin(elapsed * 2.8) * 3.5;
  ctx.fillStyle = stoneGrad(-50, -98 + lBob, -20, -64 + lBob);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  drawPolygon(ctx, [
    [-48, -82 + lBob],
    [-36, -100 + lBob],
    [-21, -90 + lBob],
    [-24, -67 + lBob],
    [-42, -62 + lBob]
  ]);
  ctx.fill();
  ctx.stroke();
  // Runic carving on front pauldron
  ctx.strokeStyle = coreCol;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-36, -92 + lBob);
  ctx.lineTo(-32, -79 + lBob);
  ctx.lineTo(-39, -71 + lBob);
  ctx.stroke();

  // 5. Horned Carved Stone Mask Head with Glowing Triple Eyes
  ctx.save();
  ctx.translate(-2, -106 + Math.sin(elapsed * 3) * 1.4);

  // Sweeping jagged stone horns with bright rim highlight
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, [[-12, -7], [-28, -26], [-19, -19], [-6, -13]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[10, -7], [27, -25], [18, -18], [5, -13]]);
  ctx.fill();
  ctx.stroke();

  // Sculpted angular stone mask with crisp top-left metallic highlight
  const maskGrad = ctx.createLinearGradient(-16, -16, 15, 14);
  maskGrad.addColorStop(0, '#94a3b8');
  maskGrad.addColorStop(0.45, '#475569');
  maskGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = maskGrad;
  drawPolygon(ctx, [
    [-15, -10],
    [0, -17],
    [15, -10],
    [16, 3],
    [8, 13],
    [-2, 16],
    [-12, 12],
    [-17, 2]
  ]);
  ctx.fill();
  ctx.stroke();

  // Carved cheek ridge highlight
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-13, -9);
  ctx.lineTo(0, -15);
  ctx.lineTo(13, -9);
  ctx.stroke();

  // Three glowing runic eyes (2 fierce + 1 vertical brow eye)
  ctx.save();
  ctx.fillStyle = vulnerable ? '#fef08a' : '#bae6fd';
  ctx.shadowColor = coreCol;
  ctx.shadowBlur = 11;
  drawPolygon(ctx, [[-12, -2], [-4, -4.5], [-5, 1.5], [-11, 1.5]]);
  ctx.fill();
  drawPolygon(ctx, [[1.5, -4.5], [10, -2], [9, 1.5], [2.5, 1.5]]);
  ctx.fill();
  // Third brow eye
  drawPolygon(ctx, [[-1, -13], [2, -7.5], [-1, -4.5], [-4, -7.5]]);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 6. Pair of Independent Levitating Giant Runic Iron Fists / Claws!
  const drawFloatingFist = (fx, fy, rot, isFront) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);

    // Energy tether beam back toward core
    ctx.strokeStyle = coreCol;
    ctx.globalAlpha = 0.28 + charge * 0.4;
    ctx.lineWidth = 1.6 + charge * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-fx * 0.65, (-61 - fy) * 0.65);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Armored fist block + articulated stone claw-knuckles
    ctx.fillStyle = stoneGrad(-14, -14, 14, 14);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    drawPolygon(ctx, [
      [-14, -11],
      [4, -15],
      [15, -6],
      [13, 10],
      [-5, 14],
      [-16, 4]
    ]);
    ctx.fill();
    ctx.stroke();

    // Glowing knuckle rune & claw spikes pointing left
    ctx.fillStyle = theme.horns;
    drawPolygon(ctx, [[-14, -8], [-22, -10], [-15, -2]]);
    ctx.fill();
    ctx.stroke();
    drawPolygon(ctx, [[-16, 1], [-23, 3], [-14, 8]]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = vulnerable ? '#fef08a' : coreCol;
    ctx.beginPath();
    ctx.arc(0, 0, isFront ? 4.2 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const frontFistX = -43 - strike * 16 + charge * 4;
  const frontFistY = -44 - charge * 22 + Math.sin(elapsed * 3.4) * 4.5;
  const backFistX = 36 - charge * 26;
  const backFistY = -48 - charge * 20 + Math.cos(elapsed * 3.2) * 4;

  drawFloatingFist(backFistX, backFistY, -0.25 - charge * 0.4, false);
  drawFloatingFist(frontFistX, frontFistY, 0.15 + charge * 0.35 - strike * 0.4, true);

  // Crackling dark-energy lightning arcs between fists during charge!
  if (charge > 0.15) {
    ctx.save();
    ctx.strokeStyle = vulnerable ? '#fef08a' : '#7dd3fc';
    ctx.lineWidth = 1.6 + charge * 1.4;
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(elapsed * 26);
    ctx.beginPath();
    ctx.moveTo(frontFistX + 8, frontFistY);
    const midX = (frontFistX + backFistX) * 0.5;
    const midY = (frontFistY + backFistY) * 0.5 - 8;
    ctx.lineTo(midX - 8, midY + Math.sin(elapsed * 30) * 7);
    ctx.lineTo(midX + 6, midY - Math.cos(elapsed * 27) * 7);
    ctx.lineTo(backFistX - 8, backFistY);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBossDarkKnight(ctx, params) {
  const { theme, elapsed, strike, hurtAmt, charge, vulnerable } = params;
  const breath = Math.sin(elapsed * 2.8) * 1.5;
  const ink = '#090608';
  const capeWave = Math.sin(elapsed * 4.5) * 5;

  drawGroundShadow(ctx, 38, 8.5, 0.65, -strike * 8);

  ctx.save();
  ctx.translate(-strike * 12 + hurtAmt * 9, 0);
  ctx.rotate(-strike * 0.16 + hurtAmt * 0.15);

  const armorGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#57534e');
    g.addColorStop(0.35, '#292524');
    g.addColorStop(0.75, theme.body);
    g.addColorStop(1, '#110a08');
    return g;
  };
  const fireCol = vulnerable ? '#f43f5e' : theme.core;

  // 1. Tattered Dark-Crimson War Cloak (billowing right)
  const cloakGrad = ctx.createLinearGradient(0, -90, 48, -6);
  cloakGrad.addColorStop(0, '#450a0a');
  cloakGrad.addColorStop(0.55, '#7f1d1d');
  cloakGrad.addColorStop(1, '#290707');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, -88 + breath);
  ctx.quadraticCurveTo(36, -54, 48 + capeWave, -10);
  ctx.lineTo(36 + capeWave * 0.7, -15);
  ctx.lineTo(31 + capeWave * 0.5, -5);
  ctx.lineTo(18 + capeWave * 0.3, -13);
  ctx.lineTo(6, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Heavy Spiked Armored Legs
  ctx.fillStyle = armorGrad(-20, -48, 22, 0);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.7;
  // Back-right leg
  drawPolygon(ctx, [[4, -48], [16, -46], [22, -22], [11, -22]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[11, -22], [22, -22], [23, -5], [27, 0], [11, 0], [10, -6]]);
  ctx.fill();
  ctx.stroke();

  // Front-left leading leg
  drawPolygon(ctx, [[-15, -46], [-2, -48], [-8, -22], [-20, -22]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[-20, -22], [-8, -22], [-11, -5], [-26, 0], [-10, 0], [-7, -6]]);
  ctx.fill();
  ctx.stroke();

  // Spiked bronze knee-guards
  ctx.fillStyle = theme.trim;
  drawPolygon(ctx, [[-21, -25], [-9, -25], [-15, -17], [-24, -21]]);
  ctx.fill();
  ctx.stroke();
  drawPolygon(ctx, [[10, -25], [22, -25], [24, -20], [15, -17]]);
  ctx.fill();
  ctx.stroke();

  // 3. Dark Steel Chainmail & Molten-Cracked Chest Plate
  ctx.fillStyle = armorGrad(-20, -92 + breath, 20, -44);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  drawPolygon(ctx, [
    [-20, -86 + breath],
    [0, -92 + breath],
    [20, -86 + breath],
    [16, -54 + breath * 0.4],
    [14, -44],
    [-14, -44],
    [-16, -54 + breath * 0.4]
  ]);
  ctx.fill();
  ctx.stroke();

  // Jagged armored faulds/tassets & spiked iron belt
  ctx.fillStyle = '#1c1917';
  drawPolygon(ctx, [[-17, -46], [17, -46], [20, -32], [8, -36], [0, -28], [-8, -36], [-20, -32]]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = theme.horns;
  drawPolygon(ctx, [[0, -48], [5, -43], [0, -38], [-5, -43]]);
  ctx.fill();

  // Glowing molten magma cracks across chest armor!
  ctx.save();
  ctx.strokeStyle = fireCol;
  ctx.shadowColor = fireCol;
  ctx.shadowBlur = 9 + charge * 6;
  ctx.lineWidth = 2 + charge * 1.1;
  ctx.beginPath();
  ctx.moveTo(-12, -80 + breath);
  ctx.lineTo(-4, -71 + breath);
  ctx.lineTo(-9, -61 + breath);
  ctx.lineTo(-1, -53 + breath);
  ctx.moveTo(11, -79 + breath);
  ctx.lineTo(3, -69 + breath);
  ctx.lineTo(8, -58 + breath);
  ctx.stroke();
  ctx.restore();

  // 4. Colossal Serrated Flame-Patterned Spiked Pauldrons
  const drawSpikedPauldron = (px, py, flip) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(flip, 1);
    ctx.fillStyle = armorGrad(-12, -16, 16, 12);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    drawPolygon(ctx, [
      [-10, -8],
      [4, -15],
      [18, -7],
      [15, 9],
      [-4, 11],
      [-12, 3]
    ]);
    ctx.fill();
    ctx.stroke();
    // 3 vicious protruding spikes
    ctx.fillStyle = theme.horns;
    drawPolygon(ctx, [[-4, -11], [-10, -24], [2, -14]]);
    ctx.fill();
    ctx.stroke();
    drawPolygon(ctx, [[6, -13], [16, -24], [12, -9]]);
    ctx.fill();
    ctx.stroke();
    // Fiery trim vein
    ctx.strokeStyle = fireCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.lineTo(5, -5);
    ctx.lineTo(13, 2);
    ctx.stroke();
    ctx.restore();
  };
  drawSpikedPauldron(-21, -83 + breath, -1);
  drawSpikedPauldron(22, -82 + breath, 1);

  // 5. Tall Twin-Horned Dark-Gold Demon Helm with Blazing Crimson Eye Slit
  ctx.save();
  ctx.translate(-2, -100 + breath);

  // Tall curved dark-gold demon horns (reaching up to y ~ -130)
  ctx.fillStyle = theme.horns;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.quadraticCurveTo(-24, -18, -19, -31);
  ctx.quadraticCurveTo(-14, -20, -4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(9, -7);
  ctx.quadraticCurveTo(23, -18, 18, -31);
  ctx.quadraticCurveTo(13, -20, 4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gothic pointed helm shell
  ctx.fillStyle = armorGrad(-12, -14, 12, 12);
  drawPolygon(ctx, [
    [-12, 6],
    [-13, -7],
    [-2, -16],
    [11, -8],
    [12, 7],
    [3, 12],
    [-7, 11]
  ]);
  ctx.fill();
  ctx.stroke();

  // Dark gold crown brow & blazing crimson eyes
  ctx.fillStyle = theme.trim;
  drawPolygon(ctx, [[-12, -4], [-2, -8], [10, -4], [9, -1], [-2, -4], [-11, -1]]);
  ctx.fill();
  ctx.fillStyle = '#050507';
  drawPolygon(ctx, [[-11, -1], [4, -1], [3, 4], [-10, 4]]);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = vulnerable ? '#fef08a' : '#ff2e55';
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 11;
  drawPolygon(ctx, [[-9.5, 0.4], [-3.5, 0.8], [-4.5, 2.8], [-9, 2.4]]);
  ctx.fill();
  drawPolygon(ctx, [[-1.5, 0.8], [2.5, 0.6], [2, 2.5], [-1.5, 2.6]]);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 6. Massive Dark-Flame Greatsword (hoists menacingly forward-high on charge, keeping demon helm 100% clear!)
  // Idle: angled diagonally low-left ready to cleave; Charge -> 1: hoisted high-left ready for apocalyptic slam; Lunge -> slams down-left!
  const hoistT = Math.min(1, charge * 1.15);
  const handX = -22 - hoistT * 8 - strike * 14;
  const handY = -56 + breath - hoistT * 28 + strike * 14;
  const swordAngle = -0.82 + hoistT * 0.56 - strike * 1.15;

  // Front armored arm gripping sword
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -77 + breath);
  ctx.quadraticCurveTo(-24, -64 - hoistT * 10, handX + 2, handY);
  ctx.stroke();
  ctx.strokeStyle = '#3f3b37';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Colossal Dark-Flame Greatsword
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(swordAngle);

  // Handle & spiked pommel
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, -4);
  ctx.stroke();
  ctx.fillStyle = theme.horns;
  drawPolygon(ctx, [[0, 23], [5, 17], [0, 13], [-5, 17]]);
  ctx.fill();

  // Blazing dark-flame blade aura (grows fierce with charge!)
  const flameR = 14 + hoistT * 18;
  drawContactRimGlow(ctx, 0, -34, flameR * 1.6, fireCol, 0.35 + hoistT * 0.45);

  // Massive jagged obsidian greatsword blade
  const swGrad = ctx.createLinearGradient(-8, -68, 8, -6);
  swGrad.addColorStop(0, hoistT > 0.65 ? '#fef08a' : '#fb923c');
  swGrad.addColorStop(0.35, '#292524');
  swGrad.addColorStop(1, '#0c0a09');
  ctx.fillStyle = swGrad;
  ctx.strokeStyle = hoistT > 0.5 ? '#fde047' : fireCol;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, [
    [-7, -6],
    [-8.5, -52],
    [0, -69],
    [8.5, -50],
    [6, -34],
    [9, -28],
    [6.5, -6]
  ]);
  ctx.fill();
  ctx.stroke();

  // Molten lava fuller line down center of blade
  ctx.strokeStyle = hoistT > 0.6 ? '#ffffff' : '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, -56);
  ctx.stroke();

  // Spiked demon crossguard
  ctx.fillStyle = theme.trim;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  drawPolygon(ctx, [[-17, -11], [-6, -5], [6, -5], [17, -11], [11, -1], [0, 1], [-11, -1]]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front armored gauntlet
  ctx.fillStyle = '#44403c';
  ctx.strokeStyle = theme.horns;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(handX, handY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawBossDragon(ctx, params) {
  const { theme, elapsed, strike, hurtAmt, charge, vulnerable } = params;
  const hover = -10 + Math.sin(elapsed * 2.5) * 4;
  const ink = '#140309';
  const wingFlap = Math.sin(elapsed * (4.2 + charge * 4.5));
  const wingFlare = charge * 0.32;

  drawGroundShadow(ctx, 44, 9.5, 0.55, -strike * 8);

  ctx.save();
  ctx.translate(-strike * 12 + hurtAmt * 8, hover);
  ctx.rotate(-strike * 0.14 + hurtAmt * 0.14);

  const scaleGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#be123c');
    g.addColorStop(0.5, theme.body);
    g.addColorStop(1, '#1f020a');
    return g;
  };
  const fireCol = vulnerable ? '#fde047' : theme.core;

  // 1. Back Crimson Dragon Wing (upper-left behind neck — grand sweeping span)
  ctx.save();
  ctx.translate(-2, -76);
  ctx.rotate(-0.22 - wingFlap * 0.24 - wingFlare * 0.6);
  const backWingGrad = ctx.createLinearGradient(0, 0, -34, -56);
  backWingGrad.addColorStop(0, 'rgba(136, 19, 55, 0.94)');
  backWingGrad.addColorStop(1, 'rgba(244, 63, 94, 0.62)');
  ctx.fillStyle = backWingGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -54);
  ctx.lineTo(-42, -38);
  ctx.quadraticCurveTo(-29, -24, -33, -11);
  ctx.quadraticCurveTo(-18, -12, -16, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wing bone spars
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -54);
  ctx.lineTo(-42, -38);
  ctx.moveTo(-14, -54);
  ctx.lineTo(-33, -11);
  ctx.stroke();
  ctx.restore();

  // 2. Curving Spiked Dragon Tail (sweeping right and curling up!)
  const tailWhip = Math.sin(elapsed * 3.8) * 6;
  ctx.save();
  ctx.fillStyle = scaleGrad(10, -40, 52, -16);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(12, -44);
  ctx.bezierCurveTo(34, -34, 48, -14 + tailWhip * 0.5, 52, -40 + tailWhip);
  ctx.lineTo(44, -42 + tailWhip);
  ctx.bezierCurveTo(42, -24 + tailWhip * 0.5, 30, -34, 14, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail spade spear-tip & dorsal bone spines
  ctx.fillStyle = theme.horns;
  drawPolygon(ctx, [
    [48, -41 + tailWhip],
    [56, -54 + tailWhip],
    [54, -38 + tailWhip],
    [43, -44 + tailWhip]
  ]);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const sx = 22 + i * 7.5;
    const sy = -35 + i * 3 + tailWhip * (i * 0.14);
    drawPolygon(ctx, [[sx, sy], [sx + 3, sy - 7], [sx + 5, sy + 1]]);
    ctx.fill();
  }
  ctx.restore();

  // 3. Front Colossal Crimson-Flame Dragon Wing (articulated bones + ember-veined membrane!)
  ctx.save();
  ctx.translate(12, -74);
  ctx.rotate(0.08 + wingFlap * 0.28 + wingFlare);

  const memGrad = ctx.createLinearGradient(0, -10, 48, -46);
  memGrad.addColorStop(0, '#881337');
  memGrad.addColorStop(0.55, '#be123c');
  memGrad.addColorStop(1, charge > 0.35 ? '#fb923c' : '#e11d48');
  ctx.fillStyle = memGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(24, -50);
  ctx.lineTo(50, -32);
  ctx.quadraticCurveTo(38, -22, 46, -8);
  ctx.quadraticCurveTo(32, -8, 36, 12);
  ctx.quadraticCurveTo(22, 4, 18, 22);
  ctx.quadraticCurveTo(8, 8, 0, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated wing arm & 4 glowing bone finger-ribs
  ctx.strokeStyle = '#3b0712';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(24, -50);
  ctx.stroke();
  ctx.strokeStyle = theme.horns;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(24, -50);
  ctx.lineTo(50, -32);
  ctx.moveTo(24, -50);
  ctx.lineTo(46, -8);
  ctx.moveTo(24, -50);
  ctx.lineTo(36, 12);
  ctx.moveTo(24, -50);
  ctx.lineTo(18, 22);
  ctx.stroke();
  ctx.restore();

  // 4. Muscular Dragon Torso, Armored Belly Scutes & Incandescent Dragon Heart Core
  ctx.fillStyle = scaleGrad(-16, -80, 24, -26);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -72);
  ctx.bezierCurveTo(-22, -52, -14, -30, 8, -26);
  ctx.bezierCurveTo(24, -30, 26, -54, 16, -74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored chest scutes (ivory-rose ribs)
  ctx.fillStyle = '#fda4af';
  ctx.globalAlpha = 0.72;
  for (let i = 0; i < 4; i++) {
    const ry = -62 + i * 8;
    drawPolygon(ctx, [[-14, ry], [-4, ry + 3], [4, ry + 1], [-5, ry - 3]]);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Blazing Dragon Core in chest
  drawContactRimGlow(ctx, -6, -56, 22 + charge * 12, fireCol, 0.55 + charge * 0.35);
  ctx.fillStyle = vulnerable ? '#ffffff' : '#fef08a';
  drawPolygon(ctx, [[-6, -64], [-1, -56], [-6, -48], [-11, -56]]);
  ctx.fill();

  // Taloned Dragon Forelegs / Claws
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -48);
  ctx.lineTo(-22, -35);
  ctx.lineTo(-27, -25);
  ctx.stroke();
  ctx.strokeStyle = theme.body;
  ctx.lineWidth = 4.2;
  ctx.stroke();
  // Razor ivory talons
  ctx.fillStyle = '#fff1f2';
  drawPolygon(ctx, [[-27, -25], [-34, -21], [-26, -21]]);
  ctx.fill();
  drawPolygon(ctx, [[-24, -24], [-29, -17], [-21, -21]]);
  ctx.fill();

  // Hind clawed leg
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(8, -34);
  ctx.lineTo(16, -18);
  ctx.lineTo(6, -10);
  ctx.stroke();
  ctx.strokeStyle = '#881337';
  ctx.lineWidth = 4.8;
  ctx.stroke();
  ctx.fillStyle = '#fff1f2';
  drawPolygon(ctx, [[6, -10], [-2, -7], [7, -6]]);
  ctx.fill();

  // 5. S-Curved Scaled Dragon Neck & Fierce Twin-Horned Dragon Head
  const neckShiftX = charge * 5 - strike * 6;
  const neckShiftY = -charge * 6;

  // S-neck
  ctx.strokeStyle = ink;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -70);
  ctx.bezierCurveTo(6, -84, -4 + neckShiftX, -98 + neckShiftY, -20 + neckShiftX, -102 + neckShiftY);
  ctx.stroke();
  ctx.strokeStyle = scaleGrad(-16, -104, 6, -70);
  ctx.lineWidth = 11.5;
  ctx.stroke();

  // Dorsal neck spikes
  ctx.fillStyle = theme.horns;
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const spX = 1 - t * 14 + neckShiftX * t;
    const spY = -78 - t * 24 + neckShiftY * t;
    drawPolygon(ctx, [[spX, spY], [spX + 7, spY - 5], [spX + 2, spY + 4]]);
    ctx.fill();
  }

  // Sculpted Dragon Head (facing LEFT, heroic fierce scale!)
  ctx.save();
  ctx.translate(-22 + neckShiftX, -103 + neckShiftY);
  ctx.scale(1.16, 1.16);
  ctx.rotate(charge * 0.14 - strike * 0.18);

  // Twin long swept-back dragon horns
  ctx.fillStyle = theme.horns;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.quadraticCurveTo(18, -16, 26, -24);
  ctx.quadraticCurveTo(15, -10, 6, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.quadraticCurveTo(10, -21, 16, -27);
  ctx.quadraticCurveTo(9, -15, 2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Molten fire glow inside open dragon maw (intensifies on charge!)
  const jawOpen = 0.08 + charge * 0.44 + Math.sin(elapsed * 5) * 0.04;
  if (charge > 0.1 || vulnerable) {
    drawContactRimGlow(ctx, -18, 4, 14 + charge * 16, '#fb923c', 0.45 + charge * 0.45);
  }

  // Articulated lower jaw (rotates open on charge!)
  ctx.save();
  ctx.translate(-3, 4);
  ctx.rotate(-jawOpen);
  ctx.fillStyle = '#4c0519';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [[4, 0], [-20, 2], [-17, 7], [2, 6]]);
  ctx.fill();
  ctx.stroke();
  // Lower fangs
  ctx.fillStyle = '#fff1f2';
  drawPolygon(ctx, [[-17, 2], [-15, -2.5], [-13, 2]]);
  ctx.fill();
  ctx.restore();

  // Upper sculpted dragon skull & snout
  ctx.fillStyle = scaleGrad(-26, -10, 8, 6);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, [
    [9, -4],
    [2, -11],
    [-11, -10],
    [-26, -3],
    [-25, 3],
    [-10, 4],
    [6, 4]
  ]);
  ctx.fill();
  ctx.stroke();

  // Upper fangs
  ctx.fillStyle = '#ffffff';
  drawPolygon(ctx, [[-23, 3], [-21, 7.5], [-19, 3]]);
  ctx.fill();
  drawPolygon(ctx, [[-16, 3.5], [-14.5, 6.8], [-13, 3.5]]);
  ctx.fill();

  // Blazing golden-amber slitted dragon eye
  ctx.save();
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 10;
  drawPolygon(ctx, [[-12, -5.5], [-4, -7], [-5, -2.5], [-11, -3]]);
  ctx.fill();
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(-8.5, -6, 1.5, 3.5);
  ctx.restore();

  // Molten embers spitting out of jaws when charging!
  if (charge > 0.2) {
    for (let i = 0; i < 4; i++) {
      const t = (elapsed * 3.5 + i * 0.25) % 1;
      const ex = -20 - t * (16 + charge * 22);
      const ey = 3 + Math.sin(elapsed * 12 + i * 2) * 5 + t * 4;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.5 * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  ctx.restore();
}

function drawBossArchon(ctx, params) {
  const { theme, elapsed, strike, hurtAmt, charge, vulnerable } = params;
  const hover = -11 + Math.sin(elapsed * 1.9) * 4.2;
  const ink = '#090314';

  // Abyssal void pool shadow
  drawGroundShadow(ctx, 44, 9.5, 0.58, 0);
  drawContactRimGlow(ctx, 0, 0, 36, '#7e22ce', 0.28 + charge * 0.2);

  ctx.save();
  ctx.translate(-strike * 10 + hurtAmt * 8, hover);
  ctx.rotate(-strike * 0.1 + hurtAmt * 0.12);

  const haloY = -78;
  const coreCol = vulnerable ? '#f43f5e' : theme.core;

  // 1. Triple Counter-Rotating Sacred Geometry Black-Purple Corona Halos!
  ctx.save();
  ctx.translate(2, haloY);
  drawContactRimGlow(ctx, 0, 0, 52 + charge * 12, vulnerable ? '#f43f5e' : '#9333ea', 0.34 + charge * 0.25);

  // Layer 1 (Outer): Black-gold eclipse corona with radiating crown rays
  ctx.save();
  ctx.rotate(elapsed * (0.35 + charge * 1.1));
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const len = i % 2 === 0 ? 54 : 49;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 43, Math.sin(a) * 43);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Layer 2 (Middle): Counter-rotating violet-magenta sacred octagram
  ctx.save();
  ctx.rotate(-elapsed * (0.75 + charge * 1.8));
  ctx.strokeStyle = vulnerable ? 'rgba(251, 113, 133, 0.78)' : 'rgba(232, 121, 249, 0.68)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 33, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 4);
    ctx.strokeRect(-22.5, -22.5, 45, 45);
    ctx.restore();
  }
  ctx.restore();

  // Layer 3 (Inner): Rapid-spinning dark eclipse ring + orbs
  ctx.save();
  ctx.rotate(elapsed * (1.4 + charge * 2.5));
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e879f9';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 22, Math.sin(a) * 22, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  // 2. Six Floating Crystalline Prismatic Light-Wings (3 pairs fanning gracefully!)
  const fan = 0.08 + charge * 0.24 + Math.sin(elapsed * 2.6) * 0.05;
  const drawCrystalWing = (side, tier) => {
    const baseAng = [-0.52, -0.06, 0.36][tier];
    const wingLen = [38, 44, 34][tier];
    const oy = [-88, -74, -60][tier];
    ctx.save();
    ctx.translate(side * (16 + tier * 2), oy);
    ctx.scale(side, 1);
    ctx.rotate(baseAng - fan * (1 - tier * 0.45));

    const cg = ctx.createLinearGradient(0, 0, wingLen, 0);
    cg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    cg.addColorStop(0.45, 'rgba(192, 132, 252, 0.72)');
    cg.addColorStop(1, 'rgba(88, 28, 135, 0.22)');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 1.1;
    drawPolygon(ctx, [
      [2, 0],
      [wingLen * 0.42, -6],
      [wingLen, 0],
      [wingLen * 0.42, 6]
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  for (let t = 0; t < 3; t++) {
    drawCrystalWing(-1, t);
    drawCrystalWing(1, t);
  }

  // 3. Long Abyssal Archon Robes & Flowing Split Cosmic Tendrils
  const robeWave = Math.sin(elapsed * 3.1) * 4.5;
  const robeGrad = ctx.createLinearGradient(0, -90, 0, 2);
  robeGrad.addColorStop(0, '#4c1d95');
  robeGrad.addColorStop(0.45, '#1e0638');
  robeGrad.addColorStop(1, '#090314');
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-16, -86);
  ctx.lineTo(16, -86);
  ctx.bezierCurveTo(20, -64, 24, -32, 26 + robeWave * 0.45, -6);
  ctx.quadraticCurveTo(16, -12, 11 + robeWave * 0.3, -18);
  ctx.lineTo(5 + robeWave * 0.65, 2);
  ctx.lineTo(-1, -15);
  ctx.lineTo(-9 - robeWave * 0.55, -2);
  ctx.quadraticCurveTo(-15, -14, -24 - robeWave * 0.4, -7);
  ctx.bezierCurveTo(-22, -36, -18, -64, -16, -86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gilded vertical runic sash pleats along lower robe
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-8, -44);
  ctx.quadraticCurveTo(-11, -24, -15 - robeWave * 0.35, -11);
  ctx.moveTo(8, -44);
  ctx.quadraticCurveTo(11, -24, 16 + robeWave * 0.35, -11);
  ctx.stroke();

  // Ornate gilded shoulder mantle & ribs framing the Void Eye
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  drawPolygon(ctx, [[-22, -88], [-9, -94], [0, -84], [9, -94], [22, -88], [16, -77], [-16, -77]]);
  ctx.fill();
  ctx.stroke();

  // 4. Pulsating Purple-Gold Void Eye in Chest!
  const eyePulse = 1 + 0.1 * Math.sin(elapsed * 6.5) + charge * 0.18;
  ctx.save();
  ctx.translate(-1, -60);
  ctx.scale(eyePulse, eyePulse);

  // Outer golden eye-socket ring
  ctx.fillStyle = '#140524';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(0, -11, 14, 0);
  ctx.quadraticCurveTo(0, 11, -14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing iris + vertical slit pupil tracking toward Hero (left)
  const irisGrad = ctx.createRadialGradient(-2, 0, 1, -1, 0, 8);
  irisGrad.addColorStop(0, '#fef08a');
  irisGrad.addColorStop(0.55, vulnerable ? '#f43f5e' : '#c084fc');
  irisGrad.addColorStop(1, '#581c87');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090314';
  ctx.beginPath();
  ctx.ellipse(-2.2, 0, 1.8, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-4, -2, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Crowned Solar-Wheel Celestial Head
  ctx.save();
  ctx.translate(0, -101);
  // Floating multi-prong golden diadem crown
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  drawPolygon(ctx, [
    [-12, -6], [-15, -18], [-7, -11], [0, -25], [7, -11], [15, -18], [12, -6]
  ]);
  ctx.fill();
  ctx.stroke();

  // Faceless obsidian celestial mask with vertical luminous rune slit
  ctx.fillStyle = '#0f0720';
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, [[0, -13], [10, -4], [7, 10], [0, 14], [-7, 10], [-10, -4]]);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = vulnerable ? '#fef08a' : '#f0abfc';
  ctx.shadowColor = coreCol;
  ctx.shadowBlur = 10;
  drawPolygon(ctx, [[-1, -8], [1.5, 0], [-1, 8], [-3.5, 0]]);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 6. Four Levitating Runic Divine Hands weaving dark magic seals!
  const hands = [
    { x: -37 - charge * 7 - strike * 10, y: -84 + Math.sin(elapsed * 2.8) * 3.5, rot: -0.3, side: -1 },
    { x: -41 - charge * 9 - strike * 12, y: -50 + Math.cos(elapsed * 3.1) * 3.8, rot: 0.2, side: -1 },
    { x: 35 + charge * 4, y: -82 + Math.sin(elapsed * 2.8 + 1.5) * 3.5, rot: 0.35, side: 1 },
    { x: 37 + charge * 5, y: -48 + Math.cos(elapsed * 3.1 + 1.5) * 3.8, rot: -0.25, side: 1 }
  ];

  for (let i = 0; i < hands.length; i++) {
    const h = hands[i];
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);

    // Mini rune seal floating at fingertips
    ctx.strokeStyle = i < 2 ? '#f0abfc' : '#fde047';
    ctx.globalAlpha = 0.5 + charge * 0.45;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(h.side * 9, -2, 6 + charge * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Ethereal gauntleted divine hand silhouette
    ctx.fillStyle = '#2e1065';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.scale(h.side, 1);
    drawPolygon(ctx, [
      [-6, 4], [-3, -5], [4, -9], [9, -6], [4, -2],
      [11, -1], [4, 2], [9, 5], [1, 6], [-5, 7]
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBossHoneycombShield(ctx, elapsed, bossShield) {
  ctx.save();
  ctx.translate(-2, -68);
  const rx = 58;
  const ry = 69;
  const pulse = 0.78 + 0.22 * Math.sin(elapsed * 4.5);

  // Translucent purple-crystal forgetting barrier shell
  const grad = ctx.createRadialGradient(0, 0, 26, 0, 0, ry);
  grad.addColorStop(0, 'rgba(168, 85, 247, 0.03)');
  grad.addColorStop(0.75, 'rgba(168, 85, 247, 0.16)');
  grad.addColorStop(1, 'rgba(216, 180, 254, 0.42)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Procedural hexagonal honeycomb mesh clipped inside front half of shield
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 1, ry - 1, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.strokeStyle = `rgba(216, 180, 254, ${(0.24 * pulse).toFixed(2)})`;
  ctx.lineWidth = 1;
  const hexR = 11;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);
  for (let col = -4; col <= 1; col++) {
    for (let row = -4; row <= 4; row++) {
      const cx = col * dx - 14;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      if ((cx * cx) / (rx * rx) + (cy * cy) / (ry * ry) > 1.05) continue;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * hexR;
        const py = cy + Math.sin(a) * hexR;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Crisp glowing barrier perimeter
  ctx.strokeStyle = '#c084fc';
  ctx.globalAlpha = 0.85 * pulse;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Compact remaining-shield rune hexagon tucked at lower-front flank (never covers Boss face!)
  const badgeX = -rx * 0.72;
  const badgeY = ry * 0.56;
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(59, 7, 100, 0.92)';
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 6;
    const px = badgeX + Math.cos(a) * 12;
    const py = badgeY + Math.sin(a) * 12;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fae8ff';
  ctx.font = '900 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`×${Math.round(bossShield)}`, badgeX, badgeY + 0.5);
  ctx.restore();
}

function drawBossVulnerableReticle(ctx, elapsed) {
  const pulse = 0.55 + 0.45 * Math.sin(elapsed * 14);

  ctx.save();
  // 1. Core fracture red glow lines across torso (keeps face unobstructed!)
  ctx.save();
  ctx.strokeStyle = `rgba(254, 240, 138, ${(0.55 + 0.4 * pulse).toFixed(2)})`;
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -74);
  ctx.lineTo(-4, -62);
  ctx.lineTo(-12, -48);
  ctx.moveTo(14, -72);
  ctx.lineTo(2, -59);
  ctx.lineTo(12, -46);
  ctx.stroke();
  ctx.restore();

  // 2. Generous outer lock-on counter reticle framing OUTSIDE Boss head & body
  ctx.save();
  ctx.translate(0, -68);
  const r = 61 + Math.sin(elapsed * 12) * 3.5;

  // Pulsing outer crimson lock circle
  ctx.strokeStyle = `rgba(244, 63, 94, ${(0.45 + 0.45 * pulse).toFixed(2)})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating dashed golden tactical reticle ring
  ctx.save();
  ctx.rotate(elapsed * 2.2);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Four sharp corner targeting brackets
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const x0 = Math.cos(a) * (r + 5);
    const y0 = Math.sin(a) * (r + 5);
    const x1 = Math.cos(a) * (r - 6);
    const y1 = Math.sin(a) * (r - 6);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Compact high-readability Counter badge positioned safely BELOW feet (zero face/body overlap!)
  const badgeText = '⚡ COUNTER 破招!';
  const pulseScale = 1 + 0.045 * Math.sin(elapsed * 14);
  ctx.save();
  ctx.translate(0, 18);
  ctx.scale(pulseScale, pulseScale);
  ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
  const tw = ctx.measureText(badgeText).width;
  const pw = tw + 14;
  ctx.fillStyle = 'rgba(136, 19, 55, 0.92)';
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, -pw * 0.5, -10, pw, 20, 999);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 0, 0.5);
  ctx.restore();

  ctx.restore();
}

export function drawBossCharacter(ctx, opts = {}) {
  if (!ctx) return;
  const {
    x = 0,
    y = 0,
    scale = 1,
    wave = 1,
    bossTheme = null,
    elapsed = 0,
    lunge = 0,
    hurt = 0,
    charge = 0,
    vulnerable = false,
    bossShield = 0,
    alive = true,
    formationPressure = 0
  } = opts;

  if (!alive) return;

  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const waveNorm = Math.max(1, Math.min(4, Math.round(Number(wave) || 1)));
  const theme = resolveBossTheme(waveNorm, bossTheme);
  const strike = clamp01(lunge);
  const hurtAmt = clamp01(hurt);
  const chg = clamp01(charge);
  const pressure = clamp01(formationPressure);

  ctx.save();
  ctx.translate(x + pressure * 4.5, y);
  ctx.scale(s, s);

  // Subtle formation pressure shimmer on Boss's hero-facing flank
  if (pressure > 0.08) {
    drawContactRimGlow(ctx, -36, -64, 34 + pressure * 14, '#38bdf8', pressure * 0.34);
  }

  const params = {
    theme,
    elapsed,
    strike,
    hurtAmt,
    charge: chg,
    vulnerable: Boolean(vulnerable),
    formationPressure: pressure
  };

  if (waveNorm === 1) {
    drawBossGolem(ctx, params);
  } else if (waveNorm === 2) {
    drawBossDarkKnight(ctx, params);
  } else if (waveNorm === 3) {
    drawBossDragon(ctx, params);
  } else {
    drawBossArchon(ctx, params);
  }

  // Lightweight anime white impact flash on Boss hurt (zero ctx.filter!)
  if (hurtAmt > 0.14) {
    drawContactRimGlow(ctx, -4, -66, 56, '#ffffff', Math.min(0.62, hurtAmt * 0.58));
  }

  // Hexagonal honeycomb purple crystal forgetting barrier
  if (bossShield > 0) {
    drawBossHoneycombShield(ctx, elapsed, bossShield);
  }

  // High-contrast non-blocking Counter-Parry reticle & below-feet pill
  if (vulnerable) {
    drawBossVulnerableReticle(ctx, elapsed);
  }

  ctx.restore();
}

// ============================================================================
// 5. LIGHTWEIGHT MINI PORTRAIT MEDALLIONS (HERO & BOSS)
// ============================================================================

export function drawHeroPortraitMini(ctx, x, y, r = 20, heroClass = 'blade_master') {
  if (!ctx || r <= 0) return;
  const light = isLightTheme();
  const accent = HERO_CLASS_ACCENTS[heroClass] || HERO_CLASS_ACCENTS.blade_master;

  ctx.save();
  ctx.translate(x, y);

  // Circular clip medallion
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createRadialGradient(0, -r * 0.2, 2, 0, 0, r);
  if (light) {
    bg.addColorStop(0, heroClass === 'arcane_mage' ? '#6d28d9' : heroClass === 'aegis_knight' ? '#b45309' : '#2563eb');
    bg.addColorStop(1, '#1e3a5f');
  } else {
    bg.addColorStop(0, heroClass === 'arcane_mage' ? '#581c87' : heroClass === 'aegis_knight' ? '#92400e' : '#1e3a8a');
    bg.addColorStop(1, '#13203d');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  const u = r / 20;
  ctx.scale(u, u);

  if (heroClass === 'arcane_mage') {
    // Pointed star archmage hat + glowing violet eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0abfc';
    ctx.fillRect(-4, 3, 3.2, 2);
    ctx.fillRect(2, 3, 3.2, 2);
    // Hat
    ctx.fillStyle = '#3b0764';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    drawPolygon(ctx, [[-15, 0], [15, 0], [8, -4], [-2, -16], [-9, -4]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    drawStar4(ctx, -1, -8, 3, 1, 0);
    ctx.fill();
  } else if (heroClass === 'aegis_knight') {
    // Plumed mithril paladin helm + golden eye slit
    ctx.fillStyle = '#dc2626';
    drawPolygon(ctx, [[-2, -9], [-13, -15], [-16, -2], [-6, -5]]);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    drawPolygon(ctx, [[-9, 10], [-10, -4], [0, -11], [10, -4], [9, 10], [0, 14]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -1, 13, 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3, 0, 8, 2);
  } else {
    // Blade Master visor helmet + crimson headband & scarf
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-13, 8, 26, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 1, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-10, -6, 20, 3.2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -1, 14, 5.5);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-2, 0.5, 9, 2.6);
  }
  ctx.restore();

  // Metallic double border ring
  ctx.strokeStyle = accent.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function drawBossPortraitMini(ctx, x, y, r = 20, wave = 1, bossTheme = null) {
  if (!ctx || r <= 0) return;
  const light = isLightTheme();
  const waveNorm = Math.max(1, Math.min(4, Math.round(Number(wave) || 1)));
  const theme = resolveBossTheme(waveNorm, bossTheme);

  ctx.save();
  ctx.translate(x, y);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createRadialGradient(0, -r * 0.2, 2, 0, 0, r);
  bg.addColorStop(0, theme.body);
  bg.addColorStop(1, light ? '#1e293b' : '#13182c');
  ctx.fillStyle = bg;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  const u = r / 20;
  ctx.scale(u, u);

  if (waveNorm === 1) {
    // Runic Sentinel Golem mask + 3 cyan eyes
    ctx.fillStyle = theme.horns;
    drawPolygon(ctx, [[-8, -5], [-16, -15], [-3, -10]]);
    ctx.fill();
    drawPolygon(ctx, [[8, -5], [16, -15], [3, -10]]);
    ctx.fill();
    ctx.fillStyle = '#475569';
    drawPolygon(ctx, [[-10, -8], [0, -12], [10, -8], [10, 7], [0, 13], [-10, 7]]);
    ctx.fill();
    ctx.fillStyle = theme.core;
    ctx.fillRect(-7, -2, 4.5, 2.5);
    ctx.fillRect(2.5, -2, 4.5, 2.5);
    drawPolygon(ctx, [[0, -9], [2, -5.5], [0, -3], [-2, -5.5]]);
    ctx.fill();
  } else if (waveNorm === 2) {
    // Obsidian Dread Knight twin-horned demon helm
    ctx.fillStyle = theme.horns;
    drawPolygon(ctx, [[-7, -6], [-15, -16], [-3, -11]]);
    ctx.fill();
    drawPolygon(ctx, [[7, -6], [15, -16], [3, -11]]);
    ctx.fill();
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = theme.trim;
    ctx.lineWidth = 1.4;
    drawPolygon(ctx, [[-10, -6], [0, -12], [10, -6], [9, 9], [0, 13], [-9, 9]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2e55';
    ctx.fillRect(-6, -1, 4.5, 2.6);
    ctx.fillRect(1.5, -1, 4.5, 2.6);
  } else if (waveNorm === 3) {
    // Crimson Syntax Wyrm fierce twin-horned dragon profile facing left
    ctx.fillStyle = theme.horns;
    drawPolygon(ctx, [[1, -6], [15, -16], [6, -1]]);
    ctx.fill();
    drawPolygon(ctx, [[-2, -7], [8, -17], [2, -4]]);
    ctx.fill();
    // Open lower jaw + molten glow
    ctx.fillStyle = '#f97316';
    drawPolygon(ctx, [[-12, 3], [-2, 3], [-10, 9]]);
    ctx.fill();
    ctx.fillStyle = '#4c0519';
    drawPolygon(ctx, [[4, 5], [-12, 6], [-9, 10], [4, 9]]);
    ctx.fill();
    // Upper dragon skull & snout
    ctx.fillStyle = '#9f1239';
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.2;
    drawPolygon(ctx, [[10, -2], [2, -9], [-14, -2], [-13, 4], [5, 5]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawPolygon(ctx, [[-12, 4], [-10.5, 7], [-9, 4]]);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    drawPolygon(ctx, [[-7, -4.5], [0, -5.5], [-1, -1.5], [-6, -2]]);
    ctx.fill();
  } else {
    // Void Lexicon Archon crown + cosmic eye
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    drawPolygon(ctx, [[-9, -5], [-11, -14], [-4, -9], [0, -17], [4, -9], [11, -14], [9, -5]]);
    ctx.fill();
    ctx.fillStyle = '#140524';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.4;
    drawPolygon(ctx, [[0, -9], [8, 0], [0, 12], [-8, 0]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = theme.core;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
