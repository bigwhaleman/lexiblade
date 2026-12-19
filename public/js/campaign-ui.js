/**
 * LexiBlade V10 — Campaign Atlas Studio, Sector Navigator, 8-Stage Orbital Chart,
 * Lobby Strip & Post-Battle Stage Report UI
 * Pure native ES Module · Zero external dependencies · Strict XSS escaping
 */

import { campaignStore } from './campaign-engine.js';
import { renderWeaponSVG } from './weapons-svg.js';

const viewStateMap = new WeakMap();
let svgUidSeq = 0;

const STAGES_PER_CHAPTER_DEFAULT = 8;
const PACK_REQUEST_COOLDOWN_MS = 4000;

/* ==================== V10 Minimalist Line SVG Icons ==================== */

const ICONS = {
  compass: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><polygon points="10.4,5.6 9.1,9.1 5.6,10.4 6.9,6.9"/></svg>',
  search: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.25" cy="7.25" r="4.75"/><path d="M10.8 10.8L14 14"/></svg>',
  lock: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>',
  unlock: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.7-1.2"/></svg>',
  headphones: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 9.5V8a5.5 5.5 0 0 1 11 0v1.5"/><rect x="2" y="9" width="2.6" height="4.2" rx="1.1"/><rect x="11.4" y="9" width="2.6" height="4.2" rx="1.1"/></svg>',
  volume: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3,6 6.2,6 9.5,3.4 9.5,12.6 6.2,10 3,10"/><path d="M11.7 5.8a3.2 3.2 0 0 1 0 4.4"/><path d="M13.5 4.2a5.5 5.5 0 0 1 0 7.6"/></svg>',
  gift: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6.5" width="11" height="7" rx="1.3"/><path d="M2 6.5h12V4.8a.8.8 0 0 0-.8-.8H2.8a.8.8 0 0 0-.8.8v1.7Z"/><path d="M8 4v9.5"/><path d="M8 4c-.4-1.2-1.3-2-2.2-2-.9 0-1.4.6-1.4 1.2S5 4 8 4Z"/><path d="M8 4c.4-1.2 1.3-2 2.2-2 .9 0 1.4.6 1.4 1.2S11 4 8 4Z"/></svg>',
  award: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="6.2" r="3.8"/><path d="M5.7 9.4L4.7 14l3.3-1.6L11.3 14l-1-4.6"/></svg>',
  check: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4L6.5 11.6L12.8 4.8"/></svg>',
  arrowRight: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8h9.6"/><path d="M9.2 4.2L13 8l-3.8 3.8"/></svg>',
  refresh: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4"/><path d="M13 3.2v2.7h-2.7"/></svg>',
  map: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="2,3.5 6,2.2 10,3.8 14,2.5 14,12.5 10,13.8 6,12.2 2,13.5"/><path d="M6 2.2v10M10 3.8v10"/></svg>',
  close: '<svg class="v10-camp-ico" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanLabel(val) {
  return String(val ?? '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\u2600-\u27BF]+\s*/gu, '')
    .trim();
}

function formatNum(val) {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num).toLocaleString() : '0';
}

function clampPct(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function formatStageNum(stageIndex) {
  const idx = Math.max(1, Math.round(Number(stageIndex) || 1));
  return idx >= 100 ? String(idx) : String(idx).padStart(2, '0');
}

function renderStarsInline(stars, max = 3, extraClass = '') {
  const count = Math.max(0, Math.min(max, Math.round(Number(stars) || 0)));
  let out = `<span class="v6-stars ${extraClass}" aria-label="${count} 星（满分 ${max} 星）">`;
  for (let i = 1; i <= max; i++) {
    out += `<span class="v6-star ${i <= count ? 'is-lit' : 'is-dim'}" aria-hidden="true">★</span>`;
  }
  out += '</span>';
  return out;
}

const MODE_OPTIONS = [
  { id: 'focus', label: '6词甜点', sub: '6分钟 · 6词' },
  { id: 'standard', label: '10词完整', sub: '10分钟 · 10词' },
  { id: 'quick', label: '4词速战', sub: '3分钟 · 4词' }
];

function getWorldMonogram(world, idx) {
  const id = String(world?.textbookId || world?.id || '').toLowerCase();
  if (id.includes('pep-p') || id.includes('primary')) return 'PE';
  if (id.includes('pep-j') || id.includes('junior')) return 'JR';
  if (id.includes('pep-h') || id.includes('senior') || id.includes('high')) return 'HS';
  if (id.includes('cet4')) return 'C4';
  if (id.includes('cet6')) return 'C6';
  if (id.includes('ielts')) return 'IE';
  if (id.includes('toefl')) return 'TF';
  if (id.includes('kaoyan') || id.includes('ky')) return 'KY';
  return `0${idx + 1}`.slice(-2);
}

function getBossBadgeInfo(stage) {
  if (!stage) {
    return { tier: 'normal', tierClass: '', pillText: '', dossierTier: '区域守卫' };
  }

  let tier = stage.bossTier;
  if (!tier) {
    if (stage.isBossStage) {
      const total = stage.totalInVolume || stage.totalInWorld || 0;
      tier = (total > 0 && stage.stageIndex === total) ? 'volume' : 'mid';
    } else {
      tier = 'normal';
    }
  }

  const isCurated = !stage.volumeId || stage.volumeId === 'curated';
  if (tier === 'volume') {
    return {
      tier: 'volume',
      tierClass: 'tier-volume',
      pillText: isCurated ? '终极 Boss' : '卷终 Boss',
      dossierTier: isCurated ? '终极关底 Boss' : '分册卷终 Boss'
    };
  }
  if (tier === 'chapter') {
    return {
      tier: 'chapter',
      tierClass: 'tier-chapter',
      pillText: '章底 Boss',
      dossierTier: '航段章底 Boss'
    };
  }
  if (tier === 'mid') {
    return {
      tier: 'mid',
      tierClass: 'tier-mid',
      pillText: '卷中 Boss',
      dossierTier: '卷中守关 Boss'
    };
  }
  return {
    tier: 'normal',
    tierClass: '',
    pillText: '',
    dossierTier: '区域守卫'
  };
}

/**
 * Defensive fallback adapter for older CampaignEngine instances that may not yet
 * expose `getVolumeOverview`, `searchWorldStages`, or `isPackLoaded`.
 */
function buildChaptersFallback(stages, stagesPerChapter = STAGES_PER_CHAPTER_DEFAULT) {
  const list = Array.isArray(stages) ? stages : [];
  const totalChapters = Math.max(1, Math.ceil(list.length / stagesPerChapter));
  const chapters = [];
  for (let c = 0; c < totalChapters; c++) {
    const slice = list.slice(c * stagesPerChapter, (c + 1) * stagesPerChapter);
    if (slice.length === 0 && list.length > 0) break;
    const startStage = slice[0]?.stageIndex ?? (c * stagesPerChapter + 1);
    const endStage = slice[slice.length - 1]?.stageIndex ?? startStage;
    const clearedCount = slice.filter(s => (s.stars || 0) >= 1).length;
    const earnedStars = slice.reduce((sum, s) => sum + (s.stars || 0), 0);
    const maxStars = slice.length * 3;
    chapters.push({
      index: c,
      num: c + 1,
      label: `第 ${c + 1} 航段`,
      rangeLabel: startStage === endStage ? `${startStage}` : `${startStage}–${endStage}`,
      startStage,
      endStage,
      stagesCount: slice.length,
      clearedCount,
      earnedStars,
      maxStars,
      hasCurrent: slice.some(s => s.status === 'current'),
      isCleared: slice.length > 0 && clearedCount >= slice.length
    });
  }
  return chapters;
}

function getVolumeOverviewSafe(store, textbookId, volumeId = 'curated') {
  if (!store) return null;
  if (typeof store.getVolumeOverview === 'function') {
    const res = store.getVolumeOverview(textbookId, volumeId || 'curated');
    if (res) {
      const stagesPerChapter = res.stagesPerChapter || STAGES_PER_CHAPTER_DEFAULT;
      const stages = Array.isArray(res.stages) ? res.stages : [];
      const chapters = Array.isArray(res.chapters) && res.chapters.length > 0
        ? res.chapters
        : (res.loaded ? buildChaptersFallback(stages, stagesPerChapter) : []);
      const totalChapters = Math.max(1, res.totalChapters || chapters.length || 1);
      return {
        ...res,
        stages,
        stagesPerChapter,
        chapters,
        totalChapters,
        volumes: Array.isArray(res.volumes) ? res.volumes : [],
        milestones: Array.isArray(res.milestones) ? res.milestones : [],
        worldTotals: res.worldTotals || {
          totalStages: res.totalStages || stages.length,
          totalWords: res.totalWords || 0,
          clearedCount: res.clearedCount || 0,
          earnedStars: res.earnedStars || 0,
          maxStars: res.maxStars || 0,
          pct: res.pct || 0
        }
      };
    }
  }

  // Fallback to V6 getWorldOverview
  const ov = typeof store.getWorldOverview === 'function' ? store.getWorldOverview(textbookId) : null;
  if (!ov) return null;

  const stagesPerChapter = STAGES_PER_CHAPTER_DEFAULT;
  const rawStages = Array.isArray(ov.stages) ? ov.stages : [];
  const totalInVol = rawStages.length;
  const totalWords = rawStages.reduce(
    (sum, s) => sum + (Array.isArray(s.unit?.words) ? s.unit.words.length : 0),
    0
  );
  const stages = rawStages.map((s, idx) => {
    const stageIndex = s.stageIndex || (idx + 1);
    const chapterIndex = Number.isInteger(s.chapterIndex)
      ? s.chapterIndex
      : Math.floor((stageIndex - 1) / stagesPerChapter);
    return {
      ...s,
      volumeId: s.volumeId || 'curated',
      volumeName: s.volumeName || '精编核心星域',
      volumeBadge: s.volumeBadge || '精编核心',
      stageIndex,
      totalInVolume: s.totalInVolume || totalInVol,
      globalStageIndex: s.globalStageIndex || stageIndex,
      totalInWorld: s.totalInWorld || totalInVol,
      chapterIndex,
      chapterNum: chapterIndex + 1,
      bossTier: s.bossTier || (s.isBossStage ? (stageIndex === totalInVol ? 'volume' : 'mid') : 'normal')
    };
  });
  const chapters = buildChaptersFallback(stages, stagesPerChapter);
  const claimableCount = (ov.milestones || []).filter(m => m.claimable).length;
  const curatedVol = {
    id: 'curated',
    volumeId: 'curated',
    textbookId: ov.textbook.id,
    name: '精编核心星域',
    badge: '精编核心',
    topic: ov.world?.subtitle || '精选核心词汇与经典 Boss 试炼',
    emblem: 'CORE',
    isCurated: true,
    loaded: true,
    totalStages: ov.totalStages,
    totalWords,
    clearedCount: ov.clearedCount,
    earnedStars: ov.earnedStars,
    maxStars: ov.maxStars,
    pct: ov.pct,
    hasClaimableChest: ov.hasClaimableChest,
    claimableCount
  };

  return {
    textbook: ov.textbook,
    world: ov.world,
    volumeId: 'curated',
    volume: curatedVol,
    volumes: [curatedVol],
    loaded: true,
    stages,
    stagesPerChapter,
    totalChapters: chapters.length,
    chapters,
    earnedStars: ov.earnedStars,
    maxStars: ov.maxStars,
    clearedCount: ov.clearedCount,
    totalStages: ov.totalStages,
    totalWords,
    pct: ov.pct,
    nextStage: ov.nextStage ? (stages.find(s => s.unitId === ov.nextStage.unitId) || ov.nextStage) : null,
    milestones: ov.milestones || [],
    hasClaimableChest: !!ov.hasClaimableChest,
    freeExplore: !!ov.freeExplore,
    worldTotals: {
      totalStages: ov.totalStages,
      totalWords,
      clearedCount: ov.clearedCount,
      earnedStars: ov.earnedStars,
      maxStars: ov.maxStars,
      pct: ov.pct
    }
  };
}

function isPackLoadedSafe(store, textbookId, volOverview) {
  if (store && typeof store.isPackLoaded === 'function') {
    return !!store.isPackLoaded(textbookId);
  }
  const vols = volOverview?.volumes;
  if (Array.isArray(vols) && vols.length > 0) {
    return vols.every(v => v.loaded !== false);
  }
  return true;
}

function searchWorldStagesSafe(store, textbookId, query, limit = 24) {
  const q = String(query || '').trim();
  if (!q || !store) return [];
  if (typeof store.searchWorldStages === 'function') {
    const res = store.searchWorldStages(textbookId, q, limit);
    return Array.isArray(res) ? res : [];
  }

  // Lightweight fallback for legacy stores
  const ov = typeof store.getWorldOverview === 'function' ? store.getWorldOverview(textbookId) : null;
  if (!ov || !Array.isArray(ov.stages)) return [];
  const lower = q.toLowerCase();
  const numMatch = lower.match(/^(?:#|s|第)?(\d+)(?:关)?$/);
  const targetNum = numMatch ? Number(numMatch[1]) : null;
  const out = [];

  for (const stage of ov.stages) {
    let score = 0;
    const matchedWords = [];
    if (targetNum !== null && stage.stageIndex === targetNum) {
      score += 100;
    }
    const hay = `${stage.region || ''} ${stage.bossName || ''} ${stage.unit?.name || ''} ${stage.volumeName || ''}`.toLowerCase();
    if (hay.includes(lower)) score += 40;
    const words = Array.isArray(stage.unit?.words) ? stage.unit.words : [];
    for (const w of words) {
      const ew = String(w?.word || '').toLowerCase();
      const zh = String(w?.zh || '').toLowerCase();
      if (ew.startsWith(lower) || ew.includes(lower) || zh.includes(lower)) {
        matchedWords.push({ word: w.word, zh: w.zh || '' });
        score += ew.startsWith(lower) ? 60 : 30;
      }
    }
    if (score > 0) {
      out.push({
        stage,
        volumeId: stage.volumeId || 'curated',
        volumeName: stage.volumeName || '精编核心星域',
        volumeBadge: stage.volumeBadge || '精编核心',
        chapterIndex: Number.isInteger(stage.chapterIndex)
          ? stage.chapterIndex
          : Math.floor(((stage.stageIndex || 1) - 1) / STAGES_PER_CHAPTER_DEFAULT),
        matchedWords: matchedWords.slice(0, 5),
        matchType: matchedWords.length > 0 ? 'word' : 'stage',
        score
      });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}

/**
 * Compute windowed chapter pagination tokens (0-based indices & 'ellipsis').
 * Always includes: first, last, active +- 2, and current-frontier chapter.
 */
function buildChapterPaginationTokens(totalChapters, activeIdx, frontierIdx = -1) {
  if (totalChapters <= 1) return [0];
  const wanted = new Set([0, totalChapters - 1]);
  for (let d = -2; d <= 2; d++) {
    const idx = activeIdx + d;
    if (idx >= 0 && idx < totalChapters) wanted.add(idx);
  }
  if (Number.isInteger(frontierIdx) && frontierIdx >= 0 && frontierIdx < totalChapters) {
    wanted.add(frontierIdx);
  }

  const sorted = Array.from(wanted).sort((a, b) => a - b);
  const tokens = [];
  for (let i = 0; i < sorted.length; i++) {
    const idx = sorted[i];
    if (i > 0) {
      const prev = sorted[i - 1];
      if (idx - prev === 2) {
        tokens.push(prev + 1);
      } else if (idx - prev > 2) {
        tokens.push('ellipsis');
      }
    }
    tokens.push(idx);
  }
  return tokens;
}

/**
 * Compute normalized (xPct, yPct) layout positions & SVG viewBox height for 1..8 stages.
 */
function computeMapLayout(stages) {
  const n = stages.length;

  if (n === 0) {
    return { vbW: 1000, vbH: 340, points: [], rows: 1 };
  }

  if (n === 1) {
    return {
      vbW: 1000,
      vbH: 310,
      rows: 1,
      points: [{ xPct: 50, yPct: 50, row: 0 }]
    };
  }

  if (n === 2) {
    return {
      vbW: 1000,
      vbH: 310,
      rows: 1,
      points: [
        { xPct: 26, yPct: 54, row: 0 },
        { xPct: 74, yPct: 46, row: 0 }
      ]
    };
  }

  if (n <= 4) {
    const vbH = 340;
    const xStart = 15;
    const xEnd = 85;
    const step = (xEnd - xStart) / (n - 1);
    const waveY = [56, 41, 57, 43];
    const points = stages.map((_, idx) => ({
      xPct: Number((xStart + idx * step).toFixed(2)),
      yPct: waveY[idx % waveY.length],
      row: 0
    }));
    return { vbW: 1000, vbH, rows: 1, points };
  }

  if (n === 8) {
    return {
      vbW: 1000,
      vbH: 520,
      rows: 2,
      points: [
        // Row 1 (left -> right)
        { xPct: 14, yPct: 28, row: 0 },
        { xPct: 38, yPct: 21, row: 0 },
        { xPct: 62, yPct: 28, row: 0 },
        { xPct: 86, yPct: 23, row: 0 },
        // Row 2 (right -> left, S-curve)
        { xPct: 85, yPct: 69, row: 1 },
        { xPct: 61, yPct: 75, row: 1 },
        { xPct: 37, yPct: 68, row: 1 },
        { xPct: 14, yPct: 73, row: 1 }
      ]
    };
  }

  // Generic N >= 5 (e.g. 5, 6, 7): two-row S-curve
  const vbH = 520;
  const topCount = Math.ceil(n / 2);
  const bottomCount = n - topCount;
  const points = [];

  for (let i = 0; i < topCount; i++) {
    const ratio = topCount > 1 ? i / (topCount - 1) : 0.5;
    const xPct = 14 + ratio * 72;
    const yPct = i % 2 === 0 ? 28 : 22;
    points.push({ xPct: Number(xPct.toFixed(2)), yPct, row: 0 });
  }

  for (let j = 0; j < bottomCount; j++) {
    const ratio = bottomCount > 1 ? j / (bottomCount - 1) : 0.5;
    const xPct = 85 - ratio * 71;
    const yPct = j % 2 === 0 ? 69 : 75;
    points.push({ xPct: Number(xPct.toFixed(2)), yPct, row: 1 });
  }

  return { vbW: 1000, vbH, rows: 2, points };
}

function buildSegmentPath(p1, p2, vbW, vbH, isTwinBridge = false) {
  const x1 = (p1.xPct / 100) * vbW;
  const y1 = (p1.yPct / 100) * vbH;
  const x2 = (p2.xPct / 100) * vbW;
  const y2 = (p2.yPct / 100) * vbH;

  if (p1.row !== p2.row) {
    const bendX = Math.min(vbW - 36, Math.max(x1, x2) + 112);
    const cy1 = y1 + (y2 - y1) * 0.28;
    const cy2 = y1 + (y2 - y1) * 0.72;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${bendX.toFixed(1)} ${cy1.toFixed(1)}, ${bendX.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  if (isTwinBridge) {
    const cx1 = x1 + (x2 - x1) * 0.36;
    const cy1 = y1 - 82;
    const cx2 = x1 + (x2 - x1) * 0.64;
    const cy2 = y2 + 82;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  const dx = x2 - x1;
  const cx1 = x1 + dx * 0.45;
  const cy1 = y1;
  const cx2 = x2 - dx * 0.45;
  const cy2 = y2;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function isLightTheme() {
  return typeof document === 'undefined' || document.documentElement?.dataset?.theme !== 'dark';
}

/**
 * V10 Editorial Precision Orbital Chart SVG
 * - Light: Warm Paper micro-grid + hairline coordinates
 * - Dark: Linear Obsidian precision coordinate frame
 * - Cleared paths: Calm Emerald (#0F766E / #2DD4BF)
 * - Frontier path: Brand Indigo (#4338CA / #818CF8) with restrained flowing dash
 * - Unexplored paths: Crisp neutral dashed hairline
 */
function buildDesktopMapSVG(chapterOverview, layout) {
  const light = isLightTheme();
  const uid = `v10m-${++svgUidSeq}`;
  const { vbW, vbH, points, rows } = layout;
  const stages = chapterOverview.stages || [];
  const isTwinBridge = stages.length === 2;

  const palette = light
    ? {
        grid: 'rgba(24, 24, 27, 0.045)',
        gridDot: 'rgba(24, 24, 27, 0.14)',
        axis: 'rgba(24, 24, 27, 0.085)',
        orbit: 'rgba(24, 24, 27, 0.065)',
        cleared: '#0F766E',
        clearedGlow: 'rgba(15, 118, 110, 0.13)',
        frontier: '#4338CA',
        frontierGlow: 'rgba(67, 56, 202, 0.14)',
        unexplored: 'rgba(24, 24, 27, 0.18)',
        unexploredHalo: 'rgba(24, 24, 27, 0.04)',
        bossRing: 'rgba(180, 83, 9, 0.34)',
        currentRing: 'rgba(67, 56, 202, 0.24)',
        clearedRing: 'rgba(15, 118, 110, 0.22)'
      }
    : {
        grid: 'rgba(255, 255, 255, 0.04)',
        gridDot: 'rgba(255, 255, 255, 0.14)',
        axis: 'rgba(255, 255, 255, 0.075)',
        orbit: 'rgba(255, 255, 255, 0.055)',
        cleared: '#2DD4BF',
        clearedGlow: 'rgba(45, 212, 191, 0.14)',
        frontier: '#818CF8',
        frontierGlow: 'rgba(129, 140, 248, 0.18)',
        unexplored: 'rgba(255, 255, 255, 0.18)',
        unexploredHalo: 'rgba(255, 255, 255, 0.04)',
        bossRing: 'rgba(245, 158, 11, 0.36)',
        currentRing: 'rgba(129, 140, 248, 0.30)',
        clearedRing: 'rgba(45, 212, 191, 0.25)'
      };

  // Architectural editorial contour ellipses & mid-row axis divider
  const contoursMarkup = rows === 2
    ? `
      <ellipse cx="260" cy="134" rx="220" ry="66" fill="none" stroke="${palette.orbit}" stroke-width="1" stroke-dasharray="3 6"/>
      <ellipse cx="755" cy="130" rx="185" ry="64" fill="none" stroke="${palette.orbit}" stroke-width="1"/>
      <ellipse cx="735" cy="368" rx="215" ry="68" fill="none" stroke="${palette.orbit}" stroke-width="1" stroke-dasharray="3 6"/>
      <ellipse cx="240" cy="368" rx="195" ry="66" fill="none" stroke="${palette.orbit}" stroke-width="1"/>
      <line x1="36" y1="${Math.round(vbH * 0.5)}" x2="${vbW - 36}" y2="${Math.round(vbH * 0.5)}" stroke="${palette.axis}" stroke-width="1" stroke-dasharray="4 7"/>
    `
    : `
      <ellipse cx="265" cy="${Math.round(vbH * 0.53)}" rx="158" ry="68" fill="none" stroke="${palette.orbit}" stroke-width="1" stroke-dasharray="3 6"/>
      <ellipse cx="735" cy="${Math.round(vbH * 0.47)}" rx="164" ry="70" fill="none" stroke="${palette.orbit}" stroke-width="1"/>
    `;

  // Subtle corner calibration crosshairs
  const ticksMarkup = `
    <g stroke="${palette.gridDot}" stroke-width="1" opacity="0.7">
      <path d="M24 20h10M29 15v10"/>
      <path d="M${vbW - 34} 20h10M${vbW - 29} 15v10"/>
      <path d="M24 ${vbH - 20}h10M29 ${vbH - 25}v10"/>
      <path d="M${vbW - 34} ${vbH - 20}h10M${vbW - 29} ${vbH - 25}v10"/>
    </g>
  `;

  // Waypoint precision rings behind each stage node
  const waypointsMarkup = stages.map((stage, idx) => {
    const pt = points[idx];
    if (!pt) return '';
    const cx = ((pt.xPct / 100) * vbW).toFixed(1);
    const cy = ((pt.yPct / 100) * vbH).toFixed(1);
    const outerR = stage.isBossStage ? 44 : 36;
    const stroke = stage.isBossStage
      ? palette.bossRing
      : (stage.status === 'current'
        ? palette.currentRing
        : (stage.status === 'cleared' ? palette.clearedRing : palette.orbit));
    const dash = stage.isBossStage ? 'stroke-dasharray="3 4"' : (stage.status === 'locked' ? 'stroke-dasharray="2 5"' : '');
    return `
      <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="${stroke}" stroke-width="1.15" ${dash}/>
    `;
  }).join('');

  // Orbital trajectory segments
  const segmentsMarkup = [];
  for (let i = 0; i < stages.length - 1; i++) {
    const cur = stages[i];
    const next = stages[i + 1];
    const d = buildSegmentPath(points[i], points[i + 1], vbW, vbH, isTwinBridge);

    const isConquered = cur.status === 'cleared' && next.status === 'cleared';
    const isFrontier = cur.status === 'cleared' && next.status === 'current';

    if (isConquered) {
      segmentsMarkup.push(`
        <path d="${d}" fill="none" stroke="${palette.clearedGlow}" stroke-width="8.5" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${palette.cleared}" stroke-width="3" stroke-linecap="round"/>
      `);
    } else if (isFrontier) {
      segmentsMarkup.push(`
        <path d="${d}" fill="none" stroke="${palette.frontierGlow}" stroke-width="9" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${palette.frontier}" stroke-width="3" stroke-linecap="round" stroke-dasharray="9 7" class="v6-map-path-flow"/>
      `);
    } else {
      segmentsMarkup.push(`
        <path d="${d}" fill="none" stroke="${palette.unexploredHalo}" stroke-width="5.5" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${palette.unexplored}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="5 7"/>
      `);
    }
  }

  return `
    <svg class="v6-map-svg" viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="${uid}-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${palette.grid}" stroke-width="1"/>
          <circle cx="0" cy="0" r="1" fill="${palette.gridDot}" opacity="0.42"/>
        </pattern>
      </defs>

      <rect x="0" y="0" width="${vbW}" height="${vbH}" fill="url(#${uid}-grid)"/>
      ${ticksMarkup}
      ${contoursMarkup}
      ${waypointsMarkup}
      ${segmentsMarkup.join('')}
    </svg>
  `;
}

function getDistinctChapters(stages) {
  const seen = [];
  stages.forEach(s => {
    if (s.chapter && !seen.includes(s.chapter)) {
      seen.push(s.chapter);
    }
  });
  return seen;
}

function buildDesktopMapStageHtml(chapterOverview, selectedUnitId) {
  const stages = chapterOverview.stages || [];
  const layout = computeMapLayout(stages);
  const chapters = getDistinctChapters(stages);

  const chapterRibbons = [];
  if (layout.rows === 2 && chapters.length >= 2) {
    chapterRibbons.push(`<div class="v6-map-chapter-tag is-top">${escapeHtml(chapters[0])}</div>`);
    chapterRibbons.push(`<div class="v6-map-chapter-tag is-mid">${escapeHtml(chapters[1])}</div>`);
  } else if (chapters.length >= 1) {
    chapterRibbons.push(`<div class="v6-map-chapter-tag is-top">${escapeHtml(chapters[0])}</div>`);
  }

  const nodesHtml = stages.map((stage, idx) => {
    const pt = layout.points[idx] || { xPct: 50, yPct: 50 };
    const isSelected = stage.unitId === selectedUnitId;
    const isLockedVisual = stage.status === 'locked' && !stage.freeAccess;
    const isFreeBypass = stage.status === 'locked' && stage.freeAccess;
    const stageNum = formatStageNum(stage.stageIndex);
    const bossInfo = getBossBadgeInfo(stage);

    const classes = [
      'v6-map-node',
      `status-${stage.status}`,
      stage.isBossStage ? 'is-boss' : '',
      bossInfo.tierClass || '',
      isSelected ? 'is-selected' : '',
      isFreeBypass ? 'is-free-open' : ''
    ].filter(Boolean).join(' ');

    return `
      <button
        type="button"
        class="${classes}"
        style="left:${pt.xPct}%;top:${pt.yPct}%;"
        data-camp-stage="${escapeHtml(stage.unitId)}"
        aria-pressed="${isSelected ? 'true' : 'false'}"
        title="${escapeHtml(`${stage.stageTag} · ${stage.region} · Boss ${stage.bossName}`)}"
      >
        ${stage.isBossStage && bossInfo.pillText ? `<span class="v6-map-boss-pill ${bossInfo.tierClass}">${escapeHtml(bossInfo.pillText)}</span>` : ''}
        <span class="v6-map-node-crest">
          <span class="v6-map-node-emoji" aria-hidden="true">${escapeHtml(stage.bossEmoji)}</span>
          <span class="v6-map-node-num">${escapeHtml(stageNum)}</span>
          ${isLockedVisual ? `<span class="v6-map-lock-badge" aria-label="未解锁">${ICONS.lock}</span>` : ''}
          ${isFreeBypass ? `<span class="v6-map-free-badge" aria-label="自由选关可战">${ICONS.unlock}</span>` : ''}
          ${stage.dictationCleared ? `<span class="v6-map-dict-badge" title="听音盲拼已通关">${ICONS.headphones}</span>` : ''}
        </span>
        <span class="v6-map-node-caption">
          <span class="v6-map-node-region">${escapeHtml(stage.region)}</span>
          ${renderStarsInline(stage.stars, 3, 'v6-node-stars')}
        </span>
      </button>
    `;
  }).join('');

  const aspectClass = layout.rows === 2 ? 'is-two-row' : 'is-single-row';

  return `
    <div class="v6-map-canvas-desktop ${aspectClass}">
      ${buildDesktopMapSVG(chapterOverview, layout)}
      ${chapterRibbons.join('')}
      <div class="v6-map-nodes-layer">
        ${nodesHtml}
      </div>
    </div>
  `;
}

function buildMobileTrailHtml(chapterOverview, selectedUnitId) {
  const stages = chapterOverview.stages || [];
  let lastChapter = '';
  const itemsHtml = stages.map((stage, idx) => {
    const isSelected = stage.unitId === selectedUnitId;
    const isLockedVisual = stage.status === 'locked' && !stage.freeAccess;
    const isFreeBypass = stage.status === 'locked' && stage.freeAccess;
    const stageNum = formatStageNum(stage.stageIndex);
    const bossInfo = getBossBadgeInfo(stage);
    const showChapterHeader = stage.chapter && stage.chapter !== lastChapter;
    if (showChapterHeader) lastChapter = stage.chapter;

    const statusLabel = stage.status === 'cleared'
      ? `${stage.stars}★ 已通`
      : (stage.status === 'current'
        ? '当前主线'
        : (isFreeBypass ? '自由可战' : '未解锁'));

    const classes = [
      'v6-map-mobile-card',
      `status-${stage.status}`,
      stage.isBossStage ? 'is-boss' : '',
      bossInfo.tierClass || '',
      isSelected ? 'is-selected' : '',
      isFreeBypass ? 'is-free-open' : ''
    ].filter(Boolean).join(' ');

    const hasNext = idx < stages.length - 1;
    const connectorLit = stage.status === 'cleared';

    return `
      ${showChapterHeader ? `<div class="v6-map-mobile-chapter">${escapeHtml(stage.chapter)}</div>` : ''}
      <div class="v6-map-mobile-row ${hasNext ? 'has-next' : ''} ${connectorLit ? 'is-lit' : ''}">
        <div class="v6-map-mobile-spine" aria-hidden="true">
          <span class="v6-map-mobile-dot status-${stage.status}">${escapeHtml(stageNum)}</span>
        </div>
        <button
          type="button"
          class="${classes}"
          data-camp-stage="${escapeHtml(stage.unitId)}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          <span class="v6-mm-crest">
            <span aria-hidden="true">${escapeHtml(stage.bossEmoji)}</span>
            ${isLockedVisual ? `<span class="v6-mm-lock">${ICONS.lock}</span>` : ''}
          </span>
          <span class="v6-mm-body">
            <span class="v6-mm-top">
              <strong class="v6-mm-region">${escapeHtml(stage.region)}</strong>
              <span class="v6-mm-tag ${bossInfo.tierClass}">${escapeHtml(stage.stageTag)}</span>
            </span>
            <span class="v6-mm-sub">Boss ${escapeHtml(stage.bossName)}${stage.unit?.name ? ` · ${escapeHtml(stage.unit.name)}` : ''}</span>
          </span>
          <span class="v6-mm-right">
            ${renderStarsInline(stage.stars, 3, 'v6-mm-stars')}
            <span class="v6-mm-pill status-${stage.status} ${isFreeBypass ? 'is-free' : ''}">${escapeHtml(statusLabel)}</span>
          </span>
        </button>
      </div>
    `;
  }).join('');

  return `<div class="v6-map-mobile-trail">${itemsHtml}</div>`;
}

function buildUnloadedMapHtml(volOverview) {
  const volName = cleanLabel(volOverview?.volume?.name || '官方分册星域');
  const totalStages = volOverview?.totalStages || 0;
  const totalWords = volOverview?.totalWords || 0;
  return `
    <div class="v7-map-loading-box" role="status" aria-live="polite">
      <div class="v7-map-spinner" aria-hidden="true"></div>
      <h4>正在载入「${escapeHtml(volName)}」分册</h4>
      <p>按需加载官方词库（共 ${formatNum(totalStages)} 关 · ${formatNum(totalWords)} 词），首次加载完成后本地秒开。</p>
      <div class="v10-camp-loading-actions">
        <button type="button" class="v6-camp-btn v10-camp-btn-primary" data-camp-action="retry-load-pack">
          ${ICONS.refresh}<span>重新载入</span>
        </button>
        <button type="button" class="v6-camp-btn v6-camp-btn-ghost" data-camp-volume="curated">
          <span>返回精编核心</span>
        </button>
      </div>
    </div>
  `;
}

function buildDossierHtml(volOverview, stage, activeMode, activeDictation) {
  if (!volOverview?.loaded) {
    const volName = cleanLabel(volOverview?.volume?.name || '官方分册星域');
    return `
      <aside class="v6-stage-dossier is-empty">
        <div class="v7-map-loading-box">
          <div class="v7-map-spinner" aria-hidden="true"></div>
          <h4>战情卷宗同步中</h4>
          <p>「${escapeHtml(volName)}」载入完成后，将展示关卡 Boss、三星条件与本关词表。</p>
        </div>
      </aside>
    `;
  }

  if (!stage) {
    return `<aside class="v6-stage-dossier is-empty"><p>请选择航线图中的任意关卡节点查看战情卷宗。</p></aside>`;
  }

  const words = Array.isArray(stage.unit?.words) ? stage.unit.words : [];
  const totalWordsInUnit = words.length;
  const canLaunch = stage.unlocked || stage.freeAccess;
  const bossInfo = getBossBadgeInfo(stage);
  const bossTierLabel = bossInfo.dossierTier;
  const volumeBadgeText = cleanLabel(stage.volumeBadge || volOverview?.volume?.badge || stage.volumeName || '');

  const modeSpec = MODE_OPTIONS.find(m => m.id === activeMode) || MODE_OPTIONS[0];
  const modeWordCount = activeMode === 'standard' ? Math.min(10, totalWordsInUnit || 10)
    : (activeMode === 'quick' ? Math.min(4, totalWordsInUnit || 4) : Math.min(6, totalWordsInUnit || 6));

  const minForged1 = Math.min(4, modeWordCount);
  const minForged2 = Math.ceil(modeWordCount * 0.8);
  const minForged3 = modeWordCount;

  const hasRecord = stage.stars > 0 || stage.attempts > 0;

  const recordHtml = hasRecord
    ? `
      <div class="v6-dossier-stats">
        <div class="v6-dstat">
          <span>最佳星级</span>
          <strong>${renderStarsInline(stage.stars, 3, 'v6-dstat-stars')}</strong>
        </div>
        <div class="v6-dstat">
          <span>最高评级</span>
          <strong class="v6-hl-gold">${escapeHtml(stage.bestGrade || '-')}</strong>
        </div>
        <div class="v6-dstat">
          <span>最高战分</span>
          <strong>${stage.bestScore > 0 ? formatNum(stage.bestScore) : '迁移'}</strong>
        </div>
        <div class="v6-dstat">
          <span>掌握 / 准确</span>
          <strong class="v6-hl-cyan">${Math.round(Number(stage.bestMastery) || 0)}% / ${Math.round(Number(stage.bestAccuracy) || 0)}%</strong>
        </div>
      </div>
      ${stage.dictationCleared ? `<div class="v6-dossier-dict-crown">${ICONS.headphones}<span>已达成听音盲拼通关认证</span></div>` : ''}
    `
    : `
      <div class="v6-dossier-virgin">
        <span>尚未出征本关</span>
        <small>首通即可斩获星级、解锁本分册下一关航路并计入星级里程碑</small>
      </div>
    `;

  const criteriaHtml = `
    <div class="v6-dossier-criteria">
      <div class="v6-dc-row ${stage.stars >= 1 ? 'is-met' : ''}">
        <span class="v6-dc-star">★1</span>
        <span>锻造 ≥ ${minForged1} 词且掌握度 ≥ 50%（或击败 Boss）</span>
        <span class="v6-dc-mark">${stage.stars >= 1 ? ICONS.check : '○'}</span>
      </div>
      <div class="v6-dc-row ${stage.stars >= 2 ? 'is-met' : ''}">
        <span class="v6-dc-star">★2</span>
        <span>锻造 ≥ ${minForged2} 词 · 掌握度 ≥ 72% · 准确率 ≥ 75%</span>
        <span class="v6-dc-mark">${stage.stars >= 2 ? ICONS.check : '○'}</span>
      </div>
      <div class="v6-dc-row ${stage.stars >= 3 ? 'is-met' : ''}">
        <span class="v6-dc-star">★3</span>
        <span>全词锻造 (${minForged3} 词) · 掌握度 ≥ 85% · 准确率 ≥ 86%</span>
        <span class="v6-dc-mark">${stage.stars >= 3 ? ICONS.check : '○'}</span>
      </div>
    </div>
  `;

  const wordsHtml = words.map((w, idx) => {
    const svgHtml = renderWeaponSVG(w.weaponType || 'blade', w.element || 'fire', {
      size: 28,
      uid: `v6dw-${stage.unitId}-${idx}-${++svgUidSeq}`
    });
    return `
      <button
        type="button"
        class="v6-dossier-word-card"
        data-camp-speak="${escapeHtml(w.word)}"
        title="点击试听 ${escapeHtml(w.word)} 发音${w.weaponName ? ` · ${escapeHtml(w.weaponName)}` : ''}"
      >
        <span class="v6-dw-icon" aria-hidden="true">${svgHtml}</span>
        <span class="v6-dw-body">
          <span class="v6-dw-top">
            <strong class="v6-dw-word">${escapeHtml(w.word)}</strong>
            <span class="v6-dw-spk" aria-hidden="true">${ICONS.volume}</span>
          </span>
          <span class="v6-dw-phonetic">${escapeHtml(w.phonetic || w.syllables || '')}</span>
          <span class="v6-dw-zh">${escapeHtml(w.zh || '')}</span>
        </span>
      </button>
    `;
  }).join('');

  const modePillsHtml = MODE_OPTIONS.map(m => `
    <button
      type="button"
      class="v6-dossier-mode-btn ${activeMode === m.id ? 'is-active' : ''}"
      data-camp-mode="${m.id}"
    >
      <strong>${escapeHtml(m.label)}</strong>
      <small>${escapeHtml(m.sub)}</small>
    </button>
  `).join('');

  let ctaHtml = '';
  if (canLaunch) {
    const ctaText = stage.stars === 0
      ? `出征挑战本关 · ${modeSpec.sub}`
      : (stage.stars < 3 ? `再战冲刺三星 · ${modeSpec.sub}` : `卫冕复训本关 · ${modeSpec.sub}`);
    ctaHtml = `
      <button type="button" class="v6-camp-btn v6-camp-btn-launch v10-camp-btn-primary" data-camp-action="start-stage">
        <span>${escapeHtml(ctaText)}</span>
        ${ICONS.arrowRight}
      </button>
      ${stage.status === 'locked' && stage.freeAccess
        ? `<div class="v6-dossier-free-hint">${ICONS.unlock}<span>当前已开启自由选关，可直接跨关出征并记录星级</span></div>`
        : ''}
    `;
  } else {
    const prevStageNum = Math.max(1, (stage.stageIndex || 2) - 1);
    ctaHtml = `
      <button type="button" class="v6-camp-btn v6-camp-btn-launch v10-camp-btn-primary" disabled>
        ${ICONS.lock}<span>需先通关本分册第 ${prevStageNum} 关解锁</span>
      </button>
      <div class="v6-dossier-locked-actions">
        ${volOverview.nextStage && volOverview.nextStage.unitId !== stage.unitId
          ? `<button type="button" class="v6-camp-btn v6-camp-btn-cyan" data-camp-action="jump-recommended">${ICONS.compass}<span>前往当前推荐关</span></button>`
          : ''}
        <button type="button" class="v6-camp-btn v6-camp-btn-ghost" data-camp-action="unlock-free-explore">
          ${ICONS.unlock}<span>开启自由选关直达</span>
        </button>
      </div>
    `;
  }

  return `
    <aside class="v6-stage-dossier ${stage.isBossStage ? 'is-boss-stage' : ''}">
      <div class="v6-dossier-head">
        <div class="v6-dossier-badges">
          ${volumeBadgeText ? `<span class="v7-banner-scope-pill">${escapeHtml(volumeBadgeText)}</span>` : ''}
          <span class="v6-dossier-chapter">${escapeHtml(stage.chapter)}</span>
          <span class="v6-dossier-stagetag ${stage.isBossStage ? 'is-boss' : ''} ${bossInfo.tierClass}">${escapeHtml(stage.stageTag)}</span>
        </div>
        <h3 class="v6-dossier-title">${escapeHtml(stage.region)}</h3>
        <div class="v6-dossier-unit-name">${escapeHtml(stage.unit?.name || '')}</div>
        ${stage.unit?.topic ? `<div class="v6-dossier-topic">${escapeHtml(stage.unit.topic)}</div>` : ''}
      </div>

      <div class="v6-dossier-boss-card ${stage.isBossStage ? 'is-boss' : ''}">
        <div class="v6-dossier-boss-avatar" aria-hidden="true">${escapeHtml(stage.bossEmoji)}</div>
        <div class="v6-dossier-boss-copy">
          <div class="v6-dossier-boss-tier">${escapeHtml(bossTierLabel)}</div>
          <strong class="v6-dossier-boss-name">${escapeHtml(stage.bossName)}</strong>
          <p class="v6-dossier-boss-title">${escapeHtml(stage.bossTitle)}</p>
        </div>
      </div>

      ${recordHtml}
      ${criteriaHtml}

      <div class="v6-dossier-section">
        <div class="v6-dossier-sec-head">
          <h4>本关词表预览 · ${totalWordsInUnit} 词</h4>
          <span>点击试听发音</span>
        </div>
        <div class="v6-dossier-words">
          ${wordsHtml}
        </div>
      </div>

      <div class="v6-dossier-launch-box">
        <div class="v6-dossier-mode-row" role="group" aria-label="选择本关出战容量">
          ${modePillsHtml}
        </div>
        <label class="v6-dossier-dict-toggle ${activeDictation ? 'is-on' : ''}">
          <input type="checkbox" data-camp-action="toggle-dictation" ${activeDictation ? 'checked' : ''} />
          <span class="v6-dict-copy">
            <strong>${ICONS.headphones}<span>听音盲拼模式</span></strong>
            <small>隐去释义与拼写，凭纯发音拼斩赢取听音认证</small>
          </span>
        </label>
        ${ctaHtml}
      </div>
    </aside>
  `;
}

function buildSearchDropdownHtml(query, results, officialLoaded) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return '';

  const headNote = !officialLoaded
    ? '官方扩展分册载入中…'
    : '点击任意关卡直达';

  if (!Array.isArray(results) || results.length === 0) {
    return `
      <div class="v7-map-search-head">
        <span>搜词跳关：「${escapeHtml(trimmed)}」</span>
        <span>${escapeHtml(headNote)}</span>
      </div>
      <div class="v7-map-search-empty">
        ${!officialLoaded
          ? '正在载入本教材官方扩展分册词库，完成后自动刷新全量匹配结果…'
          : `未找到与「${escapeHtml(trimmed)}」匹配的单词、释义、地名或关号`}
      </div>
    `;
  }

  const itemsHtml = results.map(item => {
    const st = item?.stage;
    if (!st) return '';
    const volId = item.volumeId || st.volumeId || 'curated';
    const volBadge = cleanLabel(item.volumeBadge || item.volumeName || st.volumeBadge || '精编核心');
    const chapIdx = Number.isInteger(item.chapterIndex)
      ? item.chapterIndex
      : (Number.isInteger(st.chapterIndex) ? st.chapterIndex : Math.floor(((st.stageIndex || 1) - 1) / STAGES_PER_CHAPTER_DEFAULT));
    const matchedWords = Array.isArray(item.matchedWords) ? item.matchedWords.slice(0, 5) : [];
    const wordsMarkup = matchedWords.length > 0
      ? `<span class="v7-msi-words">${matchedWords.map(w => {
          const wordStr = typeof w === 'string' ? w : (w?.word || '');
          const zhStr = typeof w === 'object' && w?.zh ? w.zh : '';
          return `<span><strong>${escapeHtml(wordStr)}</strong>${zhStr ? escapeHtml(zhStr) : ''}</span>`;
        }).join('')}</span>`
      : '';

    return `
      <button
        type="button"
        class="v7-map-search-item"
        data-camp-search-jump="${escapeHtml(st.unitId)}"
        data-camp-search-volume="${escapeHtml(volId)}"
        data-camp-search-chapter="${chapIdx}"
      >
        <span class="v7-msi-top">
          <span class="v7-msi-badge">${escapeHtml(volBadge)}</span>
          <strong class="v7-msi-title">${escapeHtml(st.stageTag)} · ${escapeHtml(st.region)}</strong>
          ${renderStarsInline(st.stars, 3, 'v6-node-stars')}
        </span>
        <span class="v7-msi-sub">Boss ${escapeHtml(st.bossEmoji)} ${escapeHtml(st.bossName)}${st.unit?.name ? ` · ${escapeHtml(st.unit.name)}` : ''}</span>
        ${wordsMarkup}
      </button>
    `;
  }).join('');

  return `
    <div class="v7-map-search-head">
      <span>匹配 ${results.length} 个关卡</span>
      <span>${escapeHtml(headNote)}</span>
    </div>
    <div class="v7-map-search-list">
      ${itemsHtml}
    </div>
  `;
}

/**
 * 1. Render the full Campaign Atlas Studio inside `#view-campaign`.
 */
export function renderCampaignView(containerEl, opts = {}) {
  if (!containerEl) return null;

  const store = opts.store || campaignStore;
  const summaries = store.getAllWorldsSummary();

  if (!Array.isArray(summaries) || summaries.length === 0) {
    containerEl.innerHTML = `
      <div class="v6-camp-empty">
        <h3>闯关地图尚未加载教材</h3>
        <p>请先通过 <code>campaignStore.init({ textbooks })</code> 登记教材词库。</p>
      </div>
    `;
    return null;
  }

  // Preserve search focus if re-rendered while user is searching (e.g. pack finished loading)
  let prevSearchFocus = false;
  let prevSearchSelection = null;
  try {
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    if (activeEl && containerEl.contains(activeEl) && activeEl.hasAttribute('data-camp-search')) {
      prevSearchFocus = true;
      prevSearchSelection = [activeEl.selectionStart, activeEl.selectionEnd];
    }
  } catch (_) {}

  const prevState = viewStateMap.get(containerEl) || {};
  const packRequestedAt = { ...(prevState.packRequestedAt || {}) };
  const validWorldIds = new Set(summaries.map(s => s.textbookId));

  const selectedTextbookId = (opts.selectedTextbookId && validWorldIds.has(opts.selectedTextbookId))
    ? opts.selectedTextbookId
    : ((prevState.selectedTextbookId && validWorldIds.has(prevState.selectedTextbookId))
      ? prevState.selectedTextbookId
      : summaries[0].textbookId);

  // Locate stage if opts.selectedUnitId is provided and known to engine
  const matchedStage = (opts.selectedUnitId && typeof store.getStage === 'function')
    ? store.getStage(selectedTextbookId, opts.selectedUnitId)
    : null;

  const isFallbackCuratedMismatch = Boolean(
    opts.selectedVolumeId
    && opts.selectedVolumeId !== 'curated'
    && matchedStage
    && (matchedStage.volumeId || 'curated') === 'curated'
  );

  // Resolve target volumeId
  let requestedVolumeId = '';
  if (matchedStage && !isFallbackCuratedMismatch) {
    requestedVolumeId = matchedStage.volumeId || 'curated';
  } else if (opts.selectedVolumeId) {
    requestedVolumeId = opts.selectedVolumeId;
  } else if (opts.selectedUnitId && typeof store.getVolumeList === 'function') {
    const vols = store.getVolumeList(selectedTextbookId) || [];
    const inferred = vols.find(v => !v.isCurated && String(opts.selectedUnitId).startsWith(`${v.volumeId}-u`));
    if (inferred) {
      requestedVolumeId = inferred.volumeId;
    }
  }

  if (!requestedVolumeId) {
    requestedVolumeId = (prevState.selectedTextbookId === selectedTextbookId && prevState.selectedVolumeId)
      ? prevState.selectedVolumeId
      : 'curated';
  }

  const volOverview = getVolumeOverviewSafe(store, selectedTextbookId, requestedVolumeId);
  if (!volOverview) {
    containerEl.innerHTML = `
      <div class="v6-camp-empty">
        <h3>闯关地图数据暂不可用</h3>
        <p>请刷新页面或重新选择教材。</p>
      </div>
    `;
    return null;
  }

  const resolvedVolumeId = volOverview.volumeId || 'curated';
  const volumes = volOverview.volumes || [];
  const worldTotals = volOverview.worldTotals || {
    totalStages: volOverview.totalStages,
    totalWords: volOverview.totalWords || 0,
    clearedCount: volOverview.clearedCount,
    earnedStars: volOverview.earnedStars,
    maxStars: volOverview.maxStars,
    pct: volOverview.pct
  };
  const stagesPerChapter = volOverview.stagesPerChapter || STAGES_PER_CHAPTER_DEFAULT;
  const officialLoaded = isPackLoadedSafe(store, selectedTextbookId, volOverview);

  // Trigger onEnsurePack once (throttled) when an unloaded official volume is active
  if (volOverview.loaded) {
    if (officialLoaded) delete packRequestedAt[selectedTextbookId];
  } else if (typeof opts.onEnsurePack === 'function' && !opts.isLoadingPack) {
    const now = Date.now();
    const lastReq = Number(packRequestedAt[selectedTextbookId]) || 0;
    if (now - lastReq > PACK_REQUEST_COOLDOWN_MS) {
      packRequestedAt[selectedTextbookId] = now;
      setTimeout(() => {
        opts.onEnsurePack?.(selectedTextbookId);
      }, 0);
    }
  }

  // Resolve selectedUnitId & activeChapterIndex inside the active volume
  const validUnitIds = new Set(volOverview.stages.map(s => s.unitId));
  let selectedUnitId = '';
  if (volOverview.loaded) {
    if (opts.selectedUnitId && validUnitIds.has(opts.selectedUnitId)) {
      selectedUnitId = opts.selectedUnitId;
    } else if (
      prevState.selectedTextbookId === selectedTextbookId
      && prevState.selectedVolumeId === resolvedVolumeId
      && prevState.selectedUnitId
      && validUnitIds.has(prevState.selectedUnitId)
    ) {
      selectedUnitId = prevState.selectedUnitId;
    } else {
      selectedUnitId = volOverview.nextStage?.unitId || volOverview.stages[0]?.unitId || '';
    }
  }

  let selectedStage = volOverview.loaded
    ? (volOverview.stages.find(s => s.unitId === selectedUnitId) || volOverview.stages[0] || null)
    : null;

  const totalChapters = volOverview.loaded ? Math.max(1, volOverview.totalChapters || 1) : 1;
  let activeChapterIndex = 0;

  if (volOverview.loaded) {
    if (Number.isInteger(opts.selectedChapterIndex) && opts.selectedChapterIndex >= 0 && opts.selectedChapterIndex < totalChapters) {
      activeChapterIndex = opts.selectedChapterIndex;
    } else if (opts.selectedUnitId && validUnitIds.has(opts.selectedUnitId) && selectedStage) {
      activeChapterIndex = Number.isInteger(selectedStage.chapterIndex)
        ? selectedStage.chapterIndex
        : Math.floor(((selectedStage.stageIndex || 1) - 1) / stagesPerChapter);
    } else if (
      prevState.selectedTextbookId === selectedTextbookId
      && prevState.selectedVolumeId === resolvedVolumeId
      && Number.isInteger(prevState.selectedChapterIndex)
      && prevState.selectedChapterIndex >= 0
      && prevState.selectedChapterIndex < totalChapters
    ) {
      activeChapterIndex = prevState.selectedChapterIndex;
    } else if (selectedStage) {
      activeChapterIndex = Number.isInteger(selectedStage.chapterIndex)
        ? selectedStage.chapterIndex
        : Math.floor(((selectedStage.stageIndex || 1) - 1) / stagesPerChapter);
    }
    activeChapterIndex = Math.max(0, Math.min(totalChapters - 1, activeChapterIndex));
  }

  // Slice ONLY the 1..8 stages of the active chapter for SVG + mobile rendering
  const chapterStages = volOverview.loaded
    ? volOverview.stages.slice(activeChapterIndex * stagesPerChapter, (activeChapterIndex + 1) * stagesPerChapter)
    : [];

  // Keep dossier synced with visible chapter if caller only changed chapter without specifying a unit
  if (
    volOverview.loaded
    && chapterStages.length > 0
    && (!selectedStage || !chapterStages.some(s => s.unitId === selectedStage.unitId))
    && !(opts.selectedUnitId && validUnitIds.has(opts.selectedUnitId))
  ) {
    selectedStage = chapterStages.find(s => s.status === 'current') || chapterStages[0];
    selectedUnitId = selectedStage?.unitId || '';
  }

  const activeMode = opts.mode || prevState.mode || 'focus';
  const activeDictation = typeof opts.dictationMode === 'boolean'
    ? opts.dictationMode
    : !!prevState.dictationMode;
  const toastMessage = opts._toastMessage || '';
  const initialSearchQuery = typeof opts._searchQuery === 'string'
    ? opts._searchQuery
    : (prevState.selectedTextbookId === selectedTextbookId ? (prevState.searchQuery || '') : '');

  const nextState = {
    selectedTextbookId,
    selectedVolumeId: resolvedVolumeId,
    selectedUnitId,
    selectedChapterIndex: activeChapterIndex,
    mode: activeMode,
    dictationMode: activeDictation,
    searchQuery: initialSearchQuery,
    packRequestedAt
  };
  viewStateMap.set(containerEl, nextState);

  const globalProgress = store.getGlobalProgress();
  const currentVolName = cleanLabel(volOverview.volume?.name || '精编核心星域');
  const freeExplore = !!volOverview.freeExplore;
  const volPct = clampPct(volOverview.pct);
  const worldStarPct = clampPct(worldTotals.pct);
  const worldClearPct = worldTotals.totalStages > 0
    ? clampPct((worldTotals.clearedCount / worldTotals.totalStages) * 100)
    : 0;
  const milestonesList = volOverview.milestones || [];
  const claimableInVol = milestonesList.filter(m => m.claimable).length;
  const claimedInVol = milestonesList.filter(m => m.claimed).length;
  const claimedBadges = Array.isArray(globalProgress.claimedBadges) ? globalProgress.claimedBadges : [];

  // 1. Top 6 Textbook World Switcher Pills
  const worldsHtml = summaries.map((w, idx) => {
    const isActive = w.textbookId === selectedTextbookId;
    const pct = clampPct(w.pct);
    const mono = getWorldMonogram(w, idx);
    return `
      <button
        type="button"
        class="v6-camp-world-tab ${isActive ? 'is-active' : ''} ${w.hasClaimableChest ? 'has-chest' : ''}"
        data-camp-world="${escapeHtml(w.textbookId)}"
        aria-pressed="${isActive ? 'true' : 'false'}"
      >
        <div class="v6-wt-top">
          <span class="v6-wt-emblem" aria-hidden="true">${escapeHtml(mono)}</span>
          <span class="v6-wt-meta">
            <strong class="v6-wt-name">${escapeHtml(cleanLabel(w.name))}</strong>
            <span class="v6-wt-counts">${formatNum(w.totalStages)}关 · ${formatNum(w.totalWords)}词</span>
          </span>
          ${w.hasClaimableChest ? `<span class="v6-wt-chest-dot" title="有 ${w.claimableCount || 1} 个里程碑宝箱可领取" aria-label="有宝箱可领"></span>` : ''}
        </div>
        <div class="v6-wt-bar-row">
          <span class="v6-wt-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
          <span class="v6-wt-stars">★ ${formatNum(w.earnedStars)}/${formatNum(w.maxStars)}</span>
        </div>
      </button>
    `;
  }).join('');

  // 2. Sector / Volume Selection Strip (.v7-sector-tabs)
  const sectorTabsHtml = volumes.map(vol => {
    const volId = vol.volumeId || vol.id;
    const isActive = volId === resolvedVolumeId;
    const isLoaded = vol.loaded !== false;
    const pct = clampPct(vol.pct);
    const volDisplayName = cleanLabel(vol.name);
    const classes = [
      'v7-sector-tab',
      isActive ? 'is-active' : '',
      vol.isCurated ? 'is-curated' : '',
      vol.hasClaimableChest ? 'has-chest' : '',
      !isLoaded ? 'is-unloaded' : ''
    ].filter(Boolean).join(' ');

    return `
      <button
        type="button"
        role="tab"
        class="${classes}"
        data-camp-volume="${escapeHtml(volId)}"
        aria-selected="${isActive ? 'true' : 'false'}"
        title="${escapeHtml(`${volDisplayName}${vol.topic ? ` · ${vol.topic}` : ''}（${formatNum(vol.totalStages)}关 · ${formatNum(vol.totalWords)}词）`)}"
      >
        <span class="v7-st-top">
          <span class="v7-st-name">${escapeHtml(volDisplayName)}</span>
          ${!isLoaded ? '<span class="v10-st-lazy-tag">按需</span>' : ''}
          ${vol.hasClaimableChest ? `<span class="v7-st-chest" title="本分册有 ${vol.claimableCount || 1} 个里程碑宝箱可领" aria-label="可领宝箱"></span>` : ''}
        </span>
        <span class="v7-st-bar-row">
          <span class="v7-st-meta">${formatNum(vol.totalStages)}关 · ★${formatNum(vol.earnedStars)}/${formatNum(vol.maxStars)}</span>
          <span class="v7-st-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
        </span>
      </button>
    `;
  }).join('');

  // 3. Compact 3-Column Volume Milestone Chests Band
  const milestonesHtml = milestonesList.map(m => {
    const stateClass = m.claimed ? 'is-claimed' : (m.claimable ? 'is-claimable' : 'is-locked');
    const actionLabel = m.claimed
      ? '已领取'
      : (m.claimable ? '点击领取' : `需 ★${formatNum(m.targetStars)}`);
    const iconMarkup = m.claimed
      ? ICONS.check
      : (m.claimable ? ICONS.gift : ICONS.lock);

    return `
      <button
        type="button"
        class="v6-camp-chest ${stateClass}"
        data-camp-milestone="${escapeHtml(m.id)}"
        ${m.claimable ? '' : 'aria-disabled="true"'}
        title="${escapeHtml(`${m.title}：${m.desc}`)}"
      >
        <span class="v6-chest-icon" aria-hidden="true">${iconMarkup}</span>
        <span class="v6-chest-copy">
          <strong>${escapeHtml(m.title)}</strong>
          <small>${escapeHtml(m.desc)}</small>
        </span>
        <span class="v6-chest-pill ${stateClass}">${escapeHtml(actionLabel)}</span>
      </button>
    `;
  }).join('');

  // 4. Route Toolbar + Chapter Pager + Warp Footer
  const chapters = volOverview.chapters || [];
  const activeChapterMeta = chapters[activeChapterIndex] || null;
  const frontierChapterIdx = chapters.findIndex(c => c.hasCurrent);

  const routeInfoText = volOverview.loaded && activeChapterMeta
    ? `${currentVolName} · 第 ${activeChapterMeta.num} 航段（第 ${activeChapterMeta.rangeLabel} 关 / 共 ${formatNum(volOverview.totalStages)} 关）`
    : `${currentVolName} · 共 ${formatNum(volOverview.totalStages)} 关${!volOverview.loaded ? '（词库按需载入中…）' : ''}`;

  let routePagerHtml = '';
  let warpFooterHtml = '';

  if (volOverview.loaded && totalChapters > 1) {
    const tokens = buildChapterPaginationTokens(totalChapters, activeChapterIndex, frontierChapterIdx);
    const pillsHtml = tokens.map(token => {
      if (token === 'ellipsis') {
        return `<span class="v7-route-ellipsis" aria-hidden="true">…</span>`;
      }
      const ch = chapters[token];
      if (!ch) return '';
      const isAct = ch.index === activeChapterIndex;
      const isFullStars = ch.maxStars > 0 && ch.earnedStars >= ch.maxStars;
      const starSummary = ch.isCleared && isFullStars
        ? '✓'
        : `★${ch.earnedStars}/${ch.maxStars}`;
      const pillClasses = [
        'v7-route-pill',
        isAct ? 'is-active' : '',
        ch.isCleared ? 'is-cleared' : '',
        ch.hasCurrent ? 'has-current' : ''
      ].filter(Boolean).join(' ');

      return `
        <button
          type="button"
          class="${pillClasses}"
          data-camp-chapter="${ch.index}"
          aria-current="${isAct ? 'page' : 'false'}"
          title="${escapeHtml(`第 ${ch.num} 航段（第 ${ch.rangeLabel} 关）· 已通 ${ch.clearedCount}/${ch.stagesCount} · ★${ch.earnedStars}/${ch.maxStars}`)}"
        >
          <span class="v7-rp-range">${escapeHtml(ch.rangeLabel)}</span>
          <span class="v7-rp-stars">${escapeHtml(starSummary)}</span>
        </button>
      `;
    }).join('');

    routePagerHtml = `
      <div class="v7-route-pager" role="navigation" aria-label="航段分页切换">
        <button
          type="button"
          class="v7-route-nav-btn"
          data-camp-chapter="${activeChapterIndex - 1}"
          ${activeChapterIndex <= 0 ? 'disabled' : ''}
        >‹ 上一航段</button>
        <div class="v7-route-pills">
          ${pillsHtml}
        </div>
        <button
          type="button"
          class="v7-route-nav-btn"
          data-camp-chapter="${activeChapterIndex + 1}"
          ${activeChapterIndex >= totalChapters - 1 ? 'disabled' : ''}
        >下一航段 ›</button>
      </div>
    `;

    const prevCh = activeChapterIndex > 0 ? chapters[activeChapterIndex - 1] : null;
    const nextCh = activeChapterIndex < totalChapters - 1 ? chapters[activeChapterIndex + 1] : null;
    warpFooterHtml = `
      <div class="v7-map-warp-footer">
        <button
          type="button"
          class="v7-warp-btn"
          data-camp-chapter="${activeChapterIndex - 1}"
          ${prevCh ? '' : 'disabled'}
        >${escapeHtml(prevCh ? `‹ 第 ${prevCh.num} 航段（${prevCh.rangeLabel}）` : '‹ 首航段')}</button>
        <span class="v10-warp-counter">第 ${activeChapterIndex + 1} / ${totalChapters} 航段</span>
        <button
          type="button"
          class="v7-warp-btn"
          data-camp-chapter="${activeChapterIndex + 1}"
          ${nextCh ? '' : 'disabled'}
        >${escapeHtml(nextCh ? `第 ${nextCh.num} 航段（${nextCh.rangeLabel}） ›` : '终航段 ›')}</button>
      </div>
    `;
  }

  // 5. Chapter-scoped overview for SVG + mobile trail (strictly 1..8 stages)
  const chapterOverview = {
    ...volOverview,
    stages: chapterStages
  };
  const mapBodyHtml = volOverview.loaded
    ? `
      ${buildDesktopMapStageHtml(chapterOverview, selectedStage?.unitId)}
      ${buildMobileTrailHtml(chapterOverview, selectedStage?.unitId)}
      ${warpFooterHtml}
    `
    : buildUnloadedMapHtml(volOverview);

  // 6. Collected Badges Showcase Strip
  const badgesHtml = claimedBadges.length > 0
    ? claimedBadges.map(b => {
        const hasDistinctVolume = Boolean(
          b.volumeName
          && b.volumeId !== 'curated'
          && !String(b.volumeName).includes('精编核心')
        );
        const subLine = hasDistinctVolume
          ? `${cleanLabel(b.textbookName)} · ${cleanLabel(b.volumeName)} · ★${formatNum(b.targetStars)}`
          : `${cleanLabel(b.textbookName)} · ★${formatNum(b.targetStars)}`;
        return `
          <div class="v6-camp-badge-chip" title="${escapeHtml(`${b.worldTitle}${hasDistinctVolume ? ` · ${b.volumeName}` : ''} · ${b.desc}`)}">
            <span class="v6-badge-ico" aria-hidden="true">${ICONS.award}</span>
            <span class="v6-badge-txt">
              <strong>${escapeHtml(b.title)}</strong>
              <small>${escapeHtml(subLine)}</small>
            </span>
          </div>
        `;
      }).join('')
    : `<div class="v6-camp-badges-empty">尚未领取词魂勋章 — 通关任意分册关卡累积星数后，即可在上方里程碑条领取并永久陈列。</div>`;

  // 7. Initial search dropdown HTML if query was persisted across pack load
  const initialSearchHtml = initialSearchQuery
    ? buildSearchDropdownHtml(
        initialSearchQuery,
        searchWorldStagesSafe(store, selectedTextbookId, initialSearchQuery, 24),
        officialLoaded
      )
    : '';

  const worldTitleDisplay = cleanLabel(volOverview.world.worldTitle || volOverview.textbook.name || '闯关地图');
  const textbookTagDisplay = cleanLabel(volOverview.textbook.badge || volOverview.textbook.name || '');
  const levelLabelDisplay = cleanLabel(volOverview.textbook.levelLabel || '分级闯关');

  containerEl.innerHTML = `
    <div class="v6-camp-root v10-camp-page">
      <!-- 1. V10 Minimalist Studio Header -->
      <header class="v10-camp-header">
        <div class="v10-camp-header-copy">
          <div class="v10-eyebrow v10-camp-eyebrow">CAMPAIGN ATLAS · 闯关地图</div>
          <div class="v10-camp-title-row">
            <h2 class="v10-camp-title">${escapeHtml(worldTitleDisplay)}</h2>
            <span class="v10-camp-meta-pill">${escapeHtml(textbookTagDisplay)} · ${escapeHtml(levelLabelDisplay)}</span>
          </div>
          <p class="v10-camp-lead">${escapeHtml(volOverview.world.subtitle || '按分册推进词汇关卡，攻克阶段 Boss 累积星级里程碑。')} · 全站 ${formatNum(globalProgress.totalStages)} 关，累计 ★ ${formatNum(globalProgress.totalStars)} / ${formatNum(globalProgress.maxStars)}</p>
        </div>

        <div class="v10-camp-header-actions">
          <button
            type="button"
            class="v6-camp-explore-toggle v10-camp-seg ${freeExplore ? 'is-free' : ''}"
            data-camp-action="toggle-free-explore"
            aria-pressed="${freeExplore ? 'true' : 'false'}"
            title="开启自由选关后可直接点击任意分册的任意关卡出战，仍独立记录每关通关星级"
          >
            <span class="v6-et-opt ${!freeExplore ? 'is-on' : ''}">顺序闯关</span>
            <span class="v6-et-opt ${freeExplore ? 'is-on' : ''}">自由选关</span>
          </button>
          <button
            type="button"
            class="v10-camp-btn v10-camp-btn-ghost"
            data-camp-action="jump-frontier"
            ${volOverview.loaded && volOverview.nextStage ? '' : 'disabled'}
            title="定位到本分册当前主线关所在航段"
          >
            ${ICONS.compass}<span>当前主线</span>
          </button>
        </div>
      </header>

      <!-- 2. Stripe-style 4-Column Hairline KPI Strip -->
      <section class="v10-camp-kpi-strip" aria-label="闯关核心进度指标">
        <div class="v10-camp-kpi">
          <div class="v10-camp-kpi-head">
            <span class="v10-camp-kpi-label">当前教材已通关卡</span>
            <span class="v10-camp-dot ${worldTotals.clearedCount > 0 ? 'is-emerald' : 'is-neutral'}" aria-hidden="true"></span>
          </div>
          <div class="v10-camp-kpi-val-row">
            <strong class="v10-camp-kpi-num">${formatNum(worldTotals.clearedCount)}</strong>
            <span class="v10-camp-kpi-unit">/ ${formatNum(worldTotals.totalStages)} 关</span>
          </div>
          <div class="v10-camp-kpi-bar-row">
            <div class="v10-camp-kpi-bar" aria-hidden="true"><span style="width:${worldClearPct}%"></span></div>
            <span class="v10-camp-kpi-sub">${escapeHtml(cleanLabel(volOverview.textbook.name))} · ${formatNum(worldTotals.totalWords)} 词</span>
          </div>
        </div>

        <div class="v10-camp-kpi">
          <div class="v10-camp-kpi-head">
            <span class="v10-camp-kpi-label">当前教材星数进度</span>
            <span class="v10-camp-dot ${worldStarPct > 0 ? 'is-accent' : 'is-neutral'}" aria-hidden="true"></span>
          </div>
          <div class="v10-camp-kpi-val-row">
            <strong class="v10-camp-kpi-num">${formatNum(worldTotals.earnedStars)}</strong>
            <span class="v10-camp-kpi-unit">/ ${formatNum(worldTotals.maxStars)} ★</span>
          </div>
          <div class="v10-camp-kpi-bar-row">
            <div class="v10-camp-kpi-bar" aria-hidden="true"><span class="is-accent" style="width:${worldStarPct}%"></span></div>
            <span class="v10-camp-kpi-sub">教材总收集率 ${worldStarPct}%</span>
          </div>
        </div>

        <div class="v10-camp-kpi">
          <div class="v10-camp-kpi-head">
            <span class="v10-camp-kpi-label">当前分册与里程碑</span>
            <span class="v10-camp-dot ${claimableInVol > 0 ? 'is-amber' : (volPct > 0 ? 'is-accent' : 'is-neutral')}" aria-hidden="true"></span>
          </div>
          <div class="v10-camp-kpi-val-row">
            <strong class="v10-camp-kpi-num ${claimableInVol > 0 ? 'is-amber' : ''}">${formatNum(volOverview.earnedStars)}</strong>
            <span class="v10-camp-kpi-unit">/ ${formatNum(volOverview.maxStars)} ★</span>
          </div>
          <div class="v10-camp-kpi-bar-row">
            <div class="v10-camp-kpi-bar" aria-hidden="true"><span class="${claimableInVol > 0 ? 'is-amber' : 'is-accent'}" style="width:${volPct}%"></span></div>
            <span class="v10-camp-kpi-sub">${escapeHtml(currentVolName)} · ${claimableInVol > 0 ? `${claimableInVol} 个宝箱可领` : `已领 ${claimedInVol}/${milestonesList.length} 里程碑`}</span>
          </div>
        </div>

        <div class="v10-camp-kpi">
          <div class="v10-camp-kpi-head">
            <span class="v10-camp-kpi-label">已收集词魂勋章</span>
            <span class="v10-camp-dot ${claimedBadges.length > 0 ? 'is-emerald' : (globalProgress.claimableCount > 0 ? 'is-amber' : 'is-neutral')}" aria-hidden="true"></span>
          </div>
          <div class="v10-camp-kpi-val-row">
            <strong class="v10-camp-kpi-num ${claimedBadges.length > 0 ? 'is-emerald' : ''}">${formatNum(claimedBadges.length)}</strong>
            <span class="v10-camp-kpi-unit">枚</span>
          </div>
          <span class="v10-camp-kpi-sub">${globalProgress.claimableCount > 0 ? `全站有 ${formatNum(globalProgress.claimableCount)} 个宝箱待领取` : `全站已通 ${formatNum(globalProgress.totalCleared ?? 0)} 关`}</span>
        </div>
      </section>

      <!-- 3. Compact Dual-Layer Navigator: 6 Textbooks + Horizontal Volume Pills -->
      <section class="v10-camp-nav-deck" aria-label="教材与分册导航">
        <div class="v6-camp-worlds" role="group" aria-label="选择教材闯关世界">
          ${worldsHtml}
        </div>

        <div class="v7-sector-strip" aria-label="选择分册星域">
          <div class="v7-sector-strip-head">
            <span class="v10-sector-label">分册星域</span>
            <span class="v10-sector-summary">${volumes.length} 册 · ${formatNum(worldTotals.totalStages)} 关 · ${formatNum(worldTotals.totalWords)} 词</span>
          </div>
          <div class="v7-sector-tabs" role="tablist" aria-label="分册星域列表">
            ${sectorTabsHtml}
          </div>
        </div>
      </section>

      <!-- 4. Compact 3-Column Volume Milestone Chest Strip -->
      <section class="v6-camp-milestone-bar v10-camp-milestones-band" aria-label="当前分册星级里程碑">
        <div class="v6-camp-mbar-head">
          <span class="v10-mbar-title">
            <strong>分册星级里程碑</strong>
            <span class="v7-banner-scope-pill">${escapeHtml(currentVolName)} · ${formatNum(volOverview.totalStages)}关</span>
          </span>
          <span class="v10-mbar-meta">★ ${formatNum(volOverview.earnedStars)} / ${formatNum(volOverview.maxStars)} · <strong>${volPct}%</strong></span>
        </div>
        <div class="v6-camp-mbar-track" aria-hidden="true">
          <div class="v6-camp-mbar-fill" style="width:${volPct}%"></div>
        </div>
        <div class="v6-camp-chests-grid">
          ${milestonesHtml}
        </div>
        ${toastMessage ? `<div class="v6-camp-toast" role="status">${escapeHtml(toastMessage)}</div>` : ''}
      </section>

      <!-- 5. Main Dual-Column Studio: Precision Orbital Chart + Stage Dossier -->
      <section class="v6-camp-main">
        <div class="v6-map-stage">
          <div class="v6-map-stage-head">
            <div>
              <h3>征途航线图</h3>
              <p>${freeExplore ? '自由选关已开启，点击任意节点即可查看卷宗并出征' : '分册独立推进，每通关 1 关自动点亮下一关卡航路'}</p>
            </div>
            <div class="v6-map-legend" aria-hidden="true">
              <span class="v6-leg is-cleared"><i></i>已通关</span>
              <span class="v6-leg is-current"><i></i>当前主线</span>
              <span class="v6-leg is-boss"><i></i>Boss 关</span>
            </div>
          </div>

          <div class="v7-route-toolbar">
            <div class="v7-route-top">
              <div class="v7-route-info">${escapeHtml(routeInfoText)}</div>
              <div class="v7-route-actions">
                <div class="v7-map-search-wrap">
                  <span class="v7-map-search-icon" aria-hidden="true">${ICONS.search}</span>
                  <input
                    type="search"
                    class="v7-map-search-input"
                    data-camp-search
                    value="${escapeHtml(initialSearchQuery)}"
                    placeholder="搜单词 / 中文 / 关号跳关…"
                    autocomplete="off"
                    spellcheck="false"
                    aria-label="搜单词、中文或关号快速跳关"
                  />
                  <button
                    type="button"
                    class="v7-map-search-clear ${initialSearchQuery ? '' : 'hidden'}"
                    data-camp-search-clear
                    aria-label="清空搜索"
                    title="清空搜索"
                  >${ICONS.close}</button>
                </div>
              </div>
            </div>
            <div class="v7-map-search-dropdown ${initialSearchHtml ? '' : 'hidden'}" data-camp-search-results role="region" aria-label="搜词跳关结果">${initialSearchHtml}</div>
            ${routePagerHtml}
          </div>

          ${mapBodyHtml}
        </div>

        ${buildDossierHtml(volOverview, selectedStage, activeMode, activeDictation)}
      </section>

      <!-- 6. Quiet Collected Badges Showcase Band -->
      <section class="v6-camp-badges-panel">
        <div class="v6-camp-badges-head">
          <h3>已收集词魂勋章</h3>
          <span>已获 ${claimedBadges.length} 枚${globalProgress.claimableCount > 0 ? ` · 另有 ${globalProgress.claimableCount} 个待领取` : ''}</span>
        </div>
        <div class="v6-camp-badges-list">
          ${badgesHtml}
        </div>
      </section>
    </div>
  `;

  // Restore search input focus if pack load finished mid-search
  const searchInputEl = containerEl.querySelector('[data-camp-search]');
  const searchClearEl = containerEl.querySelector('[data-camp-search-clear]');
  const searchResultsEl = containerEl.querySelector('[data-camp-search-results]');

  // Keep active horizontal sector tab & route pill centered inside scrollable strips on narrow screens
  try {
    const sectorTabsEl = containerEl.querySelector('.v7-sector-tabs');
    const activeSectorEl = sectorTabsEl?.querySelector('.v7-sector-tab.is-active');
    if (sectorTabsEl && activeSectorEl && sectorTabsEl.scrollWidth > sectorTabsEl.clientWidth) {
      const targetLeft = activeSectorEl.offsetLeft - (sectorTabsEl.clientWidth - activeSectorEl.offsetWidth) / 2;
      sectorTabsEl.scrollLeft = Math.max(0, Math.round(targetLeft));
    }
    const routePillsEl = containerEl.querySelector('.v7-route-pills');
    const activeRouteEl = routePillsEl?.querySelector('.v7-route-pill.is-active');
    if (routePillsEl && activeRouteEl && routePillsEl.scrollWidth > routePillsEl.clientWidth) {
      const targetLeft = activeRouteEl.offsetLeft - (routePillsEl.clientWidth - activeRouteEl.offsetWidth) / 2;
      routePillsEl.scrollLeft = Math.max(0, Math.round(targetLeft));
    }
  } catch (_) {
    // Non-DOM or headless fallback
  }

  if (prevSearchFocus && searchInputEl) {
    try {
      searchInputEl.focus({ preventScroll: true });
      if (Array.isArray(prevSearchSelection) && prevSearchSelection[0] != null) {
        searchInputEl.setSelectionRange(prevSearchSelection[0], prevSearchSelection[1]);
      }
    } catch (_) {}
  }

  // Event Bindings
  const rerender = (patch = {}) => {
    const hasChap = Object.prototype.hasOwnProperty.call(patch, 'selectedChapterIndex');
    const hasUnit = Object.prototype.hasOwnProperty.call(patch, 'selectedUnitId');
    const hasVol = Object.prototype.hasOwnProperty.call(patch, 'selectedVolumeId');
    const hasSearch = Object.prototype.hasOwnProperty.call(patch, '_searchQuery');

    renderCampaignView(containerEl, {
      ...opts,
      selectedTextbookId: patch.selectedTextbookId ?? nextState.selectedTextbookId,
      selectedVolumeId: hasVol ? patch.selectedVolumeId : nextState.selectedVolumeId,
      selectedUnitId: hasUnit ? patch.selectedUnitId : nextState.selectedUnitId,
      selectedChapterIndex: hasChap ? patch.selectedChapterIndex : nextState.selectedChapterIndex,
      mode: patch.mode ?? nextState.mode,
      dictationMode: typeof patch.dictationMode === 'boolean' ? patch.dictationMode : nextState.dictationMode,
      _toastMessage: patch._toastMessage || '',
      _searchQuery: hasSearch ? patch._searchQuery : nextState.searchQuery
    });
  };

  // Switch World (Textbook)
  containerEl.querySelectorAll('[data-camp-world]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tbId = btn.getAttribute('data-camp-world');
      if (!tbId || tbId === selectedTextbookId) return;
      const targetVolOverview = getVolumeOverviewSafe(store, tbId, 'curated');
      const targetVolId = targetVolOverview?.volumeId || 'curated';
      const nextUnitId = targetVolOverview?.nextStage?.unitId || targetVolOverview?.stages?.[0]?.unitId || '';
      const nextChapIdx = Number.isInteger(targetVolOverview?.nextStage?.chapterIndex)
        ? targetVolOverview.nextStage.chapterIndex
        : 0;
      opts.onSelectWorld?.(tbId);
      opts.onSelectVolume?.(tbId, targetVolId);
      if (nextUnitId) opts.onSelectStage?.(tbId, nextUnitId, targetVolId);
      rerender({
        selectedTextbookId: tbId,
        selectedVolumeId: targetVolId,
        selectedUnitId: nextUnitId,
        selectedChapterIndex: nextChapIdx,
        _searchQuery: ''
      });
    });
  });

  // Switch Sector / Volume
  containerEl.querySelectorAll('[data-camp-volume]').forEach(btn => {
    btn.addEventListener('click', () => {
      const volId = btn.getAttribute('data-camp-volume');
      if (!volId || volId === resolvedVolumeId) return;
      const targetVolOverview = getVolumeOverviewSafe(store, selectedTextbookId, volId);
      const isTargetLoaded = !!targetVolOverview?.loaded;
      const nextUnitId = isTargetLoaded
        ? (targetVolOverview.nextStage?.unitId || targetVolOverview.stages?.[0]?.unitId || '')
        : '';
      const nextChapIdx = isTargetLoaded
        ? (Number.isInteger(targetVolOverview.nextStage?.chapterIndex)
          ? targetVolOverview.nextStage.chapterIndex
          : 0)
        : 0;
      opts.onSelectVolume?.(selectedTextbookId, volId);
      if (nextUnitId) {
        opts.onSelectStage?.(selectedTextbookId, nextUnitId, volId);
      }
      rerender({
        selectedVolumeId: volId,
        selectedUnitId: nextUnitId,
        selectedChapterIndex: nextChapIdx
      });
    });
  });

  // Switch Chapter (Pager & Warp Footer)
  containerEl.querySelectorAll('[data-camp-chapter]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const rawIdx = Number(btn.getAttribute('data-camp-chapter'));
      if (!Number.isInteger(rawIdx)) return;
      const targetIdx = Math.max(0, Math.min(totalChapters - 1, rawIdx));
      if (targetIdx === activeChapterIndex) return;
      const targetSlice = volOverview.stages.slice(targetIdx * stagesPerChapter, (targetIdx + 1) * stagesPerChapter);
      const targetStage = targetSlice.find(s => s.status === 'current') || targetSlice[0] || null;
      if (targetStage) {
        opts.onSelectStage?.(selectedTextbookId, targetStage.unitId, resolvedVolumeId);
      }
      rerender({
        selectedChapterIndex: targetIdx,
        selectedUnitId: targetStage?.unitId || nextState.selectedUnitId
      });
    });
  });

  // Jump to current frontier stage inside this volume
  const jumpToFrontier = () => {
    const recStage = volOverview.nextStage;
    if (!recStage) return;
    const recChap = Number.isInteger(recStage.chapterIndex)
      ? recStage.chapterIndex
      : Math.floor(((recStage.stageIndex || 1) - 1) / stagesPerChapter);
    opts.onSelectStage?.(selectedTextbookId, recStage.unitId, resolvedVolumeId);
    rerender({
      selectedUnitId: recStage.unitId,
      selectedChapterIndex: recChap
    });
  };
  containerEl.querySelectorAll('[data-camp-action="jump-frontier"]').forEach(btn => {
    btn.addEventListener('click', jumpToFrontier);
  });
  containerEl.querySelector('[data-camp-action="jump-recommended"]')?.addEventListener('click', jumpToFrontier);

  // Retry loading official pack from loading box
  containerEl.querySelector('[data-camp-action="retry-load-pack"]')?.addEventListener('click', () => {
    nextState.packRequestedAt[selectedTextbookId] = Date.now();
    opts.onEnsurePack?.(selectedTextbookId);
  });

  // Inline Search (in-place dropdown update without re-rendering map!)
  const updateSearchDropdownInPlace = (rawQuery) => {
    const query = String(rawQuery ?? '');
    const trimmed = query.trim();
    nextState.searchQuery = query;

    if (searchClearEl) {
      searchClearEl.classList.toggle('hidden', !trimmed);
    }
    if (!searchResultsEl) return;

    if (!trimmed) {
      searchResultsEl.innerHTML = '';
      searchResultsEl.classList.add('hidden');
      return;
    }

    const packLoadedNow = isPackLoadedSafe(store, selectedTextbookId, volOverview);
    if (!packLoadedNow && typeof opts.onEnsurePack === 'function' && !opts.isLoadingPack) {
      const now = Date.now();
      const lastReq = Number(nextState.packRequestedAt[selectedTextbookId]) || 0;
      if (now - lastReq > PACK_REQUEST_COOLDOWN_MS) {
        nextState.packRequestedAt[selectedTextbookId] = now;
        opts.onEnsurePack(selectedTextbookId);
      }
    }

    const results = searchWorldStagesSafe(store, selectedTextbookId, trimmed, 24);
    searchResultsEl.innerHTML = buildSearchDropdownHtml(trimmed, results, packLoadedNow);
    searchResultsEl.classList.remove('hidden');
  };

  if (searchInputEl) {
    searchInputEl.addEventListener('input', e => {
      updateSearchDropdownInPlace(e.target.value);
    });
    searchInputEl.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        searchInputEl.value = '';
        updateSearchDropdownInPlace('');
      }
    });
  }

  if (searchClearEl) {
    searchClearEl.addEventListener('click', () => {
      if (searchInputEl) {
        searchInputEl.value = '';
        searchInputEl.focus();
      }
      updateSearchDropdownInPlace('');
    });
  }

  if (searchResultsEl) {
    searchResultsEl.addEventListener('click', e => {
      const itemBtn = e.target?.closest?.('[data-camp-search-jump]');
      if (!itemBtn) return;
      const targetUnitId = itemBtn.getAttribute('data-camp-search-jump');
      const targetVolId = itemBtn.getAttribute('data-camp-search-volume') || 'curated';
      const targetChapRaw = Number(itemBtn.getAttribute('data-camp-search-chapter'));
      const targetChap = Number.isInteger(targetChapRaw) && targetChapRaw >= 0 ? targetChapRaw : 0;
      if (!targetUnitId) return;

      if (targetVolId !== resolvedVolumeId) {
        opts.onSelectVolume?.(selectedTextbookId, targetVolId);
      }
      opts.onSelectStage?.(selectedTextbookId, targetUnitId, targetVolId);
      rerender({
        selectedVolumeId: targetVolId,
        selectedUnitId: targetUnitId,
        selectedChapterIndex: targetChap,
        _searchQuery: ''
      });
    });
  }

  // Select stage node (desktop map + mobile trail)
  containerEl.querySelectorAll('[data-camp-stage]').forEach(btn => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-camp-stage');
      if (!unitId) return;
      opts.onSelectStage?.(selectedTextbookId, unitId, resolvedVolumeId);
      rerender({
        selectedUnitId: unitId,
        selectedChapterIndex: activeChapterIndex
      });
    });
  });

  // Toggle Free Explore
  containerEl.querySelector('[data-camp-action="toggle-free-explore"]')?.addEventListener('click', () => {
    const enabled = store.setFreeExplore(!store.isFreeExplore());
    opts.onToggleFreeExplore?.(enabled);
    rerender({
      _toastMessage: enabled
        ? '已切换为「自由选关」模式：全量分册所有关卡均可直接点击出征。'
        : '已切回「顺序闯关」模式：按分册主线逐关推进点亮航路。'
    });
  });

  // Unlock free explore from locked stage CTA
  containerEl.querySelector('[data-camp-action="unlock-free-explore"]')?.addEventListener('click', () => {
    const enabled = store.setFreeExplore(true);
    opts.onToggleFreeExplore?.(enabled);
    rerender({
      _toastMessage: '已开启自由选关，现在可直接点击出征按钮挑战本关。'
    });
  });

  // Claim milestone chest (volume-scoped)
  containerEl.querySelectorAll('[data-camp-milestone]').forEach(btn => {
    btn.addEventListener('click', () => {
      const milestoneId = btn.getAttribute('data-camp-milestone');
      if (!milestoneId) return;
      const result = store.claimMilestone(selectedTextbookId, milestoneId, resolvedVolumeId);
      if (result?.ok) {
        opts.onClaimMilestone?.(result);
        rerender({
          _toastMessage: `已领取勋章「${result.badge.title}」，已收录至页面底部勋章陈列带。`
        });
      }
    });
  });

  // Mode selector pills in dossier
  containerEl.querySelectorAll('[data-camp-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modeId = btn.getAttribute('data-camp-mode');
      if (!modeId || modeId === activeMode) return;
      rerender({ mode: modeId });
    });
  });

  // Dictation toggle in dossier
  containerEl.querySelector('[data-camp-action="toggle-dictation"]')?.addEventListener('change', e => {
    rerender({ dictationMode: !!e.target.checked });
  });

  // Speak word preview cards
  containerEl.querySelectorAll('[data-camp-speak]').forEach(btn => {
    btn.addEventListener('click', () => {
      const word = btn.getAttribute('data-camp-speak');
      if (!word) return;
      btn.classList.remove('is-speaking');
      void btn.offsetWidth;
      btn.classList.add('is-speaking');
      opts.onSpeak?.(word);
    });
  });

  // Launch battle CTA
  containerEl.querySelector('[data-camp-action="start-stage"]')?.addEventListener('click', () => {
    if (!selectedStage) return;
    opts.onStartStage?.({
      textbookId: selectedTextbookId,
      unitId: selectedStage.unitId,
      volumeId: selectedStage.volumeId || resolvedVolumeId,
      mode: activeMode,
      dictation: activeDictation
    });
  });

  return {
    overview: volOverview,
    volumeOverview: volOverview,
    selectedStage,
    activeChapterIndex,
    globalProgress
  };
}

/**
 * 2. Render compact Campaign Progress Strip inside Lobby view.
 */
export function renderLobbyCampaignStrip(containerEl, opts = {}) {
  if (!containerEl) return null;

  const store = opts.store || campaignStore;
  const worldOverview = typeof store.getWorldOverview === 'function'
    ? store.getWorldOverview(opts.textbookId, opts.volumeId || null)
    : null;
  if (!worldOverview) {
    containerEl.innerHTML = '';
    return null;
  }

  const tbId = worldOverview.textbook.id;
  const pct = clampPct(worldOverview.pct);

  let targetVolumeId = 'curated';
  let targetStage = worldOverview.nextStage || worldOverview.stages?.[0] || null;
  let targetVolumeName = '';
  let openMapVolumeId = '';

  if (opts.volumeId) {
    const volOverview = getVolumeOverviewSafe(store, tbId, opts.volumeId);
    if (volOverview && volOverview.loaded && (volOverview.nextStage || volOverview.stages?.length > 0)) {
      targetStage = volOverview.nextStage || volOverview.stages[0];
      targetVolumeId = volOverview.volumeId || opts.volumeId;
      targetVolumeName = cleanLabel(volOverview.volume?.name || targetStage?.volumeName || '');
      openMapVolumeId = targetVolumeId;
    } else {
      targetVolumeId = targetStage?.volumeId || 'curated';
      targetVolumeName = cleanLabel(targetStage?.volumeName || '');
      openMapVolumeId = opts.volumeId;
    }
  } else if (targetStage) {
    targetVolumeId = targetStage.volumeId || 'curated';
    targetVolumeName = (targetStage.volumeId && targetStage.volumeId !== 'curated')
      ? cleanLabel(targetStage.volumeName || '')
      : '';
    openMapVolumeId = targetVolumeId;
  }

  const nextLabel = targetStage
    ? `下一战：${targetVolumeName ? `${targetVolumeName} · ` : ''}${targetStage.stageTag} · ${targetStage.region}（Boss ${targetStage.bossEmoji} ${targetStage.bossName}）`
    : '已准备就绪';

  containerEl.innerHTML = `
    <div class="v6-lobby-camp-strip v10-lobby-camp-strip ${worldOverview.hasClaimableChest ? 'has-chest' : ''}" role="region" aria-label="教材闯关进度">
      <div class="v6-lcs-main">
        <div class="v6-lcs-icon" aria-hidden="true">${ICONS.map}</div>
        <div class="v6-lcs-copy">
          <div class="v6-lcs-title">
            <span>${escapeHtml(cleanLabel(worldOverview.textbook.name))} 闯关进度</span>
            <strong class="v6-hl-emerald">${formatNum(worldOverview.clearedCount)}/${formatNum(worldOverview.totalStages)} 关</strong>
            <span class="v6-lcs-dot">·</span>
            <strong class="v6-hl-gold">★ ${formatNum(worldOverview.earnedStars)}/${formatNum(worldOverview.maxStars)}</strong>
            ${worldOverview.hasClaimableChest ? '<span class="v6-lcs-chest-pill">有宝箱可领</span>' : ''}
          </div>
          <div class="v6-lcs-sub-row">
            <span class="v6-lcs-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
            <span class="v6-lcs-next">${escapeHtml(nextLabel)}</span>
          </div>
        </div>
      </div>
      <div class="v6-lcs-actions">
        <button type="button" class="v6-camp-btn v6-camp-btn-ghost" data-lcs-action="open-map">
          <span>闯关地图</span>
        </button>
        <button type="button" class="v6-camp-btn v6-camp-btn-primary v10-camp-btn-primary" data-lcs-action="quick-launch" ${targetStage ? '' : 'disabled'}>
          <span>直通下一关</span>${ICONS.arrowRight}
        </button>
      </div>
    </div>
  `;

  containerEl.querySelector('[data-lcs-action="open-map"]')?.addEventListener('click', () => {
    const focusUnitId = (openMapVolumeId === targetVolumeId) ? (targetStage?.unitId || '') : '';
    opts.onOpenMap?.(tbId, focusUnitId, openMapVolumeId || targetVolumeId);
  });

  containerEl.querySelector('[data-lcs-action="quick-launch"]')?.addEventListener('click', () => {
    if (!targetStage) return;
    opts.onQuickLaunchStage?.({
      textbookId: tbId,
      unitId: targetStage.unitId,
      volumeId: targetStage.volumeId || targetVolumeId
    });
  });

  return worldOverview;
}

/**
 * 3. Render Post-Battle Campaign Progression Card inside `#view-report`.
 */
export function renderReportCampaignCard(containerEl, campaignDelta, opts = {}) {
  if (!containerEl) return null;

  if (!campaignDelta || !campaignDelta.stage) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return null;
  }

  containerEl.classList.remove('hidden');

  const {
    textbookId,
    stage,
    passed,
    earnedStars,
    prevStars,
    bestStars,
    newlyCleared,
    starsImproved,
    dictationCleared,
    criteria,
    unlockedNextStage,
    nextStage,
    newlyUnlockedMilestones = [],
    worldOverview
  } = campaignDelta;

  const volumeId = campaignDelta.volumeId || stage?.volumeId || 'curated';
  const volumeName = cleanLabel(campaignDelta.volumeName || stage?.volumeName || '');
  const volumeBadge = cleanLabel(campaignDelta.volumeBadge || stage?.volumeBadge || '');

  let statusBadge = '距离通关一步之遥';
  let toneClass = 'tone-fail';

  if (earnedStars === 3) {
    statusBadge = newlyCleared || starsImproved ? '三星完美制霸' : '三星稳健卫冕';
    toneClass = 'tone-perfect';
  } else if (newlyCleared) {
    statusBadge = '关卡首通达成';
    toneClass = 'tone-clear';
  } else if (starsImproved) {
    statusBadge = `刷新星级（${prevStars}★ → ${earnedStars}★）`;
    toneClass = 'tone-improve';
  } else if (passed) {
    statusBadge = `通关稳固（本局 ${earnedStars}★）`;
    toneClass = 'tone-clear';
  }

  const bossLine = passed
    ? `已击破 ${stage.bossEmoji} ${stage.bossName} · ${stage.stageTag}「${stage.region}」征服达成`
    : `暂未击破 ${stage.bossEmoji} ${stage.bossName} · 达成条件：${criteria?.star1?.label || '锻造 ≥ 4 词且掌握度 ≥ 50% 或击败 Boss'}`;

  const bigStarsHtml = [1, 2, 3].map(i => `
    <span class="v6-rc-star ${i <= earnedStars ? 'is-lit' : 'is-dim'}" style="--star-idx:${i};" aria-hidden="true">★</span>
  `).join('');

  const noticesHtml = [];
  if (dictationCleared) {
    noticesHtml.push(`<div class="v6-rc-notice is-cyan">${ICONS.headphones}<span>已达成「听音盲拼通关」认证</span></div>`);
  }
  if (unlockedNextStage) {
    noticesHtml.push(`
      <div class="v6-rc-notice is-gold">
        <span>新航路已点亮，解锁下一关：<strong>${escapeHtml(unlockedNextStage.stageTag)} · ${escapeHtml(unlockedNextStage.region)}</strong>（Boss ${escapeHtml(unlockedNextStage.bossEmoji)} ${escapeHtml(unlockedNextStage.bossName)}）</span>
      </div>
    `);
  }
  if (Array.isArray(newlyUnlockedMilestones) && newlyUnlockedMilestones.length > 0) {
    const names = newlyUnlockedMilestones.map(m => m.title).join('、');
    noticesHtml.push(`
      <div class="v6-rc-notice is-emerald">
        ${ICONS.gift}<span>里程碑宝箱已解锁：<strong>${escapeHtml(names)}</strong> — 前往闯关地图即可领取勋章。</span>
      </div>
    `);
  }

  const canGoNext = !!(nextStage && (nextStage.unlocked || nextStage.freeAccess));
  const showReplay = !passed || bestStars < 3;
  const replayLabel = !passed ? '再战本关' : '冲刺三星';

  containerEl.innerHTML = `
    <div class="v6-report-camp-card v10-report-camp-card ${toneClass}">
      <div class="v6-rc-top">
        <div class="v6-rc-stars-wrap" aria-label="本局获得 ${earnedStars} 星">
          ${bigStarsHtml}
        </div>
        <div class="v6-rc-copy">
          <div class="v6-rc-badge-row">
            <span class="v6-rc-badge ${toneClass}">${escapeHtml(statusBadge)}</span>
            <span class="v6-rc-world-pill">
              ${escapeHtml(cleanLabel(worldOverview?.worldTitle || campaignDelta.worldTitle || ''))}
              · ${formatNum(worldOverview?.clearedCount ?? 0)}/${formatNum(worldOverview?.totalStages ?? 0)} 关 · ★ ${formatNum(worldOverview?.earnedStars ?? 0)}/${formatNum(worldOverview?.maxStars ?? 0)}
            </span>
            ${volumeName ? `<span class="v7-rc-vol-pill">${escapeHtml(volumeBadge || volumeName)}</span>` : ''}
          </div>
          <h4 class="v6-rc-title">${escapeHtml(stage.stageTag)} · ${escapeHtml(stage.region)}${stage.unit?.name ? `（${escapeHtml(stage.unit.name)}）` : ''}</h4>
          <p class="v6-rc-boss-line">${escapeHtml(bossLine)}</p>
        </div>
      </div>

      ${noticesHtml.length > 0 ? `<div class="v6-rc-notices">${noticesHtml.join('')}</div>` : ''}

      <div class="v6-rc-actions">
        ${canGoNext ? `
          <button type="button" class="v6-camp-btn v6-camp-btn-primary v10-camp-btn-primary" data-rc-action="next-stage">
            <span>挑战下一关：${escapeHtml(nextStage.region)}</span>${ICONS.arrowRight}
          </button>
        ` : ''}
        ${showReplay ? `
          <button type="button" class="v6-camp-btn v6-camp-btn-cyan" data-rc-action="replay-stage">
            ${ICONS.refresh}<span>${replayLabel}</span>
          </button>
        ` : ''}
        <button type="button" class="v6-camp-btn v6-camp-btn-ghost" data-rc-action="open-map">
          ${ICONS.map}<span>查看闯关地图</span>
        </button>
      </div>
    </div>
  `;

  containerEl.querySelector('[data-rc-action="next-stage"]')?.addEventListener('click', () => {
    if (!canGoNext) return;
    opts.onNextStage?.({
      textbookId,
      unitId: nextStage.unitId,
      volumeId: nextStage.volumeId || volumeId
    });
  });

  containerEl.querySelector('[data-rc-action="replay-stage"]')?.addEventListener('click', () => {
    opts.onReplayStage?.({
      textbookId,
      unitId: stage.unitId,
      volumeId
    });
  });

  containerEl.querySelector('[data-rc-action="open-map"]')?.addEventListener('click', () => {
    const focusUnitId = canGoNext ? nextStage.unitId : stage.unitId;
    const focusVolumeId = (canGoNext ? nextStage.volumeId : stage.volumeId) || volumeId;
    opts.onOpenMap?.(textbookId, focusUnitId, focusVolumeId);
  });

  return campaignDelta;
}
