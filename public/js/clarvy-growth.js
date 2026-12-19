/**
 * LexiBlade V4 — 从简Clarvy 互利共赢推广模块 & 王者荣耀级战绩海报生成器
 * 纯前端零外链依赖 · 100% 离线可用 HTML5 Canvas 海报 & 五维能力雷达 SVG
 */

export const CLARVY_BRAND = Object.freeze({
  name: '从简Clarvy',
  url: 'https://claudeai.chat',
  displayUrl: 'claudeai.chat',
  siteUrl: 'https://lexiblade.congjianai.com',
  siteDisplayUrl: 'lexiblade.congjianai.com',
  tagline:
    '一站式多模型 AI 工作台 / 你的私人 AI 工作站（汇聚主流大模型、内置智能体与技能生态，免费版每月提供 300 体验积分）'
});

const RADAR_DIMENSIONS = [
  { key: 'mastery', label: '记忆稳固' },
  { key: 'accuracy', label: '拼写精准' },
  { key: 'blind', label: '盲拼硬核' },
  { key: 'grammar', label: '语法奥义' },
  { key: 'reaction', label: '破招反应' }
];

const HERO_CLASS_FALLBACKS = {
  blade_master: {
    id: 'blade_master',
    name: '疾风剑圣',
    role: '刺客 · 极速连斩',
    icon: '🗡️',
    color: '#38bdf8',
    passiveName: '剑影二连斩'
  },
  arcane_mage: {
    id: 'arcane_mage',
    name: '星咏魔导',
    role: '法师 · 语法爆发',
    icon: '✨',
    color: '#a855f7',
    passiveName: '句法共振'
  },
  aegis_knight: {
    id: 'aegis_knight',
    name: '圣辉守卫',
    role: '战士 · 稳健护盾',
    icon: '🛡️',
    color: '#f59e0b',
    passiveName: '词魂霸体'
  }
};

const ELEMENT_META = {
  fire: { icon: '🔥', color: '#f97316', bg: 'rgba(249, 115, 22, 0.18)', label: '烈焰' },
  ice: { icon: '❄️', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.18)', label: '寒霜' },
  frost: { icon: '❄️', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.18)', label: '寒霜' },
  lightning: { icon: '⚡', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.18)', label: '雷霆' },
  thunder: { icon: '⚡', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.18)', label: '雷霆' },
  wind: { icon: '🌪️', color: '#34d399', bg: 'rgba(52, 211, 153, 0.18)', label: '疾风' },
  nature: { icon: '🌿', color: '#10b981', bg: 'rgba(16, 185, 129, 0.18)', label: '森罗' },
  arcane: { icon: '🔮', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.18)', label: '奥术' },
  shadow: { icon: '🌙', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.18)', label: '星影' },
  light: { icon: '✨', color: '#fde047', bg: 'rgba(253, 224, 71, 0.18)', label: '圣光' }
};

let svgUidCounter = 0;

function clamp(val, min, max, fallback = min) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeRadar(radar = {}) {
  const src = radar && typeof radar === 'object' ? radar : {};
  return {
    mastery: Math.round(clamp(src.mastery, 0, 100, 82)),
    accuracy: Math.round(clamp(src.accuracy, 0, 100, 85)),
    blind: Math.round(clamp(src.blind, 0, 100, 76)),
    grammar: Math.round(clamp(src.grammar, 0, 100, 84)),
    reaction: Math.round(clamp(src.reaction, 0, 100, 80))
  };
}

function normalizeHeroClass(rawHero) {
  if (!rawHero) return HERO_CLASS_FALLBACKS.blade_master;
  if (typeof rawHero === 'string') {
    return HERO_CLASS_FALLBACKS[rawHero] || {
      ...HERO_CLASS_FALLBACKS.blade_master,
      id: rawHero,
      name: rawHero
    };
  }
  const base = HERO_CLASS_FALLBACKS[rawHero.id] || HERO_CLASS_FALLBACKS.blade_master;
  return {
    id: rawHero.id || base.id,
    name: rawHero.name || base.name,
    role: rawHero.role || base.role,
    icon: rawHero.icon || base.icon,
    color: rawHero.color || base.color,
    passiveName: rawHero.passiveName || base.passiveName
  };
}

function normalizeWordItem(raw = {}, index = 0) {
  const word = String(raw.word || raw.en || raw.headword || '').trim();
  const zh = String(raw.zh || raw.meaning || raw.cn || raw.translation || '核心词汇').trim();
  const phonetic = String(raw.phonetic || raw.ipa || '').trim();
  const weaponName = String(raw.weaponName || raw.title || raw.name || '词魂战刃').trim();
  const elementKey = String(raw.element || ['fire', 'ice', 'lightning', 'arcane', 'wind'][index % 5]).toLowerCase();
  const mastery = Math.round(clamp(raw.mastery, 0, 100, raw.stars ? raw.stars * 34 : 80));

  let stars = Number.isFinite(Number(raw.stars))
    ? Math.round(clamp(raw.stars, 0, 3, 2))
    : Number.isFinite(Number(raw.star))
      ? Math.round(clamp(raw.star, 0, 3, 2))
      : mastery >= 90
        ? 3
        : mastery >= 65
          ? 2
          : mastery > 0
            ? 1
            : 0;

  const wrongList = Array.isArray(raw.wrongInputs)
    ? raw.wrongInputs
    : Array.isArray(raw.wrongAttempts)
      ? raw.wrongAttempts
      : Array.isArray(raw.mistakesList)
        ? raw.mistakesList
        : [];
  const wrongCount = Number.isFinite(Number(raw.wrongCount))
    ? Number(raw.wrongCount)
    : Number.isFinite(Number(raw.mistakes))
      ? Number(raw.mistakes)
      : Number.isFinite(Number(raw.errors))
        ? Number(raw.errors)
        : wrongList.length;

  return {
    word,
    zh,
    phonetic,
    pos: String(raw.pos || '').trim(),
    weaponName,
    element: elementKey,
    mastery,
    stars,
    wrongCount,
    wrongList,
    syllables: String(raw.syllables || '').trim()
  };
}

function normalizeReport(report = {}) {
  const r = report && typeof report === 'object' ? report : {};
  const rawWords =
    (Array.isArray(r.words) && r.words) ||
    (Array.isArray(r.weapons) && r.weapons) ||
    (Array.isArray(r.wordMatrix) && r.wordMatrix) ||
    (Array.isArray(r.wordStats) && r.wordStats) ||
    (Array.isArray(r.items) && r.items) ||
    [];
  const words = rawWords.map((w, i) => normalizeWordItem(w, i)).filter((w) => w.word);

  const avgMastery = Math.round(
    clamp(
      r.avgMastery ?? r.mastery ?? r.memoryRate ?? r.radar?.mastery,
      0,
      100,
      words.length
        ? words.reduce((sum, w) => sum + w.mastery, 0) / words.length
        : 88
    )
  );

  const accuracy = Math.round(
    clamp(r.accuracy ?? r.spellAccuracy ?? r.radar?.accuracy, 0, 100, 90)
  );

  const grammarRate = Math.round(
    clamp(
      r.grammarAccuracy ?? r.grammarRate ?? r.grammarHitRate ?? r.radar?.grammar,
      0,
      100,
      100
    )
  );

  const maxCombo = Math.max(0, Math.round(Number(r.maxCombo ?? r.bestCombo ?? r.combo ?? 0) || 0));
  const counterCount = Math.max(0, Math.round(Number(r.counterCount ?? r.counters ?? 0) || 0));
  const maxBurstCount = Math.max(0, Math.round(Number(r.maxBurstCount ?? 0) || 0));
  const score = Math.max(0, Math.round(Number(r.score ?? r.totalScore ?? 0) || 0));

  const radar = normalizeRadar(
    r.radar || {
      mastery: avgMastery,
      accuracy,
      blind: Math.round(
        words.length
          ? (words.filter((w) => w.stars >= 3).length / words.length) * 100
          : avgMastery
      ),
      grammar: grammarRate,
      reaction: Math.min(100, Math.round(62 + maxCombo * 2 + counterCount * 8))
    }
  );

  const grade = String(
    r.grade || (avgMastery >= 92 && accuracy >= 90 ? 'S+' : avgMastery >= 82 ? 'S' : avgMastery >= 70 ? 'A' : 'B')
  ).trim();

  const computedMvp = clamp(
    6.5 +
      (radar.mastery * 0.28 +
        radar.accuracy * 0.24 +
        radar.blind * 0.18 +
        radar.grammar * 0.15 +
        radar.reaction * 0.15) *
        0.09,
    6.0,
    16.0,
    13.6
  ).toFixed(1);

  const mvpScore = String(r.mvpScore || computedMvp);
  const mvpTitle = String(
    r.mvpTitle ||
      (Number(mvpScore) >= 13.5
        ? '金牌词匠 · MVP'
        : counterCount >= 2
          ? '破招大师 · MVP'
          : radar.grammar >= 90
            ? '句法宗师'
            : '词锋先锋')
  ).trim();

  const textbookName = String(
    r.textbookName || r.tbName || r.textbookTitle || r.courseTitle || r.deckTitle || '核心英语词库'
  ).trim();
  const unitName = String(
    r.unitName || r.unitTitle || r.topic || '科学分级对战特训'
  ).trim();

  let durationText = String(r.durationText || '').trim();
  if (!durationText) {
    const sec = Math.max(0, Math.round(Number(r.elapsedSec ?? r.durationSec ?? r.timeUsed ?? 0) || 0));
    if (sec > 0) {
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      durationText = `${mm}:${ss}`;
    }
  }

  return {
    grade,
    mvpScore,
    mvpTitle,
    heroClass: normalizeHeroClass(r.heroClass),
    textbookName,
    unitName,
    durationText,
    avgMastery,
    accuracy,
    grammarRate,
    maxCombo,
    counterCount,
    maxBurstCount,
    score,
    radar,
    words
  };
}

function getWeakOrCoreWords(normReport) {
  const words = normReport.words || [];
  if (!words.length) {
    return {
      isAllMastered: false,
      isFallbackSample: true,
      list: [
        { word: 'discover', zh: '发现；发觉', wrongCount: 0, stars: 2 },
        { word: 'resilient', zh: '有韧性的；能迅速恢复的', wrongCount: 0, stars: 2 },
        { word: 'strategy', zh: '策略；战略', wrongCount: 0, stars: 2 },
        { word: 'momentum', zh: '势头；动量', wrongCount: 0, stars: 2 },
        { word: 'triumph', zh: '胜利；凯旋', wrongCount: 0, stars: 2 }
      ]
    };
  }
  const weak = words.filter((w) => w.wrongCount > 0 || w.stars < 3 || w.mastery < 85);
  if (weak.length > 0) {
    return { isAllMastered: false, isFallbackSample: false, list: weak };
  }
  return { isAllMastered: true, isFallbackSample: false, list: words };
}

function isLightTheme() {
  return typeof document === 'undefined' || document.documentElement?.dataset?.theme !== 'dark';
}

/**
 * 渲染双主题五边形能力雷达图 SVG (viewBox="0 0 260 230")
 */
export function renderRadarSVG(radar, opts = {}) {
  const light = opts.theme ? opts.theme !== 'dark' : isLightTheme();
  const norm = normalizeRadar(radar);
  const uid = escapeHtml(opts.idPrefix || `lb-radar-${++svgUidCounter}`);
  const className = escapeHtml(opts.className || 'mvp-radar-svg');

  const cx = 130;
  const cy = 118;
  const maxR = 64;
  const levels = [0.33, 0.66, 1.0];

  const pointAt = (idx, ratio) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    const r = maxR * ratio;
    return {
      x: Number((cx + Math.cos(angle) * r).toFixed(2)),
      y: Number((cy + Math.sin(angle) * r).toFixed(2)),
      angle
    };
  };

  const gridPolygons = levels
    .map((lv, idx) => {
      const pts = RADAR_DIMENSIONS.map((_, i) => {
        const p = pointAt(i, lv);
        return `${p.x},${p.y}`;
      }).join(' ');
      const isOuter = idx === levels.length - 1;
      const stroke = light
        ? (isOuter ? 'rgba(217, 119, 6, 0.54)' : 'rgba(15, 23, 42, 0.16)')
        : (isOuter ? 'rgba(251, 191, 36, 0.56)' : 'rgba(148, 163, 184, 0.28)');
      const dash = isOuter ? '' : ' stroke-dasharray="3 3"';
      const fill = idx === 0
        ? (light ? 'rgba(2, 132, 199, 0.06)' : 'rgba(37, 99, 235, 0.20)')
        : 'none';
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${isOuter ? '1.4' : '1'}"${dash} />`;
    })
    .join('');

  const axisStroke = light ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.28)';
  const axisLines = RADAR_DIMENSIONS.map((_, i) => {
    const outer = pointAt(i, 1);
    return `<line x1="${cx}" y1="${cy}" x2="${outer.x}" y2="${outer.y}" stroke="${axisStroke}" stroke-width="1" />`;
  }).join('');

  const dataVertices = RADAR_DIMENSIONS.map((dim, i) => {
    const val = norm[dim.key];
    const visualRatio = Math.max(0.1, val / 100);
    return { ...pointAt(i, visualRatio), value: val, label: dim.label };
  });

  const dataPointsAttr = dataVertices.map((v) => `${v.x},${v.y}`).join(' ');

  const vertexDots = dataVertices
    .map(
      (v) => light
        ? `
      <circle cx="${v.x}" cy="${v.y}" r="5.5" fill="rgba(217, 119, 6, 0.22)" />
      <circle cx="${v.x}" cy="${v.y}" r="3.2" fill="#f59e0b" stroke="#ffffff" stroke-width="1.3" />`
        : `
      <circle cx="${v.x}" cy="${v.y}" r="5.5" fill="rgba(251, 191, 36, 0.28)" />
      <circle cx="${v.x}" cy="${v.y}" r="3.1" fill="#fde047" stroke="#162544" stroke-width="1.1" />`
    )
    .join('');

  const labelLayouts = [
    { x: cx, yLabel: 20, yScore: 35, anchor: 'middle' },
    { x: 201, yLabel: 93, yScore: 108, anchor: 'start' },
    { x: 174, yLabel: 189, yScore: 204, anchor: 'start' },
    { x: 86, yLabel: 189, yScore: 204, anchor: 'end' },
    { x: 59, yLabel: 93, yScore: 108, anchor: 'end' }
  ];

  const labelFill = light ? '#1e293b' : '#e2e8f0';
  const labelsMarkup = dataVertices
    .map((v, i) => {
      const pos = labelLayouts[i];
      const scoreColor = light
        ? (v.value >= 85 ? '#b45309' : v.value >= 70 ? '#0369a1' : '#334155')
        : (v.value >= 85 ? '#fbbf24' : v.value >= 70 ? '#38bdf8' : '#cbd5e1');
      return `
      <g class="radar-axis-label">
        <text x="${pos.x}" y="${pos.yLabel}" text-anchor="${pos.anchor}" fill="${labelFill}" font-size="11.5" font-weight="700">${v.label}</text>
        <text x="${pos.x}" y="${pos.yScore}" text-anchor="${pos.anchor}" fill="${scoreColor}" font-size="12" font-weight="900" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${v.value}</text>
      </g>`;
    })
    .join('');

  const bgStops = light
    ? `
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.16" />
      <stop offset="70%" stop-color="#93c5fd" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />`
    : `
      <stop offset="0%" stop-color="#1d4ed8" stop-opacity="0.38" />
      <stop offset="70%" stop-color="#1e3358" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#162544" stop-opacity="0" />`;

  const polyStops = light
    ? `
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.34" />
      <stop offset="55%" stop-color="#0ea5e9" stop-opacity="0.26" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.30" />`
    : `
      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.52" />
      <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.36" />`;

  const polyStroke = light ? '#d97706' : '#fbbf24';
  const centerDotFill = light ? 'rgba(217, 119, 6, 0.62)' : 'rgba(251, 191, 36, 0.58)';
  const filterAttr = light ? '' : ` filter="url(#${uid}-glow)"`;

  return `<svg class="${className}" viewBox="0 0 260 230" role="img" aria-label="五维词魂战力雷达图" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="${uid}-bg" cx="50%" cy="50%" r="50%">${bgStops}
    </radialGradient>
    <linearGradient id="${uid}-poly" x1="0%" y1="0%" x2="100%" y2="100%">${polyStops}
    </linearGradient>
    <filter id="${uid}-glow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="2.6" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
  <circle cx="${cx}" cy="${cy}" r="${maxR + 14}" fill="url(#${uid}-bg)" />
  ${gridPolygons}
  ${axisLines}
  <polygon points="${dataPointsAttr}" fill="url(#${uid}-poly)" stroke="${polyStroke}" stroke-width="2.2" stroke-linejoin="round"${filterAttr} />
  <circle cx="${cx}" cy="${cy}" r="2.2" fill="${centerDotFill}" />
  ${vertexDots}
  ${labelsMarkup}
</svg>`;
}

/* ==================== Canvas 2D Helpers for Battle Poster ==================== */

function drawRoundRect(ctx, x, y, w, h, r = 12) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateCanvasText(ctx, text, maxWidth) {
  const str = String(text ?? '');
  if (!str || maxWidth <= 0) return '';
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(str.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return str.slice(0, Math.max(1, lo)) + ellipsis;
}

function drawSwordEmblem(ctx, x, y, size) {
  const emblemGrad = ctx.createLinearGradient(x, y, x + size, y + size);
  emblemGrad.addColorStop(0, '#fde047');
  emblemGrad.addColorStop(0.5, '#f59e0b');
  emblemGrad.addColorStop(1, '#ea580c');

  ctx.save();
  ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
  ctx.shadowBlur = 18;
  drawRoundRect(ctx, x, y, size, size, 16);
  ctx.fillStyle = emblemGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.strokeStyle = '#090e1a';
  ctx.fillStyle = '#090e1a';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';

  // Crossed twin blades
  ctx.beginPath();
  ctx.moveTo(-17, 17);
  ctx.lineTo(17, -17);
  ctx.moveTo(-16, 6);
  ctx.lineTo(-6, 16);
  ctx.moveTo(17, 17);
  ctx.lineTo(-17, -17);
  ctx.moveTo(6, 16);
  ctx.lineTo(16, 6);
  ctx.stroke();

  // Center diamond gem
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 6);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.restore();
}

function drawCanvasRadar(ctx, radar, cx, cy, maxR, light = false) {
  const norm = normalizeRadar(radar);
  const bgGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR + 24);
  if (light) {
    bgGlow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    bgGlow.addColorStop(0.7, 'rgba(147, 197, 253, 0.06)');
    bgGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else {
    bgGlow.addColorStop(0, 'rgba(37, 99, 235, 0.38)');
    bgGlow.addColorStop(0.7, 'rgba(30, 51, 88, 0.18)');
    bgGlow.addColorStop(1, 'rgba(15, 29, 56, 0)');
  }
  ctx.fillStyle = bgGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR + 24, 0, Math.PI * 2);
  ctx.fill();

  const pt = (i, ratio) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio
    };
  };

  // 3 concentric pentagon rings
  [0.33, 0.66, 1.0].forEach((lv, idx) => {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const p = pt(i, lv);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    if (idx === 0 && light) {
      ctx.fillStyle = 'rgba(2, 132, 199, 0.06)';
      ctx.fill();
    }
    if (idx < 2) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = light
      ? (idx === 2 ? 'rgba(217, 119, 6, 0.56)' : 'rgba(15, 23, 42, 0.16)')
      : (idx === 2 ? 'rgba(251, 191, 36, 0.58)' : 'rgba(148, 163, 184, 0.30)');
    ctx.lineWidth = idx === 2 ? 1.6 : 1.1;
    ctx.stroke();
    ctx.restore();
  });

  // Spokes
  ctx.save();
  ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    const outer = pt(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(outer.x, outer.y);
    ctx.stroke();
  }
  ctx.restore();

  // Data polygon
  const vertices = RADAR_DIMENSIONS.map((d, i) => {
    const value = norm[d.key];
    return { ...pt(i, Math.max(0.1, value / 100)), value, label: d.label };
  });

  const polyGrad = ctx.createLinearGradient(cx - maxR, cy - maxR, cx + maxR, cy + maxR);
  if (light) {
    polyGrad.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
    polyGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.24)');
    polyGrad.addColorStop(1, 'rgba(56, 189, 248, 0.28)');
  } else {
    polyGrad.addColorStop(0, 'rgba(251, 191, 36, 0.50)');
    polyGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.34)');
    polyGrad.addColorStop(1, 'rgba(56, 189, 248, 0.38)');
  }

  ctx.save();
  ctx.beginPath();
  vertices.forEach((v, i) => {
    if (i === 0) ctx.moveTo(v.x, v.y);
    else ctx.lineTo(v.x, v.y);
  });
  ctx.closePath();
  ctx.fillStyle = polyGrad;
  ctx.fill();
  ctx.shadowColor = light ? 'rgba(217, 119, 6, 0.28)' : 'rgba(251, 191, 36, 0.55)';
  ctx.shadowBlur = light ? 6 : 12;
  ctx.strokeStyle = light ? '#d97706' : '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  // Vertices
  vertices.forEach((v) => {
    ctx.beginPath();
    ctx.arc(v.x, v.y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = light ? 'rgba(217, 119, 6, 0.22)' : 'rgba(251, 191, 36, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(v.x, v.y, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = light ? '#f59e0b' : '#fde047';
    ctx.fill();
    if (light) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  });

  // 5 dimension labels + scores
  const offsets = [
    { x: cx, y: cy - maxR - 26, align: 'center' },
    { x: cx + maxR + 14, y: cy - 28, align: 'left' },
    { x: cx + maxR * 0.64 + 14, y: cy + maxR * 0.85 + 16, align: 'left' },
    { x: cx - maxR * 0.64 - 14, y: cy + maxR * 0.85 + 16, align: 'right' },
    { x: cx - maxR - 14, y: cy - 28, align: 'right' }
  ];

  vertices.forEach((v, i) => {
    const pos = offsets[i];
    ctx.save();
    ctx.textAlign = pos.align;
    ctx.font = '700 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = light ? '#1e293b' : '#e2e8f0';
    ctx.fillText(v.label, pos.x, pos.y);
    ctx.font = '900 14.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = light
      ? (v.value >= 85 ? '#b45309' : v.value >= 70 ? '#0369a1' : '#334155')
      : (v.value >= 85 ? '#fbbf24' : '#38bdf8');
    ctx.fillText(`${v.value}`, pos.x, pos.y + 17);
    ctx.restore();
  });
}

const LIGHT_ELEMENT_TEXT_MAP = {
  fire: '#c2410c',
  ice: '#0369a1',
  frost: '#0369a1',
  lightning: '#b45309',
  thunder: '#b45309',
  wind: '#047857',
  nature: '#047857',
  arcane: '#7c3aed',
  shadow: '#6d28d9',
  light: '#b45309'
};

/**
 * 纯前端离屏 HTML5 Canvas (900×1280) 绘制「词锋对决 · 荣耀战绩海报」
 * 自动适配当前日间明朗 (`light`) 与提亮星夜 (`dark`) 双主题，零外链依赖，返回 PNG DataURL
 */
export function generateBattlePosterDataUrl(
  report,
  { nickname = '词匠勇者', canvas: customCanvas = null, theme = null } = {}
) {
  const light = theme ? theme !== 'dark' : isLightTheme();
  const norm = normalizeReport(report);
  const safeNick = String(nickname || '词匠勇者').trim() || '词匠勇者';

  const canvas =
    customCanvas ||
    (typeof document !== 'undefined' && typeof document.createElement === 'function'
      ? document.createElement('canvas')
      : null);

  // Pure Node headless fallback when no DOM Canvas implementation is loaded
  if (!canvas || typeof canvas.getContext !== 'function') {
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  }

  const W = 900;
  const H = 1280;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  }

  const fontSans = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  // 1. Background (Morning Academy Daylight vs Brightened Starlight Navy)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (light) {
    bgGrad.addColorStop(0, '#eaf3ff');
    bgGrad.addColorStop(0.35, '#f8fbff');
    bgGrad.addColorStop(0.75, '#edf4fc');
    bgGrad.addColorStop(1, '#e2ecf8');
  } else {
    bgGrad.addColorStop(0, '#0f1d38');
    bgGrad.addColorStop(0.35, '#172b52');
    bgGrad.addColorStop(0.75, '#122242');
    bgGrad.addColorStop(1, '#0d1830');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Ambient glows
  const glowTopRight = ctx.createRadialGradient(740, 120, 20, 740, 120, 340);
  glowTopRight.addColorStop(0, light ? 'rgba(245, 158, 11, 0.16)' : 'rgba(251, 191, 36, 0.22)');
  glowTopRight.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glowTopRight;
  ctx.fillRect(0, 0, W, 500);

  const glowLeft = ctx.createRadialGradient(160, 420, 20, 160, 420, 360);
  glowLeft.addColorStop(0, light ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.16)');
  glowLeft.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 100, 600, 650);

  const glowBottom = ctx.createRadialGradient(450, 1140, 30, 450, 1140, 420);
  glowBottom.addColorStop(0, light ? 'rgba(124, 58, 237, 0.10)' : 'rgba(168, 85, 247, 0.16)');
  glowBottom.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 750, W, 530);

  // Subtle blueprint / arcane grid texture
  ctx.save();
  ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.036)' : 'rgba(186, 230, 253, 0.055)';
  ctx.lineWidth = 1;
  for (let gx = 44; gx < W; gx += 44) {
    ctx.beginPath();
    ctx.moveTo(gx, 22);
    ctx.lineTo(gx, H - 22);
    ctx.stroke();
  }
  for (let gy = 44; gy < H; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(22, gy);
    ctx.lineTo(W - 22, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Outer gilded border frame
  drawRoundRect(ctx, 22, 22, W - 44, H - 44, 24);
  ctx.strokeStyle = light ? 'rgba(217, 119, 6, 0.42)' : 'rgba(251, 191, 36, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  drawRoundRect(ctx, 29, 29, W - 58, H - 58, 20);
  ctx.strokeStyle = light ? 'rgba(2, 132, 199, 0.18)' : 'rgba(56, 189, 248, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // ==================== SECTION 1: TOP BAR (y = 48..222) ====================
  ctx.save();
  if (light) {
    ctx.shadowColor = 'rgba(15, 34, 68, 0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
  }
  drawRoundRect(ctx, 44, 46, 812, 176, 20);
  const headerGrad = ctx.createLinearGradient(44, 46, 856, 222);
  if (light) {
    headerGrad.addColorStop(0, '#ffffff');
    headerGrad.addColorStop(1, '#f4f8ff');
  } else {
    headerGrad.addColorStop(0, 'rgba(30, 48, 84, 0.94)');
    headerGrad.addColorStop(1, 'rgba(20, 34, 64, 0.96)');
  }
  ctx.fillStyle = headerGrad;
  ctx.fill();
  ctx.restore();
  drawRoundRect(ctx, 44, 46, 812, 176, 20);
  ctx.strokeStyle = light ? 'rgba(217, 119, 6, 0.34)' : 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Sword Emblem + Brand Header
  drawSwordEmblem(ctx, 64, 66, 66);

  ctx.textAlign = 'left';
  ctx.font = `800 13px ${fontSans}`;
  ctx.fillStyle = light ? '#b45309' : '#fbbf24';
  ctx.fillText('⚔️ 词锋对决 LEXIBLADE · 荣耀战绩海报', 146, 84);

  ctx.font = `900 28px ${fontSans}`;
  ctx.fillStyle = light ? '#0f172a' : '#f8fafc';
  const heroTitleText = truncateCanvasText(ctx, `${safeNick} · 词魂觉醒战报`, 438);
  ctx.fillText(heroTitleText, 146, 120);

  // Textbook / Unit line
  ctx.font = `600 15.5px ${fontSans}`;
  ctx.fillStyle = light ? '#475569' : '#cbd5e1';
  const courseLine = truncateCanvasText(
    ctx,
    `📚 ${norm.textbookName} · ${norm.unitName}${norm.durationText ? `（用时 ${norm.durationText}）` : ''}`,
    525
  );
  ctx.fillText(courseLine, 64, 160);

  // Hero Class Tag Pill + Passive Pill
  const hc = norm.heroClass;
  const heroTagText = `${hc.icon} ${hc.name} · ${hc.role}`;
  ctx.font = `800 13.5px ${fontSans}`;
  const heroTagW = Math.min(310, Math.ceil(ctx.measureText(heroTagText).width) + 28);
  drawRoundRect(ctx, 64, 175, heroTagW, 32, 16);
  ctx.fillStyle = light ? 'rgba(2, 132, 199, 0.10)' : 'rgba(56, 189, 248, 0.18)';
  ctx.fill();
  ctx.strokeStyle = light ? (hc.id === 'aegis_knight' ? '#d97706' : hc.id === 'arcane_mage' ? '#7c3aed' : '#0284c7') : (hc.color || '#38bdf8');
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.fillStyle = light ? '#0f172a' : '#f1f5f9';
  ctx.fillText(truncateCanvasText(ctx, heroTagText, heroTagW - 22), 78, 196);

  const passiveText = `被动：${hc.passiveName || '词魂觉醒'}`;
  ctx.font = `700 12.5px ${fontSans}`;
  const passiveX = 64 + heroTagW + 10;
  const passiveW = Math.min(200, Math.ceil(ctx.measureText(passiveText).width) + 24);
  if (passiveX + passiveW < 604) {
    drawRoundRect(ctx, passiveX, 175, passiveW, 32, 16);
    ctx.fillStyle = light ? 'rgba(245, 158, 11, 0.12)' : 'rgba(251, 191, 36, 0.14)';
    ctx.fill();
    ctx.strokeStyle = light ? 'rgba(217, 119, 6, 0.42)' : 'rgba(251, 191, 36, 0.40)';
    ctx.stroke();
    ctx.fillStyle = light ? '#92400e' : '#fde68a';
    ctx.fillText(passiveText, passiveX + 12, 196);
  }

  // Right Giant Golden Grade & Honor-of-Kings MVP Badge (x = 612..838)
  drawRoundRect(ctx, 610, 58, 232, 152, 18);
  const badgeBg = ctx.createLinearGradient(610, 58, 842, 210);
  if (light) {
    badgeBg.addColorStop(0, '#fffbeb');
    badgeBg.addColorStop(0.55, '#fef3c7');
    badgeBg.addColorStop(1, '#fff7ed');
  } else {
    badgeBg.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
    badgeBg.addColorStop(0.6, 'rgba(30, 46, 80, 0.96)');
    badgeBg.addColorStop(1, 'rgba(20, 34, 64, 0.98)');
  }
  ctx.fillStyle = badgeBg;
  ctx.fill();
  ctx.strokeStyle = light ? 'rgba(217, 119, 6, 0.68)' : 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Giant Grade
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 66px ${fontSans}`;
  const gradeGrad = ctx.createLinearGradient(726, 68, 726, 146);
  if (light) {
    gradeGrad.addColorStop(0, '#f59e0b');
    gradeGrad.addColorStop(0.5, '#d97706');
    gradeGrad.addColorStop(1, '#b45309');
    ctx.shadowColor = 'rgba(217, 119, 6, 0.26)';
    ctx.shadowBlur = 12;
  } else {
    gradeGrad.addColorStop(0, '#fef08a');
    gradeGrad.addColorStop(0.5, '#fbbf24');
    gradeGrad.addColorStop(1, '#ea580c');
    ctx.shadowColor = 'rgba(249, 115, 22, 0.55)';
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = gradeGrad;
  ctx.fillText(norm.grade, 726, 134);
  ctx.restore();

  // MVP Score Pill inside right badge
  drawRoundRect(ctx, 624, 156, 204, 40, 20);
  const mvpPillGrad = ctx.createLinearGradient(624, 156, 828, 196);
  mvpPillGrad.addColorStop(0, '#fde047');
  mvpPillGrad.addColorStop(0.55, '#f59e0b');
  mvpPillGrad.addColorStop(1, '#ea580c');
  ctx.fillStyle = mvpPillGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = `900 14.5px ${fontSans}`;
  ctx.fillStyle = '#090e1a';
  const mvpBadgeLabel = truncateCanvasText(
    ctx,
    `★ ${norm.mvpScore} · ${norm.mvpTitle.replace(/\s*·\s*/g, ' ')}`,
    188
  );
  ctx.fillText(mvpBadgeLabel, 726, 181);

  // ==================== SECTION 2: RADAR + 6 KPI CARDS (y = 238..552) ====================
  // Left Radar Card
  ctx.save();
  if (light) {
    ctx.shadowColor = 'rgba(15, 34, 68, 0.06)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
  }
  drawRoundRect(ctx, 44, 238, 382, 314, 18);
  ctx.fillStyle = light ? '#ffffff' : 'rgba(22, 37, 68, 0.90)';
  ctx.fill();
  ctx.restore();
  drawRoundRect(ctx, 44, 238, 382, 314, 18);
  ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.11)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `800 16px ${fontSans}`;
  ctx.fillStyle = light ? '#0f172a' : '#f8fafc';
  ctx.fillText('🧭 五维词魂能力雷达', 64, 268);

  const radarAvg = Math.round(
    (norm.radar.mastery +
      norm.radar.accuracy +
      norm.radar.blind +
      norm.radar.grammar +
      norm.radar.reaction) /
      5
  );
  ctx.textAlign = 'right';
  ctx.font = `700 12.5px ${fontSans}`;
  ctx.fillStyle = light ? '#b45309' : '#fbbf24';
  ctx.fillText(`综合战力 ${radarAvg}`, 406, 268);

  drawCanvasRadar(ctx, norm.radar, 235, 412, 82, light);

  // Right 6 KPI Cards (2 cols x 3 rows)
  const kpiItems = light
    ? [
        { label: '平均掌握度', value: `${norm.avgMastery}%`, sub: '分批滚雪球记忆稳固', color: '#b45309' },
        { label: '拼写准确率', value: `${norm.accuracy}%`, sub: '音节拆解精准编码', color: '#0284c7' },
        { label: '最高连击', value: `${norm.maxCombo}`, sub: '街机连段不断档纪录', color: '#ea580c' },
        { label: '破招反杀次数', value: `${norm.counterCount}`, sub: 'COUNTER 打断蓄力', color: '#e11d48' },
        { label: '语法命中', value: `${norm.grammarRate}%`, sub: '语法吟唱奥义释放', color: '#7c3aed' },
        { label: '总战分', value: norm.score.toLocaleString('en-US'), sub: '本局荣耀综合积分', color: '#059669' }
      ]
    : [
        { label: '平均掌握度', value: `${norm.avgMastery}%`, sub: '分批滚雪球记忆稳固', color: '#fbbf24' },
        { label: '拼写准确率', value: `${norm.accuracy}%`, sub: '音节拆解精准编码', color: '#38bdf8' },
        { label: '最高连击', value: `${norm.maxCombo}`, sub: '街机连段不断档纪录', color: '#f97316' },
        { label: '破招反杀次数', value: `${norm.counterCount}`, sub: 'COUNTER 打断蓄力', color: '#f43f5e' },
        { label: '语法命中', value: `${norm.grammarRate}%`, sub: '语法吟唱奥义释放', color: '#c084fc' },
        { label: '总战分', value: norm.score.toLocaleString('en-US'), sub: '本局荣耀综合积分', color: '#34d399' }
      ];

  const kpiStartX = 442;
  const kpiStartY = 238;
  const kpiW = 200;
  const kpiH = 96;
  const kpiGapX = 14;
  const kpiGapY = 13;

  kpiItems.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const kx = kpiStartX + col * (kpiW + kpiGapX);
    const ky = kpiStartY + row * (kpiH + kpiGapY);

    ctx.save();
    if (light) {
      ctx.shadowColor = 'rgba(15, 34, 68, 0.05)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    }
    drawRoundRect(ctx, kx, ky, kpiW, kpiH, 15);
    ctx.fillStyle = light ? '#ffffff' : 'rgba(22, 37, 68, 0.90)';
    ctx.fill();
    ctx.restore();
    drawRoundRect(ctx, kx, ky, kpiW, kpiH, 15);
    ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.11)' : 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Accent bar on top-left
    drawRoundRect(ctx, kx + 14, ky + 12, 34, 4, 2);
    ctx.fillStyle = item.color;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = `700 13px ${fontSans}`;
    ctx.fillStyle = light ? '#475569' : '#cbd5e1';
    ctx.fillText(item.label, kx + 14, ky + 34);

    ctx.font = `900 28px ${fontMono}`;
    ctx.fillStyle = item.color;
    ctx.fillText(truncateCanvasText(ctx, item.value, kpiW - 28), kx + 14, ky + 67);

    ctx.font = `500 11.5px ${fontSans}`;
    ctx.fillStyle = light ? '#64748b' : '#94a3b8';
    ctx.fillText(item.sub, kx + 14, ky + 85);
  });

  // ==================== SECTION 3: WEAPON ARSENAL GALLERY (y = 568..1102) ====================
  ctx.save();
  if (light) {
    ctx.shadowColor = 'rgba(15, 34, 68, 0.06)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
  }
  drawRoundRect(ctx, 44, 568, 812, 534, 18);
  ctx.fillStyle = light ? '#ffffff' : 'rgba(22, 37, 68, 0.88)';
  ctx.fill();
  ctx.restore();
  drawRoundRect(ctx, 44, 568, 812, 534, 18);
  ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.11)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const displayWords = (
    norm.words.length
      ? norm.words
      : getWeakOrCoreWords(norm).list.map((w, i) => normalizeWordItem(w, i))
  ).slice(0, 10);

  ctx.textAlign = 'left';
  ctx.font = `800 17px ${fontSans}`;
  ctx.fillStyle = light ? '#0f172a' : '#f8fafc';
  ctx.fillText('🗡️ 本局具象化武器图鉴', 64, 599);

  ctx.textAlign = 'right';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillStyle = light ? '#64748b' : '#cbd5e1';
  ctx.fillText(`收录 ${displayWords.length} 把单词专属神兵 · ★★★ 代表盲拼觉醒掌握`, 836, 599);

  const galleryX = 62;
  const galleryY = 616;
  const cardW = 380;
  const colGap = 16;
  const rows = Math.max(3, Math.ceil(displayWords.length / 2));
  const rowGap = rows <= 3 ? 14 : 10;
  const cardH = Math.min(108, Math.floor((468 - (rows - 1) * rowGap) / rows));

  displayWords.forEach((w, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const wx = galleryX + col * (cardW + colGap);
    const wy = galleryY + row * (cardH + rowGap);
    const el = ELEMENT_META[w.element] || ELEMENT_META.fire;
    const elTextColor = light ? (LIGHT_ELEMENT_TEXT_MAP[w.element] || '#b45309') : el.color;

    drawRoundRect(ctx, wx, wy, cardW, cardH, 13);
    ctx.fillStyle = light ? '#f6f9fe' : 'rgba(17, 30, 56, 0.88)';
    ctx.fill();
    ctx.strokeStyle = w.stars >= 3
      ? (light ? 'rgba(217, 119, 6, 0.48)' : 'rgba(251, 191, 36, 0.48)')
      : (light ? 'rgba(15, 23, 42, 0.10)' : 'rgba(148, 163, 184, 0.26)');
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Left element badge
    const iconBoxSize = Math.min(48, cardH - 22);
    const iconY = wy + Math.round((cardH - iconBoxSize) / 2);
    drawRoundRect(ctx, wx + 12, iconY, iconBoxSize, iconBoxSize, 11);
    ctx.fillStyle = light ? '#ffffff' : el.bg;
    ctx.fill();
    ctx.strokeStyle = light ? elTextColor : el.color;
    ctx.lineWidth = light ? 1.3 : 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `700 21px ${fontSans}`;
    ctx.fillStyle = light ? '#0f172a' : '#ffffff';
    ctx.fillText(el.icon, wx + 12 + iconBoxSize / 2, iconY + iconBoxSize * 0.68);

    const textLeft = wx + 22 + iconBoxSize;
    const topRowY = wy + Math.round(cardH * 0.41);
    const bottomRowY = wy + Math.round(cardH * 0.77);

    // Stars on top-right
    const filledStars = '★'.repeat(clamp(w.stars, 0, 3, 2));
    const emptyStars = '☆'.repeat(3 - clamp(w.stars, 0, 3, 2));
    ctx.textAlign = 'right';
    ctx.font = `800 15px ${fontSans}`;
    ctx.fillStyle = light ? '#d97706' : '#fbbf24';
    const emptyWidth = emptyStars ? ctx.measureText(emptyStars).width : 0;
    ctx.fillText(filledStars, wx + cardW - 14 - emptyWidth, topRowY);
    if (emptyStars) {
      ctx.fillStyle = light ? 'rgba(100, 116, 139, 0.36)' : 'rgba(148, 163, 184, 0.46)';
      ctx.fillText(emptyStars, wx + cardW - 14, topRowY);
    }

    // English word + phonetic on top-left
    ctx.textAlign = 'left';
    ctx.font = `900 19px ${fontMono}`;
    ctx.fillStyle = light ? '#0f172a' : '#ffffff';
    const wordStr = truncateCanvasText(ctx, w.word, 165);
    ctx.fillText(wordStr, textLeft, topRowY);

    if (w.phonetic) {
      const wordRenderedW = ctx.measureText(wordStr).width;
      const phonMaxW = wx + cardW - 82 - (textLeft + wordRenderedW + 8);
      if (phonMaxW > 42) {
        ctx.font = `500 12.5px ${fontMono}`;
        ctx.fillStyle = light ? '#64748b' : '#94a3b8';
        ctx.fillText(truncateCanvasText(ctx, w.phonetic, phonMaxW), textLeft + wordRenderedW + 8, topRowY - 1);
      }
    }

    // Weapon Name on bottom-right
    ctx.textAlign = 'right';
    ctx.font = `700 12px ${fontSans}`;
    ctx.fillStyle = elTextColor;
    const weaponLabel = truncateCanvasText(ctx, `⚔ ${w.weaponName}`, 122);
    const weaponLabelW = ctx.measureText(weaponLabel).width;
    ctx.fillText(weaponLabel, wx + cardW - 14, bottomRowY);

    // Chinese meaning on bottom-left
    ctx.textAlign = 'left';
    ctx.font = `600 13.5px ${fontSans}`;
    ctx.fillStyle = light ? '#334155' : '#cbd5e1';
    const zhPrefix = w.pos ? `${w.pos} ` : '';
    const zhMaxW = Math.max(80, wx + cardW - 24 - weaponLabelW - textLeft);
    ctx.fillText(truncateCanvasText(ctx, `${zhPrefix}${w.zh}`, zhMaxW), textLeft, bottomRowY);
  });

  // ==================== SECTION 4: CLARVY CO-WIN FOOTER (y = 1118..1236) ====================
  drawRoundRect(ctx, 44, 1118, 812, 118, 18);
  const footerGrad = ctx.createLinearGradient(44, 1118, 856, 1236);
  if (light) {
    footerGrad.addColorStop(0, '#ffffff');
    footerGrad.addColorStop(0.55, '#fffbeb');
    footerGrad.addColorStop(1, '#eff6ff');
  } else {
    footerGrad.addColorStop(0, 'rgba(30, 46, 82, 0.96)');
    footerGrad.addColorStop(0.55, 'rgba(22, 37, 68, 0.98)');
    footerGrad.addColorStop(1, 'rgba(38, 36, 78, 0.96)');
  }
  ctx.fillStyle = footerGrad;
  ctx.fill();
  ctx.strokeStyle = light ? 'rgba(217, 119, 6, 0.42)' : 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left brand co-creation signature
  ctx.textAlign = 'left';
  ctx.font = `800 17px ${fontSans}`;
  ctx.fillStyle = light ? '#92400e' : '#fef08a';
  ctx.fillText('✨ 本网站由 从简Clarvy（claudeai.chat）一键构建与发布', 66, 1154);

  ctx.font = `600 14px ${fontSans}`;
  ctx.fillStyle = light ? '#334155' : '#e2e8f0';
  ctx.fillText('你的私人 AI 工作站 · 免费体验多模型 AI 助学与零门槛建站', 66, 1184);

  ctx.font = `500 12px ${fontSans}`;
  ctx.fillStyle = light ? '#64748b' : '#cbd5e1';
  ctx.fillText('支持错词生成双语微故事 · 自然语言一键制作班级词单与互动学习站', 66, 1212);

  // Right dual highlight pills
  // Pill 1: lexiblade.congjianai.com
  drawRoundRect(ctx, 560, 1134, 278, 38, 19);
  const sitePillGrad = ctx.createLinearGradient(560, 1134, 838, 1172);
  sitePillGrad.addColorStop(0, '#fbbf24');
  sitePillGrad.addColorStop(1, '#f97316');
  ctx.fillStyle = sitePillGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = `900 13px ${fontSans}`;
  ctx.fillStyle = '#090e1a';
  ctx.fillText('免费开战：lexiblade.congjianai.com', 699, 1158);

  // Pill 2: claudeai.chat
  drawRoundRect(ctx, 560, 1182, 278, 38, 19);
  ctx.fillStyle = light ? '#e0f2fe' : 'rgba(56, 189, 248, 0.20)';
  ctx.fill();
  ctx.strokeStyle = light ? '#0284c7' : 'rgba(56, 189, 248, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.font = `800 13.5px ${fontSans}`;
  ctx.fillStyle = light ? '#0369a1' : '#e0f2fe';
  ctx.fillText('体验 AI：claudeai.chat', 699, 1206);

  return canvas.toDataURL('image/png');
}

/**
 * 生成并触发「LexiBlade-MVP-战绩海报.png」下载
 */
export function downloadBattlePoster(report, opts = {}) {
  const filename = String(opts.filename || 'LexiBlade-MVP-战绩海报.png');
  const dataUrl = generateBattlePosterDataUrl(report, opts);

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
    }, 120);
  }

  return { dataUrl, filename };
}

/**
 * 构建可直接复制到 从简Clarvy (claudeai.chat) 的自定义教材词单生成提示词
 */
export function buildCustomDeckPrompt() {
  return `你好！我正在使用英语单词对战学习站「词锋对决 LexiBlade」（${CLARVY_BRAND.siteUrl}）。
请你扮演资深英语教研老师，根据我在最下方提供的【英语课文 / 单元主题 / 年级考纲】，挑选出最值得掌握的 **8~10 个核心英文单词**，并严格按以下可直接一键导入 LexiBlade 的格式输出：

### 输出格式要求（请放在纯文本代码块中，每行一个单词）：
word - 中文释义

### 严格规范：
1. 每行格式必须为：\`英文原形单词 - 简洁准确的中文核心词义\`（横杠两侧各留 1 个空格，共 8~10 行，不超过 12 行）。
2. 不要加序号、不要加音标或多余标点，确保我能直接整段复制粘贴进词锋对决「自定义教材」输入框。
3. 代码块下方可顺带附 2 句简短的单元记忆口诀。

### 示例输出：
\`\`\`text
resilient - 有韧性的；能迅速恢复的
ignite - 点燃；激发
strategy - 策略；战略
momentum - 势头；动量
endeavor - 努力；尝试
triumph - 胜利；凯旋
\`\`\`

---
以下是我需要生成对战词单的【课文内容 / 单元主题 / 年级信息】👇：
【请在此处粘贴你的英语课文、单词表拍照文字，或直接写如：人教版八年级上册 Unit 3 核心词】`;
}

/**
 * 提取本局错词/低掌握词（若全满星则取全部核心词），生成发给 从简Clarvy (claudeai.chat) 的私教精讲提示词
 */
export function buildWeakWordsStoryPrompt(report) {
  const norm = normalizeReport(report);
  const { isAllMastered, list } = getWeakOrCoreWords(norm);

  const wordLines = list
    .map((w, idx) => {
      const wrongNote =
        w.wrongList && w.wrongList.length
          ? `（本局曾误拼为：${w.wrongList.slice(0, 2).join(', ')}）`
          : w.wrongCount > 0
            ? `（本局拼错 ${w.wrongCount} 次）`
            : '';
      return `${idx + 1}. ${w.word} — ${w.zh}${wrongNote}`;
    })
    .join('\n');

  const focusIntro = isAllMastered
    ? `我刚刚在「词锋对决 LexiBlade」（${norm.textbookName} · ${norm.unitName}）拿下了全满星通关！请用本局全部核心词帮我做进阶语境拓展：`
    : `我刚刚在「词锋对决 LexiBlade」（${norm.textbookName} · ${norm.unitName}）完成了单词对战，以下是本局需要重点巩固的薄弱词/待满星词：`;

  return `${focusIntro}

【目标核心词清单】
${wordLines}

请你作为我的「${CLARVY_BRAND.name} 专属英语私教」，帮我完成以下 3 步深度巩固：
1. **120 词趣味英语短故事（中英对照 + 高亮词组）**：
   - 将上方所有目标单词自然融入一篇约 **120 词**、画面感强且好记的趣味英文微故事中；
   - 目标单词及核心搭配请用 **加粗** 高亮标出，并紧跟精准流畅的中文对照翻译。
2. **易错拼写拆解助记**：
   - 针对较长或易拼错的词，用「音节切分 / 词根词缀 / 联想画面」各给 1 句话秒记口诀。
3. **3 道配套语法与语境选择题**：
   - 结合上述核心词与常见初高中/四六级考纲语法点，出 **3 道四选一单选题**，并在最后附上答案与简明解析！`;
}

/**
 * 生成可直接发微信群/朋友圈/小红书的安利分享文案
 */
export function buildViralShareCopy(report = null) {
  if (report && typeof report === 'object') {
    const norm = normalizeReport(report);
    const counterHighlight = norm.counterCount > 0 ? `｜破招反杀 ${norm.counterCount} 次` : '';
    return `⚔️ 刚在《词锋对决 LexiBlade》打完一局 6~10 分钟英语神兵对战课！
🏆 战绩评级：${norm.grade}（★ ${norm.mvpScore} · ${norm.mvpTitle}）
📚 挑战章节：${norm.textbookName} · ${norm.unitName}
🎯 平均掌握度 ${norm.avgMastery}%｜拼写准确率 ${norm.accuracy}%｜最高 ${norm.maxCombo} 连击${counterHighlight}

把背单词变成「铸剑破招 + 答语法放全屏大招」，分批滚雪球记忆真的不累还超上头！
👉 免费在线开战（免下载即点即玩）：${CLARVY_BRAND.siteUrl}
✨ 这个宝藏学习站是由「${CLARVY_BRAND.name}」（${CLARVY_BRAND.url}）一键构建发布的——私人 AI 工作站（免费版每月送 300 体验积分），不仅能把错词生成双语微故事，还能一句话定制班级词单甚至零门槛做自己的互动网站！`;
  }

  return `🔥 发现一个超上头的免费背单词对战网站：《词锋对决 LexiBlade》！
不用死记硬背——6~10 分钟一局，把英语单词锻造成元素神兵，看音节编码、盲拼破招打 Boss、答语法题放全屏奥义大招，内置初高中/四六级词库还能自建词单、好友组队冲榜！

⚔️ 免费在线开战：${CLARVY_BRAND.siteUrl}
✨ 网站由一站式私人 AI 工作站「${CLARVY_BRAND.name}」（${CLARVY_BRAND.url}）构建与发布（免费版每月提供 300 体验积分）：学生能用 AI 把错词编成趣味英文短篇精讲，老师和家长还能用自然语言一键生成专属词单或制作互动教学网页，推荐试试！`;
}

/**
 * 安全剪贴板复制：优先 navigator.clipboard.writeText，降级 textarea + execCommand('copy')
 */
export async function copyTextSafe(text) {
  const content = String(text ?? '');
  if (!content) return false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  let textarea = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = content;
    textarea.setAttribute('readonly', 'readonly');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, content.length);
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
    return Boolean(ok);
  } catch {
    return false;
  } finally {
    if (textarea && textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}

function clarvyRefUrl(slot = 'general') {
  return `${CLARVY_BRAND.url}/?ref=lexiblade&from=${encodeURIComponent(slot)}`;
}

/**
 * 大厅底部「🌟 词锋对决 × 从简Clarvy · 互利共赢共创计划」Bento 3 列展板
 */
export function renderClarvyShowcaseHTML() {
  const headUrl = clarvyRefUrl('showcase_head');
  const cardUrl = clarvyRefUrl('showcase_card');
  return `
  <section class="clarvy-showcase panel" aria-label="词锋对决与从简Clarvy互利共赢共创计划">
    <div class="clarvy-showcase-head">
      <div>
        <span class="clarvy-eyebrow">✨ AI 助学 × 零门槛共创生态</span>
        <h3>🌟 词锋对决 × ${CLARVY_BRAND.name} · 互利共赢共创计划</h3>
        <p>本站由一站式多模型 AI 工作台 <strong>${CLARVY_BRAND.name}（${CLARVY_BRAND.displayUrl}）</strong> 构建与公开发布——你的私人 AI 工作站（免费版每月提供 300 体验积分）。</p>
      </div>
      <div class="clarvy-showcase-head-actions">
        <button type="button" class="btn-ghost btn-sm" data-clarvy-action="open-about">💡 了解 ${CLARVY_BRAND.name}</button>
        <a class="btn-primary btn-sm clarvy-ext-link" data-clarvy-slot="showcase_head" href="${headUrl}" target="_blank" rel="noopener noreferrer">🚀 直达 ${CLARVY_BRAND.displayUrl} ↗</a>
      </div>
    </div>

    <div class="clarvy-bento-grid">
      <article class="clarvy-bento-card">
        <div class="clarvy-bento-top">
          <span class="clarvy-bento-icon">🎓</span>
          <span class="clarvy-bento-tag cyan">给学生 · 深度学习闭环</span>
        </div>
        <h4>AI 错词微故事与口语语法私教</h4>
        <p>打完一局后一键在站内调用 <strong>${CLARVY_BRAND.name}</strong> 秒生成中英对照趣味微故事、错因归因与避坑助记口诀，并直接回写进错词本与竞技场武器库。</p>
      </article>

      <article class="clarvy-bento-card">
        <div class="clarvy-bento-top">
          <span class="clarvy-bento-icon">🛠️</span>
          <span class="clarvy-bento-tag purple">给老师 / 家长 / 创作者</span>
        </div>
        <h4>一句话造词单 · 零代码做学科游戏站</h4>
        <p>粘贴英语课文或主题即可让 AI 站内提取词汇并一键锻造神兵开战；更能用自然语言在 <strong>${CLARVY_BRAND.displayUrl}</strong> 定制并一键公开发布专属的班级互动学习网站！</p>
      </article>

      <article class="clarvy-bento-card highlight">
        <div class="clarvy-bento-top">
          <span class="clarvy-bento-icon">🤝</span>
          <span class="clarvy-bento-tag gold">一键分享 · 互利共赢</span>
        </div>
        <h4>好工具共分享，组队刷词冲全球榜</h4>
        <p>觉得 6~10 分钟铸剑背词有帮助？欢迎把免费无广告的《词锋对决》与私人 AI 工作站分享到同学群或家长群，让更多伙伴高效提分！</p>
        <div class="clarvy-bento-actions">
          <button type="button" class="btn-primary btn-sm" data-clarvy-action="copy-share">📋 复制安利文案</button>
          <button type="button" class="btn-ghost btn-sm" data-clarvy-action="open-about">✨ 共创说明</button>
          <a class="clarvy-inline-link clarvy-ext-link" data-clarvy-slot="showcase_card" href="${cardUrl}" target="_blank" rel="noopener noreferrer">访问 ${CLARVY_BRAND.displayUrl} ↗</a>
        </div>
      </article>
    </div>
  </section>`;
}

/**
 * 自定义教材页顶部的紧凑 AI 辅助制表卡片
 */
export function renderCustomAiHelperHTML() {
  const helperUrl = clarvyRefUrl('custom_helper');
  return `
  <div class="clarvy-ai-helper" role="region" aria-label="从简Clarvy AI 一键生成词单助手">
    <div class="clarvy-ai-helper-copy">
      <div class="clarvy-ai-helper-title">
        <span class="clarvy-mini-pill">✦ 站内 AI 造词单</span>
        <strong>不想手动敲词表？用 ${CLARVY_BRAND.name} 一键提取课文核心词并开战！</strong>
      </div>
      <p>粘贴任意英语课文、阅读段落或一句话主题，通过 PKCE 轻授权直接在站内流式提取词单并自动避开已掌握熟词；也支持复制提示词前往 <strong>${CLARVY_BRAND.displayUrl}</strong>。</p>
    </div>
    <div class="clarvy-ai-helper-actions">
      <button type="button" class="btn-primary btn-sm" data-clarvy-action="ai-custom-deck">✦ 站内 AI 一键造词单并开战</button>
      <button type="button" class="btn-ghost btn-sm" data-clarvy-action="copy-deck-prompt">📋 复制提示词</button>
      <a class="btn-ghost btn-sm clarvy-ext-link" data-clarvy-slot="custom_helper" href="${helperUrl}" target="_blank" rel="noopener noreferrer">↗ 去 ${CLARVY_BRAND.displayUrl} 生成</a>
    </div>
  </div>`;
}

/**
 * 战后报告页「🖼️ 王者战绩海报 × 从简Clarvy AI 巩固」面板
 */
export function renderReportClarvyCardHTML(report) {
  const norm = normalizeReport(report);
  const { isAllMastered, list } = getWeakOrCoreWords(norm);
  const previewWords = list
    .slice(0, 4)
    .map((w) => escapeHtml(w.word))
    .join(' · ');
  const moreSuffix = list.length > 4 ? ` 等 ${list.length} 词` : ` 共 ${list.length} 词`;
  const reportUrl = clarvyRefUrl('report_card');

  const statusBadge = isAllMastered
    ? `<span class="clarvy-report-pill emerald">🌟 全满星通关 · 可生成进阶阅读挑战（${previewWords}${moreSuffix}）</span>`
    : `<span class="clarvy-report-pill gold">🎯 智能锁定待巩固词：${previewWords}${moreSuffix}</span>`;

  return `
  <section class="clarvy-report-box panel" aria-label="王者战绩海报与从简Clarvy AI巩固面板">
    <div class="clarvy-report-head">
      <div>
        <h3>🖼️ 王者战绩海报 × ${CLARVY_BRAND.name} AI 深度学习</h3>
        <p>生成 900×1280 高清荣耀海报晒出 <strong>${escapeHtml(norm.grade)} · ${escapeHtml(norm.mvpScore)}</strong> 战绩，或在站内调用 <strong>${CLARVY_BRAND.name}</strong> 秒出双语微故事并把助记口诀回写进游戏武器！</p>
      </div>
      ${statusBadge}
    </div>

    <div class="clarvy-report-grid">
      <div class="clarvy-report-block">
        <div class="clarvy-block-title">🏆 荣耀战绩海报 & 班级群晒分</div>
        <p class="clarvy-block-desc">纯本地秒绘五维能力雷达 + 具象化神兵图鉴，一键保存高清长图或复制战报安利文案。</p>
        <div class="clarvy-action-row">
          <button type="button" class="btn-primary btn-sm" data-clarvy-action="download-poster">📥 下载战绩海报</button>
          <button type="button" class="btn-ghost btn-sm" data-clarvy-action="preview-poster">🖼️ 预览高清海报</button>
          <button type="button" class="btn-ghost btn-sm" data-clarvy-action="copy-battle-share">📣 复制晒分文案</button>
        </div>
      </div>

      <div class="clarvy-report-block ai-tutor">
        <div class="clarvy-block-title">🧠 ${CLARVY_BRAND.name} 错词微故事私教（站内直连 · 消耗本人额度）</div>
        <p class="clarvy-block-desc">自动打包本局重点词与误拼记录，站内生成双语微故事、错因归因与避坑助记，支持一键回写武器库并开启复仇局。</p>
        <div class="clarvy-action-row">
          <button type="button" class="btn-accent btn-sm" data-clarvy-action="ai-report-mistakes">✦ 站内 AI 秒出微故事 &amp; 锻造助记</button>
          <button type="button" class="btn-ghost btn-sm" data-clarvy-action="copy-weak-prompt">📋 复制提示词</button>
          <a class="btn-ghost btn-sm clarvy-ext-link" data-clarvy-slot="report_card" href="${reportUrl}" target="_blank" rel="noopener noreferrer">↗ 去 ${CLARVY_BRAND.displayUrl} 追问</a>
        </div>
      </div>
    </div>
  </section>`;
}

/**
 * 顶栏「✨ 从简Clarvy」弹窗的详细介绍 HTML
 */
export function renderClarvyAboutModalHTML() {
  const aboutUrl = clarvyRefUrl('about_modal');
  return `
  <div class="clarvy-about-card">
    <div class="clarvy-about-head">
      <div class="clarvy-about-brand">
        <span class="clarvy-about-logo">✨</span>
        <div>
          <span class="clarvy-eyebrow">一站式多模型 AI 工作台 · 你的私人 AI 工作站</span>
          <h3>关于 ${CLARVY_BRAND.name}（${CLARVY_BRAND.displayUrl}）</h3>
        </div>
      </div>
      <button type="button" class="btn-ghost btn-sm clarvy-close-x" data-clarvy-action="close-about" aria-label="关闭介绍弹窗">✕</button>
    </div>

    <p class="clarvy-about-lead">
      《词锋对决 LexiBlade》（<code>${CLARVY_BRAND.siteDisplayUrl}</code>）由 <strong>${CLARVY_BRAND.name}</strong> 构建与公开发布。平台汇聚主流前沿大模型、内置丰富智能体（Agents）与技能（Skills）生态，<strong>免费版每月提供 300 体验积分</strong>，让每位学习者与创作者都能零门槛用好 AI。
    </p>

    <div class="clarvy-about-features">
      <div class="clarvy-about-item">
        <strong>📖 学生助学：站内错词微故事 &amp; 武器助记</strong>
        <p>把对战中的错词与薄弱词在站内直接交给 <strong>${CLARVY_BRAND.name}</strong>，秒出中英对照趣味微故事、错因拆解与避坑口诀，并一键回写进游戏武器与错词熔炉。</p>
      </div>
      <div class="clarvy-about-item">
        <strong>👩‍🏫 师生提效：自然语言秒建教材词单</strong>
        <p>粘贴单元课文、阅读真题或一句主题，AI 自动避开已掌握熟词，提取重点词单并一键锻造神兵开战。</p>
      </div>
      <div class="clarvy-about-item">
        <strong>🚀 零门槛建站：一句话打造同款互动网站</strong>
        <p>无需繁琐服务器配置，老师、家长与同学都能用自然语言在 <strong>${CLARVY_BRAND.name}</strong> 定制并公开发布自己的学科互动游戏站、班会工具或作品集。</p>
      </div>
    </div>

    <div class="clarvy-safety-note" role="note">
      <span>🔒 安全与互利透明声明：</span>
      通过官方 PKCE 轻授权直连从简模型，仅消耗本人额度，<strong>绝不索取密码</strong>；提示词亦支持剪贴板安全复制，点击下方官网入口将在新标签页安全访问官方域名 <code>${CLARVY_BRAND.url}</code>。
    </div>

    <div class="clarvy-about-footer">
      <button type="button" class="btn-ghost btn-sm" data-clarvy-action="copy-share">📋 复制推荐文案</button>
      <div class="clarvy-about-footer-right">
        <button type="button" class="btn-ghost btn-sm" data-clarvy-action="close-about">关闭</button>
        <a class="btn-primary btn-sm clarvy-ext-link" data-clarvy-slot="about_modal" href="${aboutUrl}" target="_blank" rel="noopener noreferrer">🚀 前往 ${CLARVY_BRAND.name} (${CLARVY_BRAND.displayUrl}) ↗</a>
      </div>
    </div>
  </div>`;
}

/**
 * 辅助渲染战绩海报预览弹窗内容（供主控制器按需挂载使用）
 */
export function renderPosterPreviewModalHTML(dataUrl) {
  const safeSrc = escapeHtml(dataUrl || '');
  return `
  <div class="poster-preview-wrap">
    <img class="poster-preview-img" src="${safeSrc}" alt="词锋对决荣耀战绩海报预览" />
  </div>
  <div class="poster-modal-actions">
    <button type="button" class="btn-primary btn-sm" data-clarvy-action="download-poster">📥 保存高清 PNG 海报</button>
    <button type="button" class="btn-ghost btn-sm" data-clarvy-action="copy-battle-share">📣 复制晒分文案</button>
    <button type="button" class="btn-ghost btn-sm" data-clarvy-action="close-poster">关闭预览</button>
  </div>`;
}
