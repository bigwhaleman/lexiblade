// LexiBlade V7 — Battlefield Word Formation Duel & Rune Constellation Console
// Transforms letter-slot spelling into a real-time Hero Elemental Formation vs Boss Dark Array duel.
// Pure native ESM, zero external dependencies, deterministic 60FPS Canvas 2D rendering.

export const FORMATION_THEMES = {
  fire: {
    id: 'fire',
    name: '炽焰七星剑阵',
    shortName: '炽焰剑阵',
    icon: '🔥',
    polygon: 6,
    primary: '#d97706',
    secondary: '#fde68a',
    glow: 'rgba(217,119,6,0.38)',
    dark: '#78350f',
    runeTag: '火·破军'
  },
  ice: {
    id: 'ice',
    name: '寒霜玄冰莲阵',
    shortName: '玄冰莲阵',
    icon: '❄️',
    polygon: 6,
    primary: '#0284c7',
    secondary: '#bae6fd',
    glow: 'rgba(2,132,199,0.38)',
    dark: '#0c4a6e',
    runeTag: '冰·凝霜'
  },
  lightning: {
    id: 'lightning',
    name: '雷霆八卦奔雷阵',
    shortName: '奔雷八卦阵',
    icon: '⚡',
    polygon: 8,
    primary: '#b45309',
    secondary: '#fef3c7',
    glow: 'rgba(180,83,9,0.40)',
    dark: '#713f12',
    runeTag: '雷·惊蛰'
  },
  light: {
    id: 'light',
    name: '圣光天罡结界阵',
    shortName: '天罡圣阵',
    icon: '☀️',
    polygon: 5,
    primary: '#ca8a04',
    secondary: '#fef9c3',
    glow: 'rgba(202,138,4,0.40)',
    dark: '#78350f',
    runeTag: '光·天罡'
  },
  wind: {
    id: 'wind',
    name: '青岚九宫疾风阵',
    shortName: '九宫风阵',
    icon: '🌪️',
    polygon: 7,
    primary: '#0f766e',
    secondary: '#99f6e4',
    glow: 'rgba(15,118,110,0.38)',
    dark: '#115e59',
    runeTag: '风·流岚'
  },
  arcane: {
    id: 'arcane',
    name: '星穹虚空奥术阵',
    shortName: '星穹奥阵',
    icon: '🔮',
    polygon: 6,
    primary: '#4f46e5',
    secondary: '#c7d2fe',
    glow: 'rgba(79,70,229,0.42)',
    dark: '#312e81',
    runeTag: '星·归墟'
  }
};

const BOSS_ARRAY_PALETTES = [
  { primary: '#be123c', secondary: '#fecdd3', accent: '#6d28d9', dark: '#3b0764', glow: 'rgba(190,18,60,0.40)', sides: 5 },
  { primary: '#c2410c', secondary: '#fed7aa', accent: '#9f1239', dark: '#431407', glow: 'rgba(194,65,12,0.42)', sides: 6 },
  { primary: '#be123c', secondary: '#ffe4e6', accent: '#7c3aed', dark: '#4c0519', glow: 'rgba(190,18,60,0.44)', sides: 7 },
  { primary: '#7e22ce', secondary: '#e9d5ff', accent: '#be123c', dark: '#2e1065', glow: 'rgba(126,34,206,0.45)', sides: 8 }
];

const FORMATION_STATUS_META = {
  dictation: { cls: 'mode-dictation', label: '🎧 听音暗阵' },
  sealed: { cls: 'mode-sealed', label: '🔮 破封反阵' },
  rusting: { cls: 'mode-rusting', label: '🔥 稳阵淬火' },
  locked: { cls: 'mode-locked', label: '⚒️ 初铸布阵' },
  ready: { cls: 'mode-ready', label: '⚔️ 词阵连斩' }
};

export function getFormationMeta(element) {
  const key = String(element || 'fire').toLowerCase();
  return FORMATION_THEMES[key] || FORMATION_THEMES.fire;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '#f97316').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function splitWordSyllables(wordStr, syllablesRaw) {
  const len = wordStr.length;
  if (len === 0) return [];

  const raw = String(syllablesRaw || '').trim();
  if (raw) {
    // Prefer middle-dot / bullet / whitespace separators; only split on hyphen if word itself has none
    const sepRegex = /[·•\s]+/.test(raw)
      ? /[·•\s]+/
      : (!wordStr.includes('-') && raw.includes('-') ? /-+/ : null);

    if (sepRegex) {
      const parts = raw.split(sepRegex).filter(Boolean);
      if (parts.length > 1) {
        const joined = parts.join('');
        if (joined.length === len) {
          return parts.map(p => p.length);
        }
        // Fallback: check lowercase alpha-only match if syllables omitted/added punctuation
        const cleanJoined = joined.replace(/[^a-zA-Z0-9'-]/g, '');
        if (cleanJoined.length === len) {
          return parts.map(p => p.replace(/[^a-zA-Z0-9'-]/g, '').length).filter(n => n > 0);
        }
      }
    }
  }
  return [len];
}

/**
 * Compute per-letter constellation layout, pedagogical hint visibility, and formation battle power.
 */
export function computeFormationLayout(word = '', syllables = '', typed = '', opts = {}) {
  const wordStr = String(word || '').trim();
  const typedStr = String(typed || '');
  const totalCount = wordStr.length;

  const hintLevel = Number(opts.hintLevel ?? 1);
  const assistMode = String(opts.assistMode || 'guided');
  const hintRevealedCount = Math.max(0, Number(opts.hintRevealedCount ?? 0));
  const dictationMode = !!opts.dictationMode;
  const weaponStatus = String(opts.weaponStatus || 'locked');
  const rawBossCharge = Number(opts.bossCharge ?? 0);
  const bossCharge = clamp(rawBossCharge > 1 ? rawBossCharge / 100 : rawBossCharge, 0, 1);
  const bossVulnerable = !!opts.bossVulnerable;
  const maxMode = !!opts.maxMode;

  const sylLengths = splitWordSyllables(wordStr, syllables);
  const charToSyl = new Array(totalCount);
  let cursorPos = 0;
  sylLengths.forEach((segLen, sIdx) => {
    for (let k = 0; k < segLen && cursorPos < totalCount; k++, cursorPos++) {
      charToSyl[cursorPos] = {
        syllableIdx: sIdx,
        isSyllableStart: k === 0,
        isSyllableEnd: k === segLen - 1
      };
    }
  });

  const nodes = [];
  let litCount = 0;
  let prefixLitCount = 0;
  let prefixBroken = false;
  let errorCount = 0;

  for (let i = 0; i < totalCount; i++) {
    const expected = wordStr[i].toLowerCase();
    const hasTyped = i < typedStr.length;
    const typedChar = hasTyped ? typedStr[i].toLowerCase() : '';
    const isCursor = !hasTyped && i === typedStr.length;
    const sylInfo = charToSyl[i] || { syllableIdx: 0, isSyllableStart: i === 0, isSyllableEnd: i === totalCount - 1 };

    let state = 'hidden';
    let displayChar = '✦';
    let hintKind = 'none';

    if (hasTyped) {
      if (typedChar === expected) {
        state = 'lit';
        displayChar = typedChar;
        litCount++;
        if (!prefixBroken) prefixLitCount++;
      } else {
        state = 'error';
        displayChar = typedChar;
        errorCount++;
        prefixBroken = true;
      }
    } else {
      prefixBroken = true;
      const revealByMicroHint = i < hintRevealedCount;

      if (revealByMicroHint) {
        hintKind = 'micro';
        displayChar = expected;
        state = isCursor ? 'cursor' : 'hint';
      } else if (dictationMode || assistMode === 'hardcore') {
        // Strict anti-leak: never reveal un-typed letters in dictation or hardcore mode
        hintKind = 'none';
        displayChar = '✦';
        state = isCursor ? 'cursor' : 'hidden';
      } else if (hintLevel === 1) {
        if (assistMode === 'guided') {
          hintKind = 'ghost';
          displayChar = expected;
          state = isCursor ? 'cursor' : 'ghost';
        } else if (i === 0 || i === totalCount - 1) {
          hintKind = 'hint';
          displayChar = expected;
          state = isCursor ? 'cursor' : 'hint';
        } else {
          hintKind = 'none';
          displayChar = '✦';
          state = isCursor ? 'cursor' : 'hidden';
        }
      } else if (hintLevel === 2) {
        if (i === 0 && totalCount >= 7) {
          hintKind = 'ghost';
          displayChar = expected;
          state = isCursor ? 'cursor' : 'ghost';
        } else {
          hintKind = 'none';
          displayChar = '✦';
          state = isCursor ? 'cursor' : 'hidden';
        }
      } else {
        // hintLevel >= 3: pure blind constellation nodes
        hintKind = 'none';
        displayChar = '✦';
        state = isCursor ? 'cursor' : 'hidden';
      }
    }

    nodes.push({
      index: i,
      expected,
      typedChar,
      state,
      displayChar,
      isCursor,
      hintKind,
      syllableIdx: sylInfo.syllableIdx,
      isSyllableStart: sylInfo.isSyllableStart,
      isSyllableEnd: sylInfo.isSyllableEnd
    });
  }

  // Group into syllable segments for linked rendering
  const segments = [];
  for (const node of nodes) {
    let seg = segments[node.syllableIdx];
    if (!seg) {
      seg = { syllableIdx: node.syllableIdx, start: node.index, end: node.index, nodes: [] };
      segments[node.syllableIdx] = seg;
    }
    seg.end = node.index;
    seg.nodes.push(node);
  }
  const cleanSegments = segments.filter(Boolean);

  const progress = totalCount > 0 ? litCount / totalCount : 0;
  const hasError = errorCount > 0;
  const isComplete = totalCount > 0 && litCount === totalCount && !hasError && typedStr.length === totalCount;

  // Compute live Formation Duel Power (0..100)
  const rawHeroPower =
    18 +
    progress * 64 +
    (isComplete ? 12 : 0) +
    (maxMode ? 18 : 0) -
    (hasError ? Math.min(20, errorCount * 11) : 0) -
    (weaponStatus === 'rusting' ? 5 : 0);

  const rawBossPower =
    20 +
    bossCharge * 56 +
    (weaponStatus === 'sealed' ? 16 : 0) +
    (weaponStatus === 'rusting' ? 7 : 0) +
    (bossVulnerable ? 10 : 0) -
    (maxMode ? 10 : 0);

  const heroPower = Math.round(clamp(rawHeroPower, 6, 100));
  const bossPower = Math.round(clamp(rawBossPower, 10, 100));
  const dominance = isComplete
    ? 0.92
    : clamp(heroPower / Math.max(1, heroPower + bossPower), 0.14, 0.88);

  return {
    word: wordStr,
    syllables: String(syllables || ''),
    nodes,
    segments: cleanSegments,
    syllableCount: cleanSegments.length,
    litCount,
    prefixLitCount,
    errorCount,
    totalCount,
    progress,
    hasError,
    isComplete,
    heroPower,
    bossPower,
    dominance
  };
}

// ==================== CANVAS GEOMETRY HELPERS ====================

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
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

function tracePolygon(ctx, cx, cy, r, sides, rot = 0) {
  const n = Math.max(3, Math.floor(sides));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i * Math.PI * 2) / n;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceStarPolygon(ctx, cx, cy, r, points, step, rot = 0) {
  const n = Math.max(5, Math.floor(points));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a1 = rot + (i * Math.PI * 2) / n;
    const a2 = rot + (((i + step) % n) * Math.PI * 2) / n;
    ctx.moveTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
  }
}

function drawFourPointStar(ctx, x, y, outerR, innerR, color, glowColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 8;
  }
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function isLightTheme() {
  return typeof document === 'undefined' || document.documentElement?.dataset?.theme !== 'dark';
}

function drawGroundProjection(ctx, x, floorY, rx, primary, secondary, sides, rot, intensity = 0.5) {
  const light = isLightTheme();
  ctx.save();
  ctx.translate(x, floorY + 2);
  ctx.scale(1, 0.23);

  // Soft floor aura pool (adds subtle indigo contrast base in daylight so light runes pop)
  const aura = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx * 1.35);
  if (light) {
    aura.addColorStop(0, hexToRgba(primary, 0.32 * intensity));
    aura.addColorStop(0.55, 'rgba(15, 23, 42, 0.20)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    aura.addColorStop(0, hexToRgba(secondary, 0.24 * intensity));
    aura.addColorStop(0.55, hexToRgba(primary, 0.18 * intensity));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Outer floor rune circle
  ctx.strokeStyle = hexToRgba(primary, (light ? 0.58 : 0.44) * intensity);
  ctx.lineWidth = light ? 2.5 : 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dashed ring
  ctx.save();
  ctx.rotate(rot);
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = hexToRgba(secondary, (light ? 0.52 : 0.38) * intensity);
  ctx.lineWidth = light ? 1.8 : 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Projected polygon on floor
  tracePolygon(ctx, 0, 0, rx * 0.74, sides, 0);
  ctx.strokeStyle = hexToRgba(primary, (light ? 0.48 : 0.36) * intensity);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Rising soft vertical light veil connecting floor rune to floating formation
  ctx.save();
  const veilGrad = ctx.createLinearGradient(x, floorY, x, floorY - rx * 1.45);
  veilGrad.addColorStop(0, hexToRgba(primary, (light ? 0.18 : 0.14) * intensity));
  veilGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = veilGrad;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.72, floorY);
  ctx.lineTo(x + rx * 0.72, floorY);
  ctx.lineTo(x + rx * 0.42, floorY - rx * 1.45);
  ctx.lineTo(x - rx * 0.42, floorY - rx * 1.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeroSacredGeometry(ctx, cx, cy, r, theme, elapsed, progress, maxMode) {
  const light = isLightTheme();
  const rotFast = elapsed * (maxMode ? 0.95 : 0.46 + progress * 0.32);
  const rotSlow = -elapsed * (0.28 + progress * 0.16);
  const alphaBoost = (light ? 0.56 : 0.44) + progress * 0.46 + (maxMode ? 0.14 : 0);

  ctx.save();
  ctx.translate(cx, cy);

  // Translucent elemental backdrop disc (deeper indigo contrast veil in light mode so glyphs never wash out)
  const coreBg = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r * 1.18);
  if (light) {
    coreBg.addColorStop(0, 'rgba(18, 32, 62, 0.44)');
    coreBg.addColorStop(0.58, hexToRgba(theme.dark, 0.38));
    coreBg.addColorStop(0.88, 'rgba(15, 23, 42, 0.16)');
    coreBg.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    coreBg.addColorStop(0, hexToRgba(theme.primary, 0.18 + progress * 0.18));
    coreBg.addColorStop(0.68, hexToRgba(theme.dark, 0.24));
    coreBg.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = coreBg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // MAX Mode fiery golden outer corona
  if (maxMode) {
    ctx.save();
    ctx.rotate(rotFast * 1.4);
    ctx.strokeStyle = light ? 'rgba(254, 240, 138, 0.92)' : 'rgba(253, 224, 71, 0.78)';
    ctx.shadowColor = light ? 'rgba(124, 45, 18, 0.78)' : 'rgba(249, 115, 22, 0.85)';
    ctx.shadowBlur = light ? 10 : 14;
    ctx.lineWidth = light ? 2.5 : 2.2;
    ctx.setLineDash([12, 6, 4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Soft dark outer contrast shadow on daylight sky so rings stay razor crisp
  if (light) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.50)';
    ctx.shadowBlur = 5;
  }

  // Outer sacred ring
  ctx.strokeStyle = hexToRgba(theme.primary, clamp((light ? 0.72 : 0.46) + progress * 0.35, 0.45, 0.98));
  ctx.lineWidth = light ? 2.2 : 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric boundary ring
  ctx.strokeStyle = hexToRgba(theme.secondary, clamp((light ? 0.50 : 0.28) + progress * 0.32, 0.28, 0.92));
  ctx.lineWidth = light ? 1.3 : 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating arcane rune ticks between r*0.87 and r
  ctx.save();
  ctx.rotate(rotSlow);
  const tickCount = theme.polygon * 4;
  ctx.strokeStyle = hexToRgba(theme.secondary, clamp((light ? 0.56 : 0.36) + progress * 0.42, 0.36, 0.95));
  ctx.lineWidth = light ? 1.35 : 1.2;
  for (let i = 0; i < tickCount; i++) {
    const a = (i * Math.PI * 2) / tickCount;
    const inner = i % 2 === 0 ? r * 0.87 : r * 0.91;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();

  // Element-specific inscribed mystical formation pattern
  ctx.save();
  ctx.rotate(rotFast);
  ctx.strokeStyle = hexToRgba(theme.primary, clamp(alphaBoost, 0.35, 0.96));
  ctx.lineWidth = light ? 1.65 : 1.35;

  switch (theme.id) {
    case 'fire': {
      // Hexagram (interlocking flame triangles) + cardinal sword points
      tracePolygon(ctx, 0, 0, r * 0.85, 3, -Math.PI / 2);
      ctx.stroke();
      tracePolygon(ctx, 0, 0, r * 0.85, 3, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.82, 0.35, 0.95));
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
        ctx.lineTo(Math.cos(a) * r * 1.07, Math.sin(a) * r * 1.07);
        ctx.stroke();
      }
      break;
    }
    case 'ice': {
      // Six-petal frost lotus & crystal hexagon
      tracePolygon(ctx, 0, 0, r * 0.84, 6, 0);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.82, 0.35, 0.95));
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * r * 0.52;
        const py = Math.sin(a) * r * 0.52;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.32, r * 0.13, a, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'lightning': {
      // Bagua octagon + stepped inner thunder star
      tracePolygon(ctx, 0, 0, r * 0.85, 8, Math.PI / 8);
      ctx.stroke();
      traceStarPolygon(ctx, 0, 0, r * 0.76, 8, 3, 0);
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.75, 0.35, 0.92));
      ctx.lineWidth = light ? 1.3 : 1.1;
      ctx.stroke();
      break;
    }
    case 'light': {
      // Radiant pentagram sanctuary seal
      tracePolygon(ctx, 0, 0, r * 0.84, 5, -Math.PI / 2);
      ctx.stroke();
      traceStarPolygon(ctx, 0, 0, r * 0.84, 5, 2, -Math.PI / 2);
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.84, 0.35, 0.95));
      ctx.stroke();
      break;
    }
    case 'wind': {
      // Seven-point swirling gale heptagram + spiral wind arcs
      traceStarPolygon(ctx, 0, 0, r * 0.83, 7, 2, 0);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.76, 0.35, 0.92));
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.64, a, a + 1.15);
        ctx.stroke();
      }
      break;
    }
    case 'arcane':
    default: {
      // Astral double-ring star & eccentric celestial orbits
      tracePolygon(ctx, 0, 0, r * 0.84, 6, 0);
      ctx.stroke();
      traceStarPolygon(ctx, 0, 0, r * 0.84, 6, 2, 0);
      ctx.strokeStyle = hexToRgba(theme.secondary, clamp(alphaBoost * 0.82, 0.35, 0.95));
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.36, Math.PI / 5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  // Outer charging progress arc (fills 0 -> 360 deg as letters are lit)
  if (progress > 0.001) {
    ctx.save();
    if (light) {
      // Dark contrasting under-arc so bright charging arc stays razor-sharp against azure sky
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(progress, 0, 1));
      ctx.stroke();
    }
    ctx.strokeStyle = maxMode ? '#fef08a' : theme.secondary;
    ctx.shadowColor = light ? hexToRgba(theme.dark, 0.82) : theme.glow;
    ctx.shadowBlur = light ? 8 : 12;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(progress, 0, 1));
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBossDarkArray(ctx, cx, cy, r, elapsed, wave, bossCharge, bossVulnerable, clashBurst) {
  const light = isLightTheme();
  const pal = BOSS_ARRAY_PALETTES[clamp((Number(wave) || 1) - 1, 0, BOSS_ARRAY_PALETTES.length - 1)];
  const rot = -elapsed * (0.55 + bossCharge * 1.9);
  const rotInner = elapsed * (0.4 + bossCharge * 1.1);
  const pulse = 1 + Math.sin(elapsed * (bossVulnerable ? 12 : 4.2)) * (bossVulnerable ? 0.06 : 0.025);
  const effR = r * pulse;

  ctx.save();
  ctx.translate(cx, cy);

  // Ominous dark aura field (deeper dark-crimson veil in light mode so dark rift tears cleanly across bright sky)
  const bgGrad = ctx.createRadialGradient(0, 0, effR * 0.06, 0, 0, effR * 1.28);
  if (light) {
    bgGrad.addColorStop(0, hexToRgba(pal.primary, 0.34 + bossCharge * 0.28));
    bgGrad.addColorStop(0.56, hexToRgba(pal.dark, 0.56));
    bgGrad.addColorStop(0.84, 'rgba(15, 10, 30, 0.26)');
    bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    bgGrad.addColorStop(0, hexToRgba(pal.primary, 0.25 + bossCharge * 0.26));
    bgGrad.addColorStop(0.55, hexToRgba(pal.dark, 0.38));
    bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(0, 0, effR * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // Outer jagged dark ritual halo
  ctx.save();
  ctx.rotate(rot);
  if (light) {
    ctx.shadowColor = 'rgba(24, 6, 22, 0.62)';
    ctx.shadowBlur = 6;
  }
  ctx.strokeStyle = hexToRgba(pal.primary, clamp((light ? 0.78 : 0.55) + bossCharge * 0.35, 0.55, 0.98));
  ctx.lineWidth = light ? 2.3 : 1.9;
  ctx.beginPath();
  ctx.arc(0, 0, effR, 0, Math.PI * 2);
  ctx.stroke();

  // Forbidden thorn spikes around outer ring
  const spikes = pal.sides * 2;
  ctx.fillStyle = hexToRgba(pal.primary, clamp((light ? 0.78 : 0.58) + bossCharge * 0.32, 0.58, 0.98));
  for (let i = 0; i < spikes; i++) {
    const a = (i * Math.PI * 2) / spikes;
    const tipR = effR * (1.13 + (i % 2 === 0 ? 0.07 : 0));
    const spread = 0.09;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - spread) * effR, Math.sin(a - spread) * effR);
    ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
    ctx.lineTo(Math.cos(a + spread) * effR, Math.sin(a + spread) * effR);
    ctx.closePath();
    ctx.fill();
  }

  // Inverted inner forbidden star polygon
  tracePolygon(ctx, 0, 0, effR * 0.82, pal.sides, Math.PI / pal.sides);
  ctx.strokeStyle = hexToRgba(pal.accent, light ? 0.88 : 0.72);
  ctx.lineWidth = light ? 1.8 : 1.5;
  ctx.stroke();

  traceStarPolygon(ctx, 0, 0, effR * 0.82, pal.sides, 2, Math.PI / pal.sides);
  ctx.strokeStyle = hexToRgba(pal.secondary, clamp((light ? 0.58 : 0.38) + bossCharge * 0.4, 0.38, 0.95));
  ctx.lineWidth = light ? 1.45 : 1.2;
  ctx.stroke();
  ctx.restore();

  // Counter-rotating inner sigil ring
  ctx.save();
  ctx.rotate(rotInner);
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = hexToRgba(pal.secondary, light ? 0.65 : 0.45);
  ctx.lineWidth = light ? 1.5 : 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, effR * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Diegetic Boss Charge Ring Arc (fills crimson-orange as bossCharge approaches 1)
  if (bossCharge > 0.02) {
    ctx.save();
    if (light) {
      ctx.strokeStyle = 'rgba(24, 6, 22, 0.48)';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, effR + 3, -Math.PI / 2, -Math.PI / 2 - Math.PI * 2 * bossCharge, true);
      ctx.stroke();
    }
    ctx.strokeStyle = bossVulnerable ? '#fef08a' : pal.primary;
    ctx.shadowColor = light ? hexToRgba(pal.dark, 0.85) : pal.glow;
    ctx.shadowBlur = light ? 9 : 12;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, effR + 3, -Math.PI / 2, -Math.PI / 2 - Math.PI * 2 * bossCharge, true);
    ctx.stroke();
    ctx.restore();
  }

  // Central abyssal core orb
  const orbR = effR * (0.2 + bossCharge * 0.14);
  const orbGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, orbR * 1.5);
  orbGrad.addColorStop(0, bossVulnerable ? '#fef08a' : '#fff1f2');
  orbGrad.addColorStop(0.45, pal.primary);
  orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(0, 0, orbR * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Vulnerable Counter-Break Rift ("破阵眼")
  if (bossVulnerable) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.shadowColor = 'rgba(244, 63, 94, 0.92)';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.3;
    // Jagged crimson-gold fracture cracks across dark array
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a + 0.12) * effR * 0.45, Math.sin(a + 0.12) * effR * 0.45);
      ctx.lineTo(Math.cos(a - 0.1) * effR * 0.85, Math.sin(a - 0.1) * effR * 0.85);
      ctx.stroke();
    }
    // Spinning break-point target ring
    ctx.rotate(elapsed * 3.4);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, effR * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Crisp "破阵眼!" micro badge below Boss array
    ctx.save();
    const tagY = effR + 14;
    traceRoundedRect(ctx, -34, tagY - 9, 68, 17, 8);
    ctx.fillStyle = 'rgba(190, 18, 60, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.font = '900 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡ 破阵眼', 0, tagY);
    ctx.restore();
  }

  // Shatter fragments on word completion burst
  if (clashBurst > 0.02) {
    ctx.save();
    const spread = (1 - clashBurst) * effR * 1.15 + effR * 0.35;
    ctx.globalAlpha = clamp(clashBurst * 1.15, 0, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8 + 0.3;
      const sx = Math.cos(a) * spread;
      const sy = Math.sin(a) * spread;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + (1 - clashBurst) * 2.4);
      ctx.fillStyle = i % 2 === 0 ? pal.secondary : pal.primary;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(7, 2);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawSealChains(ctx, heroX, heroY, heroR, bossX, bossY, bossR, elapsed) {
  const light = isLightTheme();
  ctx.save();
  const offsets = [-0.42, 0.42];
  offsets.forEach((factor, idx) => {
    const startX = bossX - bossR * 0.72;
    const startY = bossY + bossR * factor;
    const endX = heroX + heroR * 0.68;
    const endY = heroY + heroR * factor * 0.92;
    const ctrlX = (startX + endX) * 0.5;
    const ctrlY = (startY + endY) * 0.5 + Math.sin(elapsed * 4.5 + idx * 2) * 8 + factor * 16;

    // Outer violet aura tether
    ctx.strokeStyle = light ? 'rgba(88, 28, 135, 0.68)' : 'rgba(168, 85, 247, 0.42)';
    ctx.shadowColor = light ? 'rgba(46, 16, 101, 0.75)' : 'rgba(168, 85, 247, 0.85)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = light ? 4.8 : 4.2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Chain links (dashed bright lavender core)
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#f3e8ff';
    ctx.lineWidth = 2.1;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -elapsed * 24;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // Violet seal lock ring wrapping Hero Formation rim
  ctx.strokeStyle = light ? 'rgba(126, 34, 206, 0.88)' : 'rgba(192, 132, 252, 0.72)';
  ctx.lineWidth = light ? 2.4 : 2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(heroX, heroY, heroR + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawRustingCracks(ctx, cx, cy, r, elapsed) {
  const light = isLightTheme();
  ctx.save();
  const flicker = 0.55 + Math.sin(elapsed * 9) * 0.35;
  ctx.translate(cx, cy);
  ctx.strokeStyle = light
    ? `rgba(234, 88, 12, ${Math.min(0.98, flicker + 0.18).toFixed(2)})`
    : `rgba(251, 146, 60, ${flicker.toFixed(2)})`;
  ctx.shadowColor = light ? 'rgba(124, 45, 18, 0.75)' : 'rgba(249, 115, 22, 0.75)';
  ctx.shadowBlur = 8;
  ctx.lineWidth = light ? 3 : 2.6;
  // Broken amber warning arcs on outer edge
  for (let i = 0; i < 4; i++) {
    const start = i * (Math.PI / 2) + elapsed * 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, start, start + 0.52);
    ctx.stroke();
  }
  ctx.restore();
}

function drawErrorFracture(ctx, cx, cy, r, errorRecoil) {
  const light = isLightTheme();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp(errorRecoil * 1.15, 0, 1);
  ctx.strokeStyle = light ? '#e11d48' : '#f43f5e';
  ctx.shadowColor = light ? 'rgba(76, 5, 25, 0.85)' : 'rgba(244, 63, 94, 0.9)';
  ctx.shadowBlur = 14;
  ctx.lineWidth = light ? 2.8 : 2.5;

  // Crimson shock ring
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.02 + (1 - errorRecoil) * 0.18), 0, Math.PI * 2);
  ctx.stroke();

  // Jagged lightning crack lines
  const crackAngles = [-2.4, -0.7, 0.9, 2.2];
  for (const a of crackAngles) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
    ctx.lineTo(Math.cos(a + 0.16) * r * 0.62, Math.sin(a + 0.16) * r * 0.62);
    ctx.lineTo(Math.cos(a - 0.1) * r * 1.05, Math.sin(a - 0.1) * r * 1.05);
    ctx.stroke();
  }
  ctx.restore();
}

function computeConstellationNodeCoords(layout, cx, cy, heroR, w) {
  const N = layout.totalCount;
  if (N === 0) return { coords: [], nodeR: 11 };

  const isNarrow = w < 520;
  const isMedium = w < 820;

  // Use a single graceful left-to-right arch for <=7 letters, or two balanced arcs split at a syllable boundary for >=8
  const useTwoRows = N >= 8;
  let splitIdx = N;
  if (useTwoRows) {
    const half = Math.ceil(N / 2);
    // Find syllable boundary closest to half for natural visual chunking
    let bestBoundary = half;
    let bestDist = Infinity;
    for (let i = 1; i < N; i++) {
      if (layout.nodes[i].isSyllableStart) {
        const d = Math.abs(i - half);
        if (d < bestDist && i >= 2 && N - i >= 2) {
          bestDist = d;
          bestBoundary = i;
        }
      }
    }
    splitIdx = bestBoundary;
  }

  const maxRowCount = useTwoRows ? Math.max(splitIdx, N - splitIdx) : N;
  const baseNodeR = isNarrow ? (N >= 8 ? 8.5 : 9.5) : (isMedium ? (N >= 8 ? 10 : 11) : (N >= 8 ? 11 : 12.5));
  // Max horizontal span constrained cleanly so nodes stay inside hero formation corridor & never overlap hero
  const maxSpan = Math.min(w * (isNarrow ? 0.38 : 0.34), Math.max(heroR * 2.28, maxRowCount * (baseNodeR * 2.45)));
  const maxAllowedNodeR = maxRowCount > 1 ? Math.floor((maxSpan / (maxRowCount - 1)) * 0.42) : baseNodeR;
  const nodeR = clamp(Math.min(baseNodeR, maxAllowedNodeR), 7.8, 13);

  const coords = new Array(N);

  const placeRow = (start, end, rowOffsetY, archDir) => {
    const count = end - start;
    const desiredStep = nodeR * 2.42;
    const rowSpan = count > 1 ? Math.min(maxSpan, desiredStep * (count - 1)) : 0;
    const leftX = cx - rowSpan * 0.5;
    const archDepth = count > 2 ? Math.min(12, heroR * (useTwoRows ? 0.14 : 0.24)) : 0;

    for (let k = 0; k < count; k++) {
      const t = count === 1 ? 0.5 : k / (count - 1);
      const nx = leftX + t * rowSpan;
      const ny = cy + rowOffsetY + archDir * Math.sin(t * Math.PI) * archDepth;
      coords[start + k] = { x: nx, y: ny, row: archDir < 0 ? 0 : 1 };
    }
  };

  if (!useTwoRows) {
    placeRow(0, N, 2, -1);
  } else {
    const rowGap = Math.max(nodeR * 2.55, heroR * 0.42);
    placeRow(0, splitIdx, -rowGap * 0.52, -1);
    placeRow(splitIdx, N, rowGap * 0.56, 1);
  }

  return { coords, nodeR };
}

function drawConstellationNodes(ctx, layout, coords, nodeR, theme, elapsed, clashX, clashY, maxMode) {
  const light = isLightTheme();
  const N = layout.totalCount;
  if (N === 0 || coords.length !== N) return;

  // 1. Draw energy conduits connecting adjacent nodes
  for (let i = 1; i < N; i++) {
    const prev = layout.nodes[i - 1];
    const curr = layout.nodes[i];
    const p1 = coords[i - 1];
    const p2 = coords[i];
    const sameSyl = prev.syllableIdx === curr.syllableIdx;
    const sameRow = p1.row === p2.row;
    const linkLit = prev.state === 'lit' && curr.state === 'lit';
    const linkCharging = prev.state === 'lit' && curr.isCursor;

    ctx.save();
    if (!sameRow) {
      // Delicate curved row-transition celestial thread
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(mx, my + 8, p2.x, p2.y);
      ctx.setLineDash([4, 4]);
      if (light && linkLit) {
        ctx.shadowColor = 'rgba(15, 23, 42, 0.52)';
        ctx.shadowBlur = 4;
      }
      ctx.strokeStyle = linkLit
        ? (light ? '#fef08a' : hexToRgba(theme.secondary, 0.72))
        : (light ? 'rgba(22, 38, 71, 0.52)' : hexToRgba(theme.primary, 0.28));
      ctx.lineWidth = linkLit ? 2.2 : 1.35;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (sameSyl) {
      // Intra-syllable solid star-rail conduit
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      if (linkLit) {
        if (light) {
          // Subtle dark backing rail so luminous beam pops over sunlit sky
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.lineWidth = 5.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
        }
        ctx.strokeStyle = maxMode ? '#fef08a' : (light ? '#ffffff' : theme.secondary);
        ctx.shadowColor = light ? hexToRgba(theme.primary, 0.85) : theme.glow;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Flowing energy spark bead along lit rail
        const beadT = (elapsed * 2.4 + i * 0.27) % 1;
        const bx = p1.x + (p2.x - p1.x) * beadT;
        const by = p1.y + (p2.y - p1.y) * beadT;
        ctx.fillStyle = maxMode ? '#fef08a' : '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (linkCharging) {
        ctx.strokeStyle = light ? 'rgba(254, 240, 138, 0.88)' : hexToRgba(theme.primary, 0.78);
        if (light) {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.55)';
          ctx.shadowBlur = 4;
        }
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else {
        ctx.strokeStyle = light ? 'rgba(22, 38, 71, 0.52)' : hexToRgba(theme.primary, 0.34);
        ctx.lineWidth = light ? 2 : 1.6;
        ctx.stroke();
      }
    } else {
      // Inter-syllable bridge with glowing 4-point star divider
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = linkLit
        ? (light ? '#fef08a' : hexToRgba(theme.secondary, 0.78))
        : (light ? 'rgba(22, 38, 71, 0.48)' : 'rgba(148, 163, 184, 0.34)');
      ctx.lineWidth = linkLit ? 2.2 : 1.35;
      ctx.stroke();
      ctx.setLineDash([]);

      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      drawFourPointStar(
        ctx,
        mx,
        my,
        linkLit ? 4.8 : 3.8,
        linkLit ? 1.8 : 1.4,
        linkLit ? '#fef08a' : (light ? '#ffffff' : '#7dd3fc'),
        light ? 'rgba(15, 23, 42, 0.65)' : (linkLit ? theme.glow : 'rgba(56,189,248,0.6)')
      );
    }
    ctx.restore();
  }

  // 2. Find last lit node to emit live suppression ray toward central clash core
  let lastLitIdx = -1;
  for (let i = N - 1; i >= 0; i--) {
    if (layout.nodes[i].state === 'lit') {
      lastLitIdx = i;
      break;
    }
  }
  if (lastLitIdx >= 0) {
    const src = coords[lastLitIdx];
    ctx.save();
    if (light) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 4;
    }
    const rayGrad = ctx.createLinearGradient(src.x, src.y, clashX, clashY);
    rayGrad.addColorStop(0, hexToRgba(theme.secondary, light ? 0.88 : 0.65));
    rayGrad.addColorStop(1, hexToRgba(theme.primary, light ? 0.24 : 0.08));
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = light ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(src.x, src.y);
    ctx.quadraticCurveTo((src.x + clashX) * 0.5, (src.y + clashY) * 0.5 - 10, clashX, clashY);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Draw each constellation node
  const fontSize = Math.round(clamp(nodeR * 1.18, 10, 14.5));
  for (let i = 0; i < N; i++) {
    const node = layout.nodes[i];
    const pt = coords[i];
    const isLit = node.state === 'lit';
    const isErr = node.state === 'error';
    const isCur = node.isCursor;
    const isHint = node.hintKind === 'micro' || node.hintKind === 'hint';
    const isGhost = node.hintKind === 'ghost';

    ctx.save();
    ctx.translate(pt.x, pt.y);

    // Cursor rotating halo ring
    if (isCur) {
      const pulseR = nodeR + 3.2 + Math.sin(elapsed * 7.5) * 1.4;
      ctx.save();
      ctx.rotate(elapsed * 2.2);
      ctx.strokeStyle = light ? '#fef08a' : '#38bdf8';
      ctx.shadowColor = light ? 'rgba(15, 23, 42, 0.72)' : 'rgba(56, 189, 248, 0.85)';
      ctx.shadowBlur = light ? 8 : 10;
      ctx.lineWidth = light ? 2 : 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Active-lit pulse halo + orbiting micro sparks on latest lit node
    if (isLit) {
      ctx.shadowColor = light
        ? (maxMode ? 'rgba(124, 45, 18, 0.72)' : 'rgba(15, 23, 42, 0.62)')
        : (maxMode ? 'rgba(251, 191, 36, 0.9)' : theme.glow);
      ctx.shadowBlur = i === lastLitIdx ? 14 : 9;
      if (i === lastLitIdx) {
        const orbA = elapsed * 5.2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(orbA) * (nodeR + 4), Math.sin(orbA) * (nodeR + 4), 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (light) {
      // Crisp floating shadow behind unlit/hint emblem badges in daylight
      ctx.shadowColor = 'rgba(15, 23, 42, 0.48)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 1.5;
    }

    // Node disc body (V9 Editorial Ink & Obsidian tactile medallions)
    const bodyGrad = ctx.createRadialGradient(-nodeR * 0.25, -nodeR * 0.25, 1, 0, 0, nodeR);
    if (light) {
      if (isLit) {
        bodyGrad.addColorStop(0, maxMode ? '#b45309' : '#0f766e');
        bodyGrad.addColorStop(0.7, '#18181b');
        bodyGrad.addColorStop(1, '#111114');
      } else if (isErr) {
        bodyGrad.addColorStop(0, '#be123c');
        bodyGrad.addColorStop(0.65, '#881337');
        bodyGrad.addColorStop(1, '#4c0519');
      } else if (isHint) {
        bodyGrad.addColorStop(0, '#451a03');
        bodyGrad.addColorStop(0.62, '#27272a');
        bodyGrad.addColorStop(1, '#18181b');
      } else {
        bodyGrad.addColorStop(0, isCur ? '#312e81' : '#27272a');
        bodyGrad.addColorStop(1, '#18181b');
      }
    } else if (isLit) {
      bodyGrad.addColorStop(0, maxMode ? '#fde68a' : '#2dd4bf');
      bodyGrad.addColorStop(0.58, maxMode ? '#d97706' : '#0f766e');
      bodyGrad.addColorStop(1, '#13161f');
    } else if (isErr) {
      bodyGrad.addColorStop(0, '#fb7185');
      bodyGrad.addColorStop(0.6, '#be123c');
      bodyGrad.addColorStop(1, '#4c0519');
    } else if (isHint) {
      bodyGrad.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
      bodyGrad.addColorStop(1, 'rgba(19, 22, 31, 0.96)');
    } else {
      bodyGrad.addColorStop(0, isCur ? 'rgba(67, 56, 202, 0.92)' : 'rgba(26, 30, 43, 0.94)');
      bodyGrad.addColorStop(1, 'rgba(11, 13, 18, 0.98)');
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, nodeR, 0, Math.PI * 2);
    ctx.fill();

    // Node rim stroke
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    if (light) {
      if (isLit) {
        // Double-pop luminous elemental outer halo + crisp bright gold/white rim
        ctx.save();
        ctx.strokeStyle = maxMode ? '#f59e0b' : theme.primary;
        ctx.lineWidth = 3.4;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, nodeR + 1.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.lineWidth = 2.1;
        ctx.strokeStyle = maxMode ? '#fef08a' : '#ffffff';
      } else if (isErr) {
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = '#fecdd3';
      } else if (isCur) {
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = '#fef08a';
      } else if (isHint) {
        ctx.lineWidth = 1.9;
        ctx.strokeStyle = '#fde047';
      } else {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isGhost ? 'rgba(248, 250, 252, 0.78)' : 'rgba(226, 232, 240, 0.68)';
      }
      ctx.beginPath();
      ctx.arc(0, 0, nodeR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.lineWidth = isLit || isCur || isErr ? 2 : 1.3;
      if (isLit) ctx.strokeStyle = maxMode ? '#fef9c3' : theme.secondary;
      else if (isErr) ctx.strokeStyle = '#fda4af';
      else if (isCur) ctx.strokeStyle = '#7dd3fc';
      else if (isHint) ctx.strokeStyle = '#fbbf24';
      else ctx.strokeStyle = hexToRgba(theme.primary, isGhost ? 0.56 : 0.42);
      ctx.stroke();
    }

    // Node character / blind rune (preserves blind-spelling '✦' & hidden state 100%)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const isRuneSymbol = node.displayChar === '✦';
    ctx.font = isRuneSymbol
      ? `700 ${Math.max(9, fontSize - 2)}px system-ui, sans-serif`
      : `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    if (light) {
      if (isLit) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(node.displayChar, 0, 0.5);
      } else if (isErr) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(node.displayChar, 0, 0.5);
      } else if (isHint) {
        ctx.fillStyle = '#fef08a';
        ctx.fillText(node.displayChar, 0, 0.5);
      } else if (isGhost) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.76)';
        ctx.fillText(node.displayChar, 0, 0.5);
      } else {
        ctx.fillStyle = isCur ? '#fef08a' : 'rgba(226, 232, 240, 0.78)';
        ctx.fillText('✦', 0, 0.5);
      }
    } else if (isLit) {
      ctx.fillStyle = '#090e1a';
      ctx.fillText(node.displayChar, 0, 0.5);
    } else if (isErr) {
      ctx.fillStyle = '#fff1f2';
      ctx.fillText(node.displayChar, 0, 0.5);
    } else if (isHint) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText(node.displayChar, 0, 0.5);
    } else if (isGhost) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.54)';
      ctx.fillText(node.displayChar, 0, 0.5);
    } else {
      ctx.fillStyle = isCur ? 'rgba(125, 211, 252, 0.90)' : hexToRgba(theme.secondary, 0.50);
      ctx.fillText('✦', 0, 0.5);
    }

    ctx.restore();
  }
}

function drawClashBeamAndSparks(
  ctx,
  heroEdgeX,
  bossEdgeX,
  centerY,
  clashX,
  theme,
  bossPal,
  elapsed,
  progress,
  bossCharge,
  clashBurst,
  errorRecoil,
  maxMode
) {
  const light = isLightTheme();
  const heroWidth = 3.2 + progress * 6.5 + (maxMode ? 3.2 : 0) + clashBurst * 10;
  const bossWidth = Math.max(1.5, 3 + bossCharge * 5.8 - clashBurst * 4.5 + errorRecoil * 4);

  ctx.save();

  // --- Hero Elemental Energy Beam (heroEdgeX -> clashX) ---
  if (clashX > heroEdgeX) {
    ctx.save();
    if (light) {
      // Soft dark contrasting backing stroke so bright energy wave stands out over bright azure sky
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.lineWidth = heroWidth + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(heroEdgeX, centerY);
      ctx.lineTo(clashX, centerY);
      ctx.stroke();
    }

    ctx.shadowColor = light
      ? (maxMode ? 'rgba(124, 45, 18, 0.72)' : hexToRgba(theme.dark, 0.72))
      : (maxMode ? 'rgba(251, 191, 36, 0.9)' : theme.glow);
    ctx.shadowBlur = (light ? 10 : 14) + clashBurst * 14;

    // Outer beam
    const hGrad = ctx.createLinearGradient(heroEdgeX, centerY, clashX, centerY);
    hGrad.addColorStop(0, hexToRgba(theme.primary, light ? 0.52 : 0.28));
    hGrad.addColorStop(0.35, maxMode ? '#f97316' : theme.primary);
    hGrad.addColorStop(1, maxMode ? '#fef08a' : theme.secondary);
    ctx.strokeStyle = hGrad;
    ctx.lineWidth = heroWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(heroEdgeX, centerY);
    ctx.lineTo(clashX, centerY);
    ctx.stroke();

    // Hot white-gold core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.4, heroWidth * 0.34);
    ctx.beginPath();
    ctx.moveTo(heroEdgeX, centerY);
    ctx.lineTo(clashX, centerY);
    ctx.stroke();

    // Animated swirling helix filament along Hero beam
    ctx.strokeStyle = hexToRgba(theme.secondary, light ? 0.88 : 0.72);
    ctx.lineWidth = light ? 1.6 : 1.4;
    ctx.beginPath();
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = heroEdgeX + (clashX - heroEdgeX) * t;
      const amp = (2.5 + progress * 4.5) * Math.sin(t * Math.PI);
      const by = centerY + Math.sin(t * 9 - elapsed * 14) * amp;
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.restore();
  }

  // --- Boss Dark Beam (bossEdgeX -> clashX) ---
  if (bossEdgeX > clashX && clashBurst < 0.75) {
    ctx.save();
    ctx.globalAlpha = clamp(1 - clashBurst * 1.25, 0, 1);
    if (light) {
      ctx.strokeStyle = 'rgba(30, 8, 28, 0.44)';
      ctx.lineWidth = bossWidth + 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bossEdgeX, centerY);
      ctx.lineTo(clashX, centerY);
      ctx.stroke();
    }
    ctx.shadowColor = light ? hexToRgba(bossPal.dark, 0.82) : bossPal.glow;
    ctx.shadowBlur = 12;

    const bGrad = ctx.createLinearGradient(bossEdgeX, centerY, clashX, centerY);
    bGrad.addColorStop(0, hexToRgba(bossPal.primary, light ? 0.54 : 0.32));
    bGrad.addColorStop(0.5, bossPal.primary);
    bGrad.addColorStop(1, bossPal.secondary);
    ctx.strokeStyle = bGrad;
    ctx.lineWidth = bossWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bossEdgeX, centerY);
    ctx.lineTo(clashX, centerY);
    ctx.stroke();

    // Inner dark-rose core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = Math.max(1.2, bossWidth * 0.28);
    ctx.beginPath();
    ctx.moveTo(bossEdgeX, centerY);
    ctx.lineTo(clashX, centerY);
    ctx.stroke();
    ctx.restore();
  }

  // --- Word Complete Penetrating Break Beam (clashBurst > 0) ---
  if (clashBurst > 0.03) {
    ctx.save();
    const pierceEndX = bossEdgeX + 68 * (1 - clashBurst * 0.35);
    ctx.globalAlpha = clamp(clashBurst * 1.1, 0, 1);
    ctx.shadowColor = light ? hexToRgba(theme.dark, 0.75) : theme.glow;
    ctx.shadowBlur = 22;
    const pGrad = ctx.createLinearGradient(heroEdgeX, centerY, pierceEndX, centerY);
    pGrad.addColorStop(0, theme.primary);
    pGrad.addColorStop(0.55, theme.secondary);
    pGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = pGrad;
    ctx.lineWidth = 10 + clashBurst * 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(heroEdgeX, centerY);
    ctx.lineTo(pierceEndX, centerY);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 + clashBurst * 8;
    ctx.beginPath();
    ctx.moveTo(heroEdgeX, centerY);
    ctx.lineTo(pierceEndX, centerY);
    ctx.stroke();
    ctx.restore();
  }

  // --- Central Clash Core & Deterministic Sparks ---
  ctx.save();
  ctx.translate(clashX, centerY);
  const sparkScale = 1 + progress * 0.35 + bossCharge * 0.25 + clashBurst * 0.9;
  const coreR = (8.5 + Math.sin(elapsed * 18) * 1.8) * sparkScale;

  if (light) {
    // Subtle dark halo behind clash orb so white-hot collision snaps against bright sky
    const contrastOrb = ctx.createRadialGradient(0, 0, coreR * 0.3, 0, 0, coreR * 1.9);
    contrastOrb.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
    contrastOrb.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = contrastOrb;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clash glow orb
  const orb = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR * 1.7);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.35, maxMode ? '#fde047' : theme.secondary);
  orb.addColorStop(0.7, hexToRgba(errorRecoil > 0.1 ? '#f43f5e' : theme.primary, light ? 0.72 : 0.55));
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Dual counter-spinning shock arcs around collision point
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = light ? 1.9 : 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.92, elapsed * 7, elapsed * 7 + Math.PI * 0.65);
  ctx.stroke();
  ctx.strokeStyle = light ? bossPal.primary : bossPal.secondary;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.15, -elapsed * 6.2, -elapsed * 6.2 + Math.PI * 0.55);
  ctx.stroke();

  // Flying collision sparks (purely time-derived, zero allocations)
  const sparkCount = clashBurst > 0.05 ? 14 : 8;
  for (let i = 0; i < sparkCount; i++) {
    const phase = (elapsed * (2.6 + (i % 3) * 0.7) + i * 0.41) % 1;
    const angle = i * ((Math.PI * 2) / sparkCount) + Math.sin(i * 3.1) * 0.35;
    const dist = coreR * 0.55 + phase * (18 + progress * 12 + clashBurst * 26);
    const sx = Math.cos(angle) * dist;
    const sy = Math.sin(angle) * dist;
    const alpha = (1 - phase) * 0.94;
    ctx.strokeStyle = i % 2 === 0
      ? hexToRgba(light ? '#fef08a' : theme.secondary, alpha)
      : hexToRgba(light ? bossPal.primary : bossPal.secondary, alpha);
    ctx.lineWidth = light ? 1.9 : 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(angle) * 5, sy - Math.sin(angle) * 5);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawFormationTopTag(ctx, w, theme, layout, opts) {
  const light = isLightTheme();
  const { weaponStatus, bossVulnerable, clashBurst, maxMode, dictationMode } = opts;
  const isCompact = w < 520;
  const fmtName = isCompact ? theme.shortName : theme.name;
  const countStr = layout.totalCount > 0 ? ` ${layout.litCount}/${layout.totalCount}` : '';

  let statusPhrase = '阵势对峙';
  let borderCol = hexToRgba(theme.primary, light ? 0.85 : 0.58);
  let textCol = '#f8fafc';

  if (clashBurst > 0.15) {
    statusPhrase = '破阵贯穿!';
    borderCol = '#fde047';
    textCol = '#fef9c3';
  } else if (bossVulnerable) {
    statusPhrase = '⚡ 破招窗口';
    borderCol = '#fb7185';
    textCol = '#ffe4e6';
  } else if (maxMode) {
    statusPhrase = '🔥 MAX词阵';
    borderCol = '#fbbf24';
    textCol = '#fef08a';
  } else if (weaponStatus === 'sealed') {
    statusPhrase = isCompact ? '破封盲拼' : '封阵·盲拼破封';
    borderCol = '#c084fc';
    textCol = '#f3e8ff';
  } else if (weaponStatus === 'rusting') {
    statusPhrase = isCompact ? '重描稳阵' : '阵基松动·重描稳阵';
    borderCol = '#fb923c';
    textCol = '#ffedd5';
  } else if (dictationMode) {
    statusPhrase = '听音暗阵';
    borderCol = '#38bdf8';
    textCol = '#e0f2fe';
  } else if (layout.hasError) {
    statusPhrase = '阵纹震荡';
    borderCol = '#f43f5e';
    textCol = '#fecdd3';
  } else if (layout.dominance >= 0.56) {
    statusPhrase = '阵势压制中';
  } else if (layout.litCount > 0) {
    statusPhrase = '点亮阵眼';
  } else {
    statusPhrase = '蓄能布阵';
  }

  const label = `${theme.icon} ${fmtName}${countStr} · ${statusPhrase}`;

  ctx.save();
  ctx.font = `800 ${isCompact ? 10.5 : 11.5}px system-ui, -apple-system, "PingFang SC", sans-serif`;
  const textW = ctx.measureText(label).width;
  const pillW = Math.min(w - 28, textW + 22);
  const pillH = isCompact ? 20 : 22;
  const pillX = w * 0.5 - pillW * 0.5;
  const pillY = 10;

  if (light) {
    ctx.shadowColor = 'rgba(20, 20, 24, 0.24)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
  }
  traceRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH * 0.5);
  ctx.fillStyle = light ? 'rgba(24, 24, 27, 0.90)' : 'rgba(19, 22, 31, 0.90)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = light ? 1.35 : 1.15;
  ctx.stroke();

  ctx.fillStyle = textCol;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w * 0.5, pillY + pillH * 0.5 + 0.5, pillW - 12);
  ctx.restore();
}

/**
 * Render the real-time Battlefield Hero Formation vs Boss Dark Array duel onto the arena Canvas.
 */
export function drawBattleFormations(ctx, opts = {}) {
  if (!ctx) return;

  const w = Number(opts.w) || 720;
  const h = Number(opts.h) || 292;
  const floorY = Number(opts.floorY) || h * 0.82;
  const hx = Number(opts.hx) || w * 0.175;
  const hy = Number(opts.hy) || floorY - 10;
  const bx = Number(opts.bx) || w * 0.825;
  const by = Number(opts.by) || floorY - 12;
  const elapsed = Number(opts.elapsed) || 0;

  const word = String(opts.word || '');
  const syllables = String(opts.syllables || '');
  const typed = String(opts.typed || '');
  const hintLevel = Number(opts.hintLevel ?? 1);
  const assistMode = String(opts.assistMode || 'guided');
  const hintRevealedCount = Number(opts.hintRevealedCount ?? 0);
  const dictationMode = !!opts.dictationMode;
  const element = String(opts.element || 'fire');
  const weaponStatus = String(opts.weaponStatus || 'locked');
  const rawBossCharge = Number(opts.bossCharge ?? 0);
  const bossCharge = clamp(rawBossCharge > 1 ? rawBossCharge / 100 : rawBossCharge, 0, 1);
  const bossVulnerable = !!opts.bossVulnerable;
  const clashBurst = clamp(Number(opts.clashBurst ?? 0), 0, 1);
  const errorRecoil = clamp(Number(opts.errorRecoil ?? 0), 0, 1);
  const maxMode = !!opts.maxMode;
  const wave = Number(opts.wave || 1);

  const theme = getFormationMeta(element);
  const bossPal = BOSS_ARRAY_PALETTES[clamp(wave - 1, 0, BOSS_ARRAY_PALETTES.length - 1)];

  const layout = computeFormationLayout(word, syllables, typed, {
    hintLevel,
    assistMode,
    hintRevealedCount,
    dictationMode,
    weaponStatus,
    bossCharge,
    bossVulnerable,
    maxMode
  });

  // Adaptive non-overlapping battlefield geometry (safe between hero ~0.175w and boss ~0.825w)
  const isNarrow = w < 520;
  const baseR = isNarrow
    ? clamp(Math.min(h * 0.21, w * 0.102), 31, 44)
    : clamp(Math.min(h * 0.24, w * 0.088), 38, 68);

  const heroR = baseR * (1 + clashBurst * 0.22 + (maxMode ? 0.05 : 0));
  const bossR = baseR * (0.88 + bossCharge * 0.08) * (1 - clashBurst * 0.12);

  // Dynamic push-pull positions (strictly clamped within central duel corridor so characters are never covered)
  const recoilJitterX = errorRecoil > 0.01 ? -Math.sin(errorRecoil * Math.PI * 3) * 7 * errorRecoil : 0;
  const heroCenterX = clamp(
    w * (0.405 + layout.progress * 0.068 + clashBurst * 0.025) + recoilJitterX,
    w * 0.34,
    w * 0.49
  );
  const bossArrayX = clamp(
    w * (0.655 - bossCharge * 0.045 + layout.progress * 0.022 + clashBurst * 0.03),
    w * 0.59,
    w * 0.695
  );
  const centerY = clamp(h * 0.455 + Math.sin(elapsed * 2.1) * 2.5, heroR + 30, floorY - heroR * 0.72);
  const bossCenterY = clamp(h * 0.455 + Math.sin(elapsed * 2.5 + 1.4) * 3, bossR + 30, floorY - bossR * 0.72);

  ctx.save();

  // 1. Floor perspective rune projections (links floating arrays to arena stone floor)
  drawGroundProjection(
    ctx,
    heroCenterX,
    floorY,
    heroR * 0.96,
    maxMode ? '#fbbf24' : theme.primary,
    theme.secondary,
    theme.polygon,
    elapsed * 0.5,
    0.55 + layout.progress * 0.45 + clashBurst * 0.4
  );
  drawGroundProjection(
    ctx,
    bossArrayX,
    floorY,
    bossR * 0.94,
    bossPal.primary,
    bossPal.secondary,
    bossPal.sides,
    -elapsed * 0.65,
    0.45 + bossCharge * 0.5
  );

  // 2. Subtle character-to-formation channeling filaments (connects hero/boss to their arrays)
  const light = isLightTheme();
  ctx.save();
  if (light) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
    ctx.shadowBlur = 4;
  }
  const heroEmitX = hx + Math.min(28, w * 0.04);
  const heroEmitY = Math.max(centerY - 12, hy - 44);
  const hTether = ctx.createLinearGradient(heroEmitX, heroEmitY, heroCenterX - heroR * 0.85, centerY);
  hTether.addColorStop(0, hexToRgba(theme.primary, light ? 0.16 : 0.06));
  hTether.addColorStop(1, hexToRgba(theme.secondary, (light ? 0.44 : 0.25) + layout.progress * 0.35));
  ctx.strokeStyle = hTether;
  ctx.lineWidth = (light ? 2.0 : 1.6) + layout.progress * 1.4;
  ctx.beginPath();
  ctx.moveTo(heroEmitX, heroEmitY);
  ctx.quadraticCurveTo((heroEmitX + heroCenterX - heroR) * 0.5, centerY - 14, heroCenterX - heroR * 0.86, centerY);
  ctx.stroke();

  const bossEmitX = bx - Math.min(28, w * 0.04);
  const bossEmitY = Math.max(bossCenterY - 12, by - 50);
  const bTether = ctx.createLinearGradient(bossEmitX, bossEmitY, bossArrayX + bossR * 0.85, bossCenterY);
  bTether.addColorStop(0, hexToRgba(bossPal.primary, light ? 0.16 : 0.06));
  bTether.addColorStop(1, hexToRgba(bossPal.primary, (light ? 0.42 : 0.22) + bossCharge * 0.35));
  ctx.strokeStyle = bTether;
  ctx.lineWidth = (light ? 1.9 : 1.5) + bossCharge * 1.4;
  ctx.beginPath();
  ctx.moveTo(bossEmitX, bossEmitY);
  ctx.quadraticCurveTo((bossEmitX + bossArrayX + bossR) * 0.5, bossCenterY - 14, bossArrayX + bossR * 0.86, bossCenterY);
  ctx.stroke();
  ctx.restore();

  // 3. Boss Dark Magic Array (Right)
  drawBossDarkArray(ctx, bossArrayX, bossCenterY, bossR, elapsed, wave, bossCharge, bossVulnerable, clashBurst);

  // 4. Hero Elemental Word Formation (Left-Center)
  drawHeroSacredGeometry(ctx, heroCenterX, centerY, heroR, theme, elapsed, layout.progress, maxMode);

  // 5. Special status overlays: Sealed chains / Rusting gaps / Error fracture
  if (weaponStatus === 'sealed') {
    drawSealChains(ctx, heroCenterX, centerY, heroR, bossArrayX, bossCenterY, bossR, elapsed);
  } else if (weaponStatus === 'rusting') {
    drawRustingCracks(ctx, heroCenterX, centerY, heroR, elapsed);
  }
  if (errorRecoil > 0.02) {
    drawErrorFracture(ctx, heroCenterX, centerY, heroR, errorRecoil);
  }

  // 6. Central Tug-of-War Clash Energy Beam & Spark Core
  const heroBeamStartX = heroCenterX + heroR * 0.82;
  const bossBeamStartX = bossArrayX - bossR * 0.82;
  const clashRatio = clamp(layout.dominance + clashBurst * 0.42 - errorRecoil * 0.2, 0.14, 0.94);
  const clashX = bossBeamStartX > heroBeamStartX
    ? heroBeamStartX + (bossBeamStartX - heroBeamStartX) * clashRatio
    : (heroCenterX + bossArrayX) * 0.5;
  const clashY = (centerY + bossCenterY) * 0.5;

  drawClashBeamAndSparks(
    ctx,
    heroBeamStartX,
    bossBeamStartX,
    clashY,
    clashX,
    theme,
    bossPal,
    elapsed,
    layout.progress,
    bossCharge,
    clashBurst,
    errorRecoil,
    maxMode
  );

  // 7. Word Constellation Nodes (Left-to-Right legible star-rail nodes inside Hero Formation)
  if (layout.totalCount > 0) {
    const { coords, nodeR } = computeConstellationNodeCoords(layout, heroCenterX, centerY, heroR, w);
    drawConstellationNodes(ctx, layout, coords, nodeR, theme, elapsed, clashX, clashY, maxMode);
  }

  // 8. Expanding geometric shockwave on word-complete break burst
  if (clashBurst > 0.04) {
    ctx.save();
    ctx.globalAlpha = clashBurst * 0.85;
    const waveR = heroR * (1.05 + (1 - clashBurst) * 1.15);
    tracePolygon(ctx, heroCenterX, centerY, waveR, theme.polygon, elapsed * 1.5);
    ctx.strokeStyle = theme.secondary;
    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  }

  // 9. Minimalist Top-Center Formation Status Pill
  drawFormationTopTag(ctx, w, theme, layout, {
    weaponStatus,
    bossVulnerable,
    clashBurst,
    maxMode,
    dictationMode
  });

  ctx.restore();
}

// ==================== CONSOLE RUNE FORMATION DECK RENDERER ====================

function resolveConsoleStatus(weaponStatus, dictationMode) {
  if (dictationMode) return FORMATION_STATUS_META.dictation;
  return FORMATION_STATUS_META[weaponStatus] || FORMATION_STATUS_META.ready;
}

function getClashVerdictText(layout, bossVulnerable, maxMode) {
  if (layout.isComplete) return '⚡ 破阵就绪!';
  if (bossVulnerable) return '⚡ 破招良机!';
  if (maxMode) return '🔥 MAX 压制';
  if (layout.hasError) return '⚠️ 阵纹受阻';
  if (layout.dominance >= 0.58) return '阵势压制';
  if (layout.dominance <= 0.42) return '魔阵逼近';
  return '双阵拉锯';
}

/**
 * Render the lower Rune Formation Dashboard (#formation-status-bar) and linked Star-Rail Letter Nodes (#letter-slots).
 * All user/word output is strictly HTML-escaped.
 */
export function renderFormationConsole(slotsEl, barEl, state = {}) {
  const weapon = state.weapon || {};
  const word = String(state.word ?? weapon.word ?? '').trim();
  const syllables = String(state.syllables ?? weapon.syllables ?? '');
  const typed = String(state.typed ?? '');
  const hintLevel = Number(state.hintLevel ?? 1);
  const assistMode = String(state.assistMode || 'guided');
  const hintRevealedCount = Number(state.hintRevealedCount ?? weapon.hintRevealedCount ?? 0);
  const dictationMode = !!state.dictationMode;
  const element = String(state.element ?? weapon.element ?? 'fire');
  const weaponStatus = String(state.weaponStatus ?? weapon.status ?? 'locked');
  const rawBossCharge = Number(state.bossCharge ?? 0);
  const bossCharge = clamp(rawBossCharge > 1 ? rawBossCharge / 100 : rawBossCharge, 0, 1);
  const bossVulnerable = !!state.bossVulnerable;
  const maxMode = !!state.maxMode;

  const theme = getFormationMeta(element);
  const layout = computeFormationLayout(word, syllables, typed, {
    hintLevel,
    assistMode,
    hintRevealedCount,
    dictationMode,
    weaponStatus,
    bossCharge,
    bossVulnerable,
    maxMode
  });

  const applyThemeVars = el => {
    if (!el) return;
    el.dataset.element = theme.id;
    el.style.setProperty('--fmt-primary', theme.primary);
    el.style.setProperty('--fmt-secondary', theme.secondary);
    el.style.setProperty('--fmt-glow', theme.glow);
    el.style.setProperty('--fmt-dark', theme.dark);
  };

  // 1. Formation Status & Tug-of-War Dashboard Bar (#formation-status-bar)
  if (barEl) {
    applyThemeVars(barEl);
    barEl.classList.add('v7-formation-bar');
    barEl.classList.toggle('is-max', maxMode);
    barEl.classList.toggle('is-vulnerable', bossVulnerable);
    barEl.classList.toggle('is-sealed', weaponStatus === 'sealed');
    barEl.classList.toggle('is-rusting', weaponStatus === 'rusting');
    barEl.classList.toggle('is-error', layout.hasError);
    barEl.classList.toggle('is-complete', layout.isComplete);

    const statusMeta = resolveConsoleStatus(weaponStatus, dictationMode);
    const dominancePct = Math.round(clamp(layout.dominance * 100, 14, 92));
    const verdict = getClashVerdictText(layout, bossVulnerable, maxMode);

    barEl.innerHTML = `
      <div class="v7-fmt-left">
        <span class="v7-fmt-crest">
          <span class="v7-fmt-icon" aria-hidden="true">${escapeHtml(theme.icon)}</span>
          <strong class="v7-fmt-name">${escapeHtml(theme.name)}</strong>
          <em class="v7-fmt-rune-tag">${escapeHtml(theme.runeTag)}</em>
        </span>
        <span class="v7-fmt-progress">阵眼 <strong>${layout.litCount}/${layout.totalCount}</strong></span>
        <span class="v7-fmt-state-tag ${statusMeta.cls}">${escapeHtml(statusMeta.label)}</span>
      </div>
      <div class="v7-fmt-tug" aria-label="我方词阵与敌方魔阵压制进度">
        <div class="v7-fmt-tug-head">
          <span class="v7-tug-label-hero">我阵 <strong>${layout.heroPower}</strong></span>
          <span class="v7-tug-verdict">${escapeHtml(verdict)}</span>
          <span class="v7-tug-label-boss">魔阵 <strong>${layout.bossPower}</strong></span>
        </div>
        <div class="v7-tug-track">
          <div class="v7-tug-hero" style="width:${dominancePct}%"></div>
          <div class="v7-tug-boss" style="width:${100 - dominancePct}%"></div>
          <span class="v7-tug-spark" style="left:${dominancePct}%" aria-hidden="true"></span>
        </div>
      </div>
    `;
  }

  // 2. Linked Rune Constellation Letter Slots (#letter-slots)
  if (slotsEl) {
    applyThemeVars(slotsEl);
    slotsEl.classList.add('v7-formation-slots');
    slotsEl.classList.toggle('is-long-word', layout.totalCount >= 10);
    slotsEl.classList.toggle('is-extra-long', layout.totalCount >= 13);
    slotsEl.classList.toggle('is-max', maxMode);
    slotsEl.classList.toggle('is-complete', layout.isComplete);
    slotsEl.classList.toggle('is-error', layout.hasError);
    slotsEl.dataset.wordLen = String(layout.totalCount);

    if (layout.totalCount === 0) {
      slotsEl.innerHTML = '<div class="v7-formation-empty">✦ 词阵蓄能待命...</div>';
      return layout;
    }

    const segHtmlParts = layout.segments.map((seg, segIdx) => {
      const nodesHtml = seg.nodes.map((node, localIdx) => {
        const clsList = ['formation-node'];
        if (node.state === 'lit') clsList.push('ok');
        else if (node.state === 'error') clsList.push('bad');
        else {
          if (node.isCursor) clsList.push('cursor');
          if (node.hintKind === 'micro' || node.hintKind === 'hint') {
            clsList.push('hint-revealed');
          } else if (node.hintKind === 'ghost') {
            clsList.push('hint-ghost');
          } else {
            clsList.push('blind-rune');
          }
        }

        const charHtml = escapeHtml(node.displayChar);
        const nodeBlock = `<div class="${clsList.join(' ')}" data-node-idx="${node.index}"><span class="fn-aura" aria-hidden="true"></span><span class="fn-char">${charHtml}</span><span class="fn-pip" aria-hidden="true"></span></div>`;

        if (localIdx === 0) return nodeBlock;

        const prevNode = seg.nodes[localIdx - 1];
        const linkLit = prevNode.state === 'lit' && node.state === 'lit';
        const linkWarm = prevNode.state === 'lit' && node.isCursor;
        const linkCls = linkLit ? 'formation-link is-lit' : (linkWarm ? 'formation-link is-warm' : 'formation-link');
        return `<span class="${linkCls}" aria-hidden="true"></span>${nodeBlock}`;
      }).join('');

      const groupHtml = `<div class="formation-syl-group" data-syl-idx="${seg.syllableIdx}">${nodesHtml}</div>`;
      if (segIdx === 0) return groupHtml;

      const prevSeg = layout.segments[segIdx - 1];
      const prevLast = prevSeg.nodes[prevSeg.nodes.length - 1];
      const currFirst = seg.nodes[0];
      const sepLit = prevLast && currFirst && prevLast.state === 'lit' && currFirst.state === 'lit';
      const sepCls = sepLit ? 'formation-syl-sep is-lit' : 'formation-syl-sep';
      return `<span class="${sepCls}" aria-hidden="true">✦</span>${groupHtml}`;
    });

    slotsEl.innerHTML = segHtmlParts.join('');
  }

  return layout;
}
