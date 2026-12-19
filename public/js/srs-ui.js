/**
 * LexiBlade V10 — Cross-Day SRS Forgetting Curve & Review Studio UI
 * Pure native ES Module · Zero external dependencies · Full XSS escaping
 */

import {
  srsStore,
  SRS_STAGE_LABELS,
  STREAK_SHIELD_MAX,
  computeRetention,
  formatNextReviewLabel,
  toLocalDateKey
} from './srs-engine.js';
import { radioPlayer } from './radio-player.js';

const viewStateMap = new WeakMap();
let svgInstanceSeq = 0;

const ICON_SPEAKER = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.4l3.3-2.7v9L4.9 9.8H2.5a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 .8-.8z"/><path d="M10.9 5.5a3.6 3.6 0 0 1 0 5"/><path d="M12.9 3.8a6 6 0 0 1 0 8.4"/></svg>`;
const ICON_HEADPHONES = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 9.5V8a5.5 5.5 0 0 1 11 0v1.5"/><rect x="1.8" y="9" width="2.6" height="4.5" rx="1.1"/><rect x="11.6" y="9" width="2.6" height="4.5" rx="1.1"/></svg>`;
const ICON_SEARCH = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.2" cy="7.2" r="4.6"/><path d="M10.7 10.7l3.2 3.2"/></svg>`;
const ICON_TREND = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 11.8l3.6-4 3 2.3 5-6"/><path d="M10.8 4.1h3v3"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8"/></svg>`;
const ICON_CLOCK = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.4"/></svg>`;
const ICON_SHIELD = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8l5 2v3.9c0 3.2-2.1 5.6-5 6.5-2.9-.9-5-3.3-5-6.5V3.8l5-2z"/></svg>`;
const ICON_SHIELD_MINI = `<svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7 1.3l4.6 1.8v3.4c0 2.9-1.9 5-4.6 5.9-2.7-.9-4.6-3-4.6-5.9V3.1L7 1.3z"/></svg>`;

const EBBINGHAUS_NODES = [
  { day: 'D1', title: '初次巩固', desc: '24小时防陡降' },
  { day: 'D2', title: '短期强化', desc: '稳固音形锚点' },
  { day: 'D4', title: '跨越遗忘', desc: '突破记忆折点' },
  { day: 'D7', title: '稳固成型', desc: '转入中期留存' },
  { day: 'D15', title: '深度长记', desc: '强化提取通路' },
  { day: 'D30', title: '长效铭刻', desc: '长时记忆固化' }
];

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripLeadingDecor(label) {
  return String(label || '')
    .replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, '')
    .trim();
}

function getRetentionTier(retention) {
  const pct = Number(retention) || 0;
  if (pct >= 75) return 'high';
  if (pct >= 50) return 'mid';
  return 'low';
}

function getScheduleTone(record, now) {
  const diffMs = (Number(record?.nextReviewAt) || 0) - now;
  if (diffMs <= 0) {
    return Math.abs(diffMs) >= 86400000 ? 'overdue' : 'due';
  }
  if ((Number(record?.stage) || 0) >= 6) return 'permanent';
  if ((Number(record?.stage) || 0) >= 4) return 'stable';
  return 'upcoming';
}

function isHighRiskWord(w) {
  return (
    (Number(w?.retention) || 0) < 60 ||
    (!!w?.isDue && ((Number(w?.stage) || 0) === 0 || (Number(w?.overdueDays) || 0) >= 1))
  );
}

/**
 * 1. Render compact SRS Banner inside Lobby secondary band.
 *
 * opts:
 * - store: SRSEngine instance (defaults to srsStore)
 * - now: timestamp ms (defaults to Date.now())
 * - onStartReview({ dictation, includeUpcoming, mode }): launch review battle
 * - onOpenSrsView(): switch to #view-review
 */
export function renderLobbySrsBanner(containerEl, opts = {}) {
  if (!containerEl) return null;
  const store = opts.store || srsStore;
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
  const summary = store.getSummary(now);
  const shieldCount = Number.isFinite(Number(summary.shieldCount)) ? Number(summary.shieldCount) : 1;
  const shieldMax = Number.isFinite(Number(summary.shieldMax)) ? Number(summary.shieldMax) : STREAK_SHIELD_MAX;

  let html = '';

  if (summary.dueCount > 0) {
    const retentionTier = getRetentionTier(summary.avgRetention);
    const subParts = [];
    if (summary.urgentCount > 0) subParts.push(`含 ${summary.urgentCount} 词遗忘高危`);
    if (summary.streakDays > 0) {
      subParts.push(`连续 ${summary.streakDays} 天 · 护盾 ${shieldCount}/${shieldMax}`);
    } else {
      subParts.push(`护盾 ${shieldCount}/${shieldMax}`);
    }
    if (summary.atRiskToday) {
      subParts.push('今日再学 1 局守住连胜');
    } else if (summary.urgentCount === 0 && summary.streakDays === 0) {
      subParts.unshift(`已追踪 ${summary.totalTracked} 词`);
    }

    html = `
      <div class="v5-srs-banner v10-srs-banner is-due" role="region" aria-label="今日跨天复习提醒">
        <div class="v5-srs-banner-main">
          <div class="v5-srs-banner-icon v10-srs-banner-icon is-due" aria-hidden="true">${ICON_CLOCK}</div>
          <div class="v5-srs-banner-copy">
            <div class="v5-srs-banner-title">
              今日待复习 <strong class="v5-hl-due">${summary.dueCount} 词</strong>
              <span class="v5-srs-dot">·</span>
              平均保持率 <strong class="v5-hl-ret ${retentionTier}">${summary.avgRetention}%</strong>
            </div>
            <div class="v5-srs-banner-sub">${escapeHtml(subParts.join(' · '))}</div>
          </div>
        </div>
        <div class="v5-srs-banner-actions">
          <button type="button" class="v10-rev-btn v10-rev-btn-primary v10-rev-btn-xs" data-srs-action="start-due">
            开启复习战
          </button>
          <button type="button" class="v10-rev-btn v10-rev-btn-sec v10-rev-btn-xs" data-srs-action="start-dictation">
            ${ICON_HEADPHONES}<span>听音复习</span>
          </button>
          <button type="button" class="v10-rev-btn v10-rev-btn-ghost v10-rev-btn-xs" data-srs-action="open-curve">
            复习曲线
          </button>
        </div>
      </div>
    `;
  } else if (summary.totalTracked > 0) {
    const nextText = stripLeadingDecor(summary.nextDueLabel) || '已全部长效铭刻';
    const clearSubParts = [
      `已追踪 ${summary.totalTracked} 词`,
      `保持率 ${summary.avgRetention}%`,
      `稳固 ${summary.stableCount} 词`
    ];
    if (summary.streakDays > 0) {
      clearSubParts.push(`连续 ${summary.streakDays} 天 · 护盾 ${shieldCount}/${shieldMax}`);
    } else {
      clearSubParts.push(`护盾 ${shieldCount}/${shieldMax}`);
    }
    if (summary.atRiskToday) {
      clearSubParts.push('今日再学 1 局守住连胜');
    }
    html = `
      <div class="v5-srs-banner v10-srs-banner is-clear" role="region" aria-label="跨天复习状态">
        <div class="v5-srs-banner-main">
          <div class="v5-srs-banner-icon v10-srs-banner-icon is-clear" aria-hidden="true">${ICON_CHECK}</div>
          <div class="v5-srs-banner-copy">
            <div class="v5-srs-banner-title">
              今日待复习已清零
              <span class="v5-srs-dot">·</span>
              下次复习 <strong class="v10-hl-accent">${escapeHtml(nextText)}</strong>
            </div>
            <div class="v5-srs-banner-sub">${escapeHtml(clearSubParts.join(' · '))}</div>
          </div>
        </div>
        <div class="v5-srs-banner-actions">
          <button type="button" class="v10-rev-btn v10-rev-btn-sec v10-rev-btn-xs" data-srs-action="start-ahead">
            巩固强化
          </button>
          <button type="button" class="v10-rev-btn v10-rev-btn-ghost v10-rev-btn-xs" data-srs-action="open-curve">
            复习曲线
          </button>
        </div>
      </div>
    `;
  } else {
    const emptyTailParts = [];
    if (summary.streakDays > 0) {
      emptyTailParts.push(`连续 ${summary.streakDays} 天 · 护盾 ${shieldCount}/${shieldMax}`);
    } else {
      emptyTailParts.push(`连胜护盾 ${shieldCount}/${shieldMax}`);
    }
    if (summary.atRiskToday) {
      emptyTailParts.push('今日再学 1 局守住连胜');
    }
    html = `
      <div class="v5-srs-banner v10-srs-banner is-empty" role="region" aria-label="跨天艾宾浩斯曲线说明">
        <div class="v5-srs-banner-main">
          <div class="v5-srs-banner-icon v10-srs-banner-icon is-empty" aria-hidden="true">${ICON_TREND}</div>
          <div class="v5-srs-banner-copy">
            <div class="v5-srs-banner-title">跨天艾宾浩斯曲线已就绪</div>
            <div class="v5-srs-banner-sub">
              完成任意 1 局对战，自动按 <strong>1→2→4→7→15→30 天</strong> 间隔排期巩固 · ${escapeHtml(emptyTailParts.join(' · '))}
            </div>
          </div>
        </div>
        <div class="v5-srs-banner-actions">
          <button type="button" class="v10-rev-btn v10-rev-btn-ghost v10-rev-btn-xs" data-srs-action="open-curve">
            查看曲线 →
          </button>
        </div>
      </div>
    `;
  }

  containerEl.innerHTML = html;

  containerEl.querySelector('[data-srs-action="start-due"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: false, includeUpcoming: true, mode: 'due' });
  });
  containerEl.querySelector('[data-srs-action="start-dictation"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: true, includeUpcoming: true, mode: 'due' });
  });
  containerEl.querySelector('[data-srs-action="start-ahead"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: false, includeUpcoming: true, mode: 'weakest' });
  });
  containerEl.querySelector('[data-srs-action="open-curve"]')?.addEventListener('click', () => {
    opts.onOpenSrsView?.();
  });

  return summary;
}

/**
 * Build pure native SVG Ebbinghaus Forgetting Curve vs LexiBlade SRS Curve chart.
 * 100% CSS-variable styled so light/dark theme switching updates live without re-rendering.
 */
function buildRetentionCurveSvg(curveData) {
  const uid = `v10srs${++svgInstanceSeq}`;
  const W = 580;
  const H = 252;
  const pad = { top: 20, right: 20, bottom: 34, left: 44 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const maxDays = curveData.maxDays || 30;

  // Power scale spreads early critical days (1, 2, 4, 7) clearly without crowding
  const xOf = day => {
    const t = Math.max(0, Math.min(1, day / maxDays));
    return pad.left + plotW * Math.pow(t, 0.58);
  };
  const yOf = pct => {
    const p = Math.max(0, Math.min(100, pct));
    return pad.top + plotH * (1 - p / 100);
  };
  const fmt = n => n.toFixed(1);

  const toPath = pts => pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${fmt(xOf(pt.day))},${fmt(yOf(pt.retention))}`)
    .join(' ');

  const unrevLine = toPath(curveData.unreviewed);
  const srsLine = toPath(curveData.withSrs);
  const baseY = fmt(yOf(0));
  const srsArea = `${srsLine} L${fmt(xOf(maxDays))},${baseY} L${fmt(xOf(0))},${baseY} Z`;
  const unrevArea = `${unrevLine} L${fmt(xOf(maxDays))},${baseY} L${fmt(xOf(0))},${baseY} Z`;

  const yTicks = [0, 25, 50, 75, 100];
  const xTicks = [0, 1, 2, 4, 7, 15, 30];

  const gridLinesSvg = yTicks.map(v => {
    const y = fmt(yOf(v));
    const lineClass = v === 0 ? 'v10-curve-axis' : 'v10-curve-grid';
    return `
      <line class="${lineClass}" x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" ${v === 0 ? '' : 'stroke-dasharray="3 4"'} />
      <text class="v10-curve-ylabel" x="${pad.left - 9}" y="${fmt(yOf(v) + 3.5)}" text-anchor="end">${v}%</text>
    `;
  }).join('');

  const xAxisSvg = xTicks.map(day => {
    const x = fmt(xOf(day));
    const label = day === 0 ? '初学' : `${day}日`;
    return `
      <line class="v10-curve-vgrid" x1="${x}" y1="${pad.top}" x2="${x}" y2="${H - pad.bottom}" />
      <line class="v10-curve-xtick" x1="${x}" y1="${H - pad.bottom}" x2="${x}" y2="${H - pad.bottom + 5}" />
      <text class="v10-curve-xlabel ${day === 0 ? 'is-origin' : ''}" x="${x}" y="${H - pad.bottom + 19}" text-anchor="middle">${label}</text>
    `;
  }).join('');

  const nodesSvg = (curveData.reviewNodes || []).map(node => {
    const cx = fmt(xOf(node.day));
    const cy = fmt(yOf(node.postRetention));
    const py = fmt(yOf(node.preRetention));
    return `
      <line class="v10-curve-jump" x1="${cx}" y1="${py}" x2="${cx}" y2="${cy}" stroke-dasharray="2 2" />
      <circle class="v10-curve-halo" cx="${cx}" cy="${cy}" r="6.5" />
      <circle class="v10-curve-dot" cx="${cx}" cy="${cy}" r="3.6">
        <title>${escapeHtml(node.stageLabel)}：复习拉升 ${node.preRetention}% → ${node.postRetention}%</title>
      </circle>
    `;
  }).join('');

  let userAnchorSvg = '';
  if (Number.isFinite(curveData.userAvgRetention)) {
    const ret = curveData.userAvgRetention;
    const uy = yOf(ret);
    const badgeH = 20;
    const badgeW = 112;
    const badgeX = W - pad.right - badgeW - 4;
    const rawBadgeY = uy - badgeH - 5;
    const badgeY = Math.max(pad.top + 2, Math.min(H - pad.bottom - badgeH - 4, rawBadgeY));
    userAnchorSvg = `
      <line class="v10-curve-anchor-line" x1="${pad.left}" y1="${fmt(uy)}" x2="${W - pad.right}" y2="${fmt(uy)}" stroke-dasharray="5 4" />
      <rect class="v10-curve-anchor-bg" x="${fmt(badgeX)}" y="${fmt(badgeY)}" width="${badgeW}" height="${badgeH}" rx="10" />
      <text class="v10-curve-anchor-text" x="${fmt(badgeX + badgeW / 2)}" y="${fmt(badgeY + 13.5)}" text-anchor="middle">当前均值 ${ret}%</text>
    `;
  }

  const dropX = fmt(xOf(13.5));
  const dropY = fmt(yOf(26));

  return `
    <svg class="v10-curve-svg" viewBox="0 0 ${W} ${H}" role="img"
         aria-label="艾宾浩斯遗忘曲线与LexiBlade跨天间隔巩固曲线对比图">
      <defs>
        <linearGradient id="${uid}-srs-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" class="v10-stop-srs-a" />
          <stop offset="55%" class="v10-stop-srs-b" />
          <stop offset="100%" class="v10-stop-srs-c" />
        </linearGradient>
        <linearGradient id="${uid}-srs-fill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" class="v10-stop-srs-fill-top" />
          <stop offset="100%" class="v10-stop-srs-fill-bot" />
        </linearGradient>
        <linearGradient id="${uid}-unrev-fill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" class="v10-stop-unrev-top" />
          <stop offset="100%" class="v10-stop-unrev-bot" />
        </linearGradient>
      </defs>

      ${gridLinesSvg}
      ${xAxisSvg}

      <path d="${unrevArea}" fill="url(#${uid}-unrev-fill)" />
      <path d="${srsArea}" fill="url(#${uid}-srs-fill)" />

      <path class="v10-curve-unrev-line" d="${unrevLine}" fill="none" stroke-dasharray="5 4" stroke-linecap="round" />
      <path class="v10-curve-srs-line" d="${srsLine}" fill="none" stroke="url(#${uid}-srs-stroke)" stroke-linejoin="round" stroke-linecap="round" />

      <text class="v10-curve-note" x="${dropX}" y="${dropY}" text-anchor="middle">无复习 7 日后跌破 22%</text>

      ${nodesSvg}
      ${userAnchorSvg}
    </svg>
  `;
}

/**
 * Build Stripe/Linear-style 7-day forecast bar chart markup.
 */
function buildForecastBarsHtml(forecast) {
  const maxCount = Math.max(1, ...forecast.map(d => d.count));
  const total7d = forecast.reduce((sum, d) => sum + d.count, 0);

  const barsHtml = forecast.map(day => {
    const heightPct = day.count > 0
      ? Math.max(10, Math.round((day.count / maxCount) * 100))
      : 0;
    const barClass = day.isToday
      ? (day.count > 0 ? 'is-today-due' : 'is-today-clear')
      : (day.count > 0 ? 'is-upcoming' : 'is-zero');

    return `
      <div class="v10-fc-col ${day.isToday ? 'is-today' : ''}" role="listitem">
        <span class="v10-fc-num ${day.count > 0 ? 'has-val' : ''}">${day.count}</span>
        <div class="v10-fc-track">
          <div class="v10-fc-bar ${barClass}" style="height: ${day.count > 0 ? `${heightPct}%` : '3px'}"
               title="${escapeHtml(day.label)} (${escapeHtml(day.dateStr)})：预计复习 ${day.count} 词"></div>
        </div>
        <strong class="v10-fc-day">${escapeHtml(day.label)}</strong>
        <span class="v10-fc-date">${escapeHtml(day.dateStr)}</span>
      </div>
    `;
  }).join('');

  const tipText = total7d > 0
    ? `未来 7 日累计排期 ${total7d} 词 · 每日 3 分钟即可保持 85%+ 长期留存`
    : '完成对战后，词汇将按遗忘临界点自动分散排入未来 7 日节奏';

  return `
    <div class="v10-fc-stage">
      <div class="v10-fc-gridlines" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <div class="v10-fc-bars" role="list" aria-label="未来7日待复习词汇分布">
        ${barsHtml}
      </div>
    </div>
    <div class="v10-viz-foot">${escapeHtml(tipText)}</div>
  `;
}

/**
 * Build a single de-noised Monkeytype/Linear-style vocabulary card inside #view-review.
 */
function buildWordCardHtml(record, now) {
  const retention = Number.isFinite(Number(record.retention))
    ? Number(record.retention)
    : computeRetention(record, now);
  const tier = getRetentionTier(retention);
  const tone = getScheduleTone(record, now);
  const stageLabel = record.stageLabel || SRS_STAGE_LABELS[record.stage] || SRS_STAGE_LABELS[0];
  const rawNextLabel = record.nextLabel || formatNextReviewLabel(record, now);
  const nextLabel = stripLeadingDecor(rawNextLabel) || '待排期';
  const isLongTerm = (Number(record.stage) || 0) >= 6;
  const sourceTag = [record.textbookName, record.unitName].filter(Boolean).join(' · ');

  return `
    <article class="v10-rev-word-card tone-${tone}" data-word="${escapeHtml(record.word)}">
      <div class="v10-rev-wc-top">
        <div class="v10-rev-wc-id">
          <div class="v10-rev-wc-wordline">
            <strong class="v10-rev-wc-word">${escapeHtml(record.word)}</strong>
            <button type="button" class="v10-rev-speak-btn" data-card-action="speak" data-word="${escapeHtml(record.word)}" title="朗读发音" aria-label="朗读 ${escapeHtml(record.word)}">
              ${ICON_SPEAKER}
            </button>
          </div>
          ${record.phonetic ? `<div class="v10-rev-wc-phonetic">${escapeHtml(record.phonetic)}</div>` : ''}
        </div>
        <span class="v10-rev-status-pill tone-${tone}">${escapeHtml(nextLabel)}</span>
      </div>

      <div class="v10-rev-wc-body">
        <div class="v10-rev-wc-zh" title="${escapeHtml(record.zh)}">${escapeHtml(record.zh)}</div>
        ${sourceTag ? `<div class="v10-rev-wc-source" title="${escapeHtml(sourceTag)}">${escapeHtml(sourceTag)}</div>` : ''}
      </div>

      <div class="v10-rev-wc-meter">
        <div class="v10-rev-wc-meter-head">
          <span class="v10-rev-wc-stage">第 ${record.stage} 阶 · ${escapeHtml(stageLabel)}</span>
          <strong class="v10-rev-ret-num ${tier}">${retention}%</strong>
        </div>
        <div class="v10-rev-ret-track" role="progressbar" aria-label="记忆保持率" aria-valuenow="${retention}" aria-valuemin="0" aria-valuemax="100">
          <div class="v10-rev-ret-fill ${tier}" style="width: ${retention}%"></div>
        </div>
      </div>

      <div class="v10-rev-wc-foot">
        <span class="v10-rev-wc-stats">巩固 ${record.reps || 0} 次${record.lapses > 0 ? ` · 回退 ${record.lapses}` : ''}</span>
        <div class="v10-rev-wc-actions">
          <button type="button" class="v10-rev-micro-btn" data-card-action="reset" data-word="${escapeHtml(record.word)}" title="重置为立刻到期，优先加练">
            加练
          </button>
          <button type="button" class="v10-rev-micro-btn ${isLongTerm ? 'is-mastered' : ''}" data-card-action="master" data-word="${escapeHtml(record.word)}" title="提升至第6阶 30日长效记忆">
            ${isLongTerm ? '已长效' : '标为长效'}
          </button>
        </div>
      </div>
    </article>
  `;
}

function buildEmptyTimelineHtml() {
  return `
    <div class="v10-rev-timeline" aria-label="标准艾宾浩斯科学复习节点">
      ${EBBINGHAUS_NODES.map(node => `
        <div class="v10-rev-tl-step">
          <span class="v10-rev-tl-day">${node.day}</span>
          <strong class="v10-rev-tl-title">${node.title}</strong>
          <span class="v10-rev-tl-desc">${node.desc}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function getFilteredWords(buckets, filterId, query) {
  let list = buckets.all;
  if (filterId === 'due') list = buckets.due;
  else if (filterId === 'risk') list = buckets.risk;
  else if (filterId === 'consolidating' || filterId === 'upcoming') list = buckets.consolidating;
  else if (filterId === 'stable') list = buckets.stable;

  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;

  return list.filter(w => {
    const wordStr = String(w.word || '').toLowerCase();
    const zhStr = String(w.zh || '').toLowerCase();
    const srcStr = `${w.textbookName || ''} ${w.unitName || ''}`.toLowerCase();
    return wordStr.includes(q) || zhStr.includes(q) || srcStr.includes(q);
  });
}

function getLocalYesterdayKey(nowTs) {
  const d = new Date(Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now());
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - 1);
  return toLocalDateKey(d.getTime());
}

/**
 * Build restrained V10 Streak & Shield status strip for #view-review.
 */
function buildStreakShieldStripHtml(streakStatus, now) {
  const days = Math.max(0, Number(streakStatus?.streakDays) || 0);
  const shieldCount = Number.isFinite(Number(streakStatus?.shieldCount))
    ? Number(streakStatus.shieldCount)
    : 1;
  const shieldMax = Number.isFinite(Number(streakStatus?.shieldMax))
    ? Number(streakStatus.shieldMax)
    : STREAK_SHIELD_MAX;
  const nextMilestoneDays = Math.max(1, Number(streakStatus?.nextMilestoneDays) || 3);
  const atRiskToday = Boolean(streakStatus?.atRiskToday);
  const last7Days = Array.isArray(streakStatus?.last7Days) ? streakStatus.last7Days : [];
  const yesterdayKey = getLocalYesterdayKey(now);
  const protectedYesterday = Boolean(
    streakStatus?.lastConsumedDate && streakStatus.lastConsumedDate === yesterdayKey
  );

  const milestoneText = shieldCount >= shieldMax
    ? `护盾已满（上限 ${shieldMax} 枚）`
    : `再连胜 ${nextMilestoneDays} 天 +1 盾`;

  const statusLabels = {
    studied: '已学习',
    shielded: '护盾守护',
    today_pending: '今日待学',
    missed: '未学习'
  };

  const dotsHtml = last7Days.map(item => {
    const status = item?.status || 'missed';
    const tip = `${item?.dateKey || ''} · ${statusLabels[status] || '未学习'}`;
    return `
      <div class="v10-rev-day-item is-${escapeHtml(status)}${item?.isToday ? ' is-today' : ''}"
           data-date-key="${escapeHtml(item?.dateKey || '')}"
           data-day-status="${escapeHtml(status)}"
           role="listitem"
           title="${escapeHtml(tip)}">
        <span class="v10-rev-day-dot is-${escapeHtml(status)}" aria-hidden="true">${status === 'shielded' ? ICON_SHIELD_MINI : ''}</span>
        <span class="v10-rev-day-label">${escapeHtml(item?.label || '')}</span>
      </div>
    `;
  }).join('');

  return `
    <section class="v10-rev-shield-bar" data-srs-shield-bar aria-label="连胜与护盾状态">
      <div class="v10-rev-shield-main">
        <div class="v10-rev-shield-summary">
          <div class="v10-rev-shield-headline">
            <span class="v10-rev-shield-streak-wrap">
              <span class="v10-rev-shield-kicker">连续学习</span>
              <strong class="v10-rev-shield-streak" data-srs-streak-days>${days} 天</strong>
            </span>
            <span class="v10-rev-shield-pill ${shieldCount === 0 ? 'is-empty' : ''}" data-srs-shield-count>
              🛡️ 护盾 ${shieldCount}/${shieldMax}
            </span>
            ${atRiskToday ? '<span class="v10-rev-shield-risk">今日再学 1 局守住连胜</span>' : ''}
          </div>
          <div class="v10-rev-shield-meta">
            <span>${escapeHtml(milestoneText)}</span>
            <span class="v10-rev-shield-sep" aria-hidden="true">·</span>
            <span>每日同卷 ≥A 每周额外 +1 盾</span>
          </div>
        </div>

        <div class="v10-rev-shield-week">
          <div class="v10-rev-week-dots" data-srs-last7 role="list" aria-label="近 7 天学习与护盾记录">
            ${dotsHtml}
          </div>
          <div class="v10-rev-week-legend" aria-hidden="true">
            <span class="v10-rev-wl-item is-studied"><i></i>已学</span>
            <span class="v10-rev-wl-item is-shielded"><i></i>护盾守护</span>
            <span class="v10-rev-wl-item is-missed"><i></i>待学/断档</span>
          </div>
        </div>
      </div>
      ${protectedYesterday ? `
        <div class="v10-rev-shield-notice" data-srs-shield-notice role="status">
          <span class="v10-rev-shield-notice-icon" aria-hidden="true">${ICON_SHIELD}</span>
          <span>连胜护盾已自动守住昨日断档，今日完成任意 1 局即可延续连胜</span>
        </div>
      ` : ''}
    </section>
  `;
}

function buildWordListRegionHtml({ hasWords, filteredWords, currentFilter, query, now, hasGoLobby }) {
  if (!hasWords) {
    return `
      <div class="v10-rev-empty">
        <div class="v10-rev-empty-kicker">EBBINGHAUS TIMELINE · READY</div>
        <h4>你的艾宾浩斯记忆图谱已就绪</h4>
        <p>完成任意 1 局词锋对决，系统将依据拼写与盲拼表现自动建档，并在 6 个抗遗忘黄金节点动态安排复习。</p>
        ${buildEmptyTimelineHtml()}
        ${hasGoLobby ? '<button type="button" class="v10-btn-primary v10-rev-empty-cta" data-srs-view-action="go-lobby">前往备战大厅开启首战 <span class="v10-arrow" aria-hidden="true">→</span></button>' : ''}
      </div>
    `;
  }

  if (filteredWords.length === 0) {
    const hasQuery = String(query || '').trim().length > 0;
    const emptyHints = {
      due: '当前没有今日到期词汇，记忆留存状态良好。你可以切换「巩固中」查看后续排期，或直接开启巩固强化战。',
      risk: '暂无遗忘高危词汇，所有已追踪单词保持率均处于安全区间。',
      consolidating: '暂无处于短期巩固阶段的词汇，可切换「全部」查看完整词库。',
      stable: '持续完成 1→2→4→7 日复习节点后，词汇将晋升至已稳固阶段。'
    };
    const msg = hasQuery
      ? `未找到匹配「${String(query).trim()}」的追踪词汇。`
      : (emptyHints[currentFilter] || '当前筛选条件下暂无词汇。');

    return `
      <div class="v10-rev-empty compact">
        <p>${escapeHtml(msg)}</p>
        <button type="button" class="v10-rev-btn v10-rev-btn-sec v10-rev-btn-xs" data-srs-view-action="reset-filter">
          重置筛选条件
        </button>
      </div>
    `;
  }

  return `
    <div class="v10-rev-word-grid">
      ${filteredWords.map(w => buildWordCardHtml(w, now)).join('')}
    </div>
  `;
}

/**
 * 2. Render full #view-review dashboard (Header + 4-Col Stripe KPI Strip + Dual Charts + Monkeytype Word Matrix).
 *
 * opts:
 * - store: SRSEngine instance (defaults to srsStore)
 * - now: timestamp ms (defaults to Date.now())
 * - filter: optional initial filter ('all' | 'due' | 'risk' | 'consolidating' | 'stable' | 'upcoming')
 * - onStartReview({ dictation, includeUpcoming, limit, mode }): launch review battle
 * - onSpeak(word): pronounce word
 * - onMarkMastered(word, record): optional callback after marking long-term
 * - onResetSchedule(word, record): optional callback after resetting to due
 * - onChange(): optional callback whenever SRS state mutates
 * - onGoLobby(): optional callback when user clicks lobby CTA
 */
export function renderSrsView(containerEl, opts = {}) {
  if (!containerEl) return null;
  const store = opts.store || srsStore;
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();

  const prevState = viewStateMap.get(containerEl) || { filter: 'all', query: '' };
  const rawFilter = opts._useInternalState
    ? prevState.filter
    : (opts.filter && opts.filter !== 'all' ? opts.filter : (prevState.filter || opts.filter || 'all'));
  const currentFilter = rawFilter === 'upcoming' ? 'consolidating' : rawFilter;
  const currentQuery = prevState.query || '';
  viewStateMap.set(containerEl, { filter: currentFilter, query: currentQuery });

  const summary = store.getSummary(now);
  const streakStatus = summary.streakStatus || store.getStreakStatus?.(now) || {
    streakDays: summary.streakDays || 0,
    shieldCount: Number.isFinite(Number(summary.shieldCount)) ? Number(summary.shieldCount) : 1,
    shieldMax: Number.isFinite(Number(summary.shieldMax)) ? Number(summary.shieldMax) : STREAK_SHIELD_MAX,
    studiedToday: Boolean(summary.studiedToday),
    atRiskToday: Boolean(summary.atRiskToday),
    protectedDates: [],
    lastConsumedDate: '',
    nextMilestoneTarget: 3,
    nextMilestoneDays: 3,
    last7Days: []
  };
  const forecast = store.getForecast7Days(now);
  const curveData = store.getRetentionCurveData(now);
  const allWords = store.getAllWords(now);
  const dueWords = allWords.filter(w => w.isDue);
  const riskWords = allWords.filter(isHighRiskWord);
  const consolidatingWords = allWords.filter(w => !w.isDue && w.stage < 4);
  const stableWords = allWords.filter(w => w.stage >= 4);

  const buckets = {
    all: allWords,
    due: dueWords,
    risk: riskWords,
    consolidating: consolidatingWords,
    stable: stableWords
  };

  const filteredWords = getFilteredWords(buckets, currentFilter, currentQuery);
  const hasWords = summary.totalTracked > 0;
  const retentionTier = hasWords ? getRetentionTier(summary.avgRetention) : 'neutral';

  const filterTabs = [
    { id: 'all', label: '全部', count: allWords.length },
    { id: 'due', label: '今日到期', count: dueWords.length },
    { id: 'risk', label: '遗忘高危', count: riskWords.length },
    { id: 'consolidating', label: '巩固中', count: consolidatingWords.length },
    { id: 'stable', label: '已稳固', count: stableWords.length }
  ];

  // Primary & secondary header CTAs (strictly 1 dominant Indigo CTA)
  let headerActionsHtml = '';
  if (!hasWords) {
    headerActionsHtml = `
      ${opts.onGoLobby
        ? `<button type="button" class="v10-btn-primary v10-rev-cta-main" data-srs-view-action="go-lobby">前往备战大厅开首战 <span class="v10-arrow" aria-hidden="true">→</span></button>`
        : `<button type="button" class="v10-btn-primary v10-rev-cta-main" data-srs-view-action="start-due" disabled>等待首次对战建档</button>`}
      <div class="v10-rev-sub-actions">
        <button type="button" class="lb-inpage-listen-btn" data-srs-view-action="radio-drill-srs" title="打开双轨随身听，先用磨耳朵热身词汇">
          <span>🎧 随身听磨耳朵热身</span>
        </button>
      </div>
    `;
  } else if (summary.dueCount > 0) {
    headerActionsHtml = `
      <button type="button" class="v10-btn-primary v10-rev-cta-main" data-srs-view-action="start-due">
        开启今日到期复习战 (${summary.dueCount} 词) <span class="v10-arrow" aria-hidden="true">→</span>
      </button>
      <div class="v10-rev-sub-actions">
        <button type="button" class="lb-inpage-listen-btn" data-srs-view-action="radio-drill-srs" title="打开双轨随身听，磨耳朵连播 SRS 到期词">
          <span>🎧 磨耳朵复习到期词</span>
        </button>
        <button type="button" class="v10-rev-btn v10-rev-btn-sec" data-srs-view-action="start-dictation">
          ${ICON_HEADPHONES}<span>听音盲拼</span>
        </button>
        <button type="button" class="v10-rev-btn v10-rev-btn-ghost" data-srs-view-action="start-weakest">
          薄弱词强化
        </button>
        ${opts.onGoLobby ? '<button type="button" class="v10-rev-btn v10-rev-btn-ghost" data-srs-view-action="go-lobby">返回大厅</button>' : ''}
      </div>
    `;
  } else {
    headerActionsHtml = `
      <button type="button" class="v10-btn-primary v10-rev-cta-main" data-srs-view-action="start-weakest">
        开启巩固强化战 <span class="v10-arrow" aria-hidden="true">→</span>
      </button>
      <div class="v10-rev-sub-actions">
        <button type="button" class="lb-inpage-listen-btn" data-srs-view-action="radio-drill-srs" title="打开双轨随身听，磨耳朵连播 SRS 词表">
          <span>🎧 磨耳朵复习到期词</span>
        </button>
        <button type="button" class="v10-rev-btn v10-rev-btn-sec" data-srs-view-action="start-dictation">
          ${ICON_HEADPHONES}<span>听音盲拼</span>
        </button>
        ${opts.onGoLobby ? '<button type="button" class="v10-rev-btn v10-rev-btn-ghost" data-srs-view-action="go-lobby">返回大厅</button>' : ''}
      </div>
    `;
  }

  // Due KPI status indicator dot (strictly functional)
  let dueDotClass = '';
  let dueSubText = '完成首局后自动生成今日队列';
  if (summary.urgentCount > 0) {
    dueDotClass = 'is-crimson';
    dueSubText = `含 ${summary.urgentCount} 词遗忘高危，建议优先巩固`;
  } else if (summary.dueCount > 0) {
    dueDotClass = 'is-amber';
    dueSubText = '黄金防遗忘临界点已到达';
  } else if (hasWords) {
    dueDotClass = 'is-emerald';
    const nextClean = stripLeadingDecor(summary.nextDueLabel) || '已全部长效';
    dueSubText = `今日已巩固 ${summary.reviewedTodayCount} 词 · 下次 ${nextClean}`;
  }

  const retentionSubText = !hasWords
    ? '尚无追踪词库数据'
    : (summary.avgRetention >= 75 ? '整体留存处于健康区间' : (summary.avgRetention >= 50 ? '部分词汇临近遗忘折点' : '建议立刻开启复习拉升留存'));

  const listContentHtml = buildWordListRegionHtml({
    hasWords,
    filteredWords,
    currentFilter,
    query: currentQuery,
    now,
    hasGoLobby: !!opts.onGoLobby
  });

  containerEl.innerHTML = `
    <div class="v10-rev-page">
      <!-- 1. Editorial Single-Focus Header -->
      <header class="v10-rev-header">
        <div class="v10-rev-header-copy">
          <div class="v10-eyebrow v10-rev-eyebrow">EBBINGHAUS SRS · 跨天抗遗忘中枢</div>
          <h2 class="v10-rev-title">遗忘曲线与复习工作台</h2>
          <p class="v10-rev-lead">基于 1 → 2 → 4 → 7 → 15 → 30 → 60 天科学复习间隔，动态追踪每个单词的记忆保持率并在临界点精准巩固。</p>
        </div>
        <div class="v10-rev-actions">
          ${headerActionsHtml}
        </div>
      </header>

      <!-- 2. Stripe-Style 4-Column Hairline KPI Strip -->
      <section class="v10-rev-kpi-strip" aria-label="跨天复习关键指标">
        <div class="v10-rev-kpi">
          <div class="v10-rev-kpi-head">
            <span class="v10-rev-kpi-label">今日待复习</span>
            ${dueDotClass ? `<span class="v10-rev-dot ${dueDotClass}" aria-hidden="true"></span>` : ''}
          </div>
          <div class="v10-rev-kpi-val-row">
            <strong class="v10-rev-kpi-num ${summary.dueCount > 0 ? (summary.urgentCount > 0 ? 'is-crimson' : 'is-amber') : ''}">${summary.dueCount}</strong>
            <span class="v10-rev-kpi-unit">词</span>
          </div>
          <span class="v10-rev-kpi-sub">${escapeHtml(dueSubText)}</span>
        </div>

        <div class="v10-rev-kpi">
          <div class="v10-rev-kpi-head">
            <span class="v10-rev-kpi-label">已稳固掌握</span>
          </div>
          <div class="v10-rev-kpi-val-row">
            <strong class="v10-rev-kpi-num">${summary.stableCount}</strong>
            <span class="v10-rev-kpi-unit">词</span>
          </div>
          <span class="v10-rev-kpi-sub">30 日长效铭刻 ${summary.permanentCount} 词</span>
        </div>

        <div class="v10-rev-kpi">
          <div class="v10-rev-kpi-head">
            <span class="v10-rev-kpi-label">平均记忆保持率</span>
          </div>
          <div class="v10-rev-kpi-val-row">
            <strong class="v10-rev-kpi-num ${hasWords ? `tier-${retentionTier}` : 'is-muted'}">${hasWords ? `${summary.avgRetention}%` : '—'}</strong>
          </div>
          <div class="v10-rev-kpi-bar-row">
            <div class="v10-rev-kpi-bar" aria-hidden="true">
              <div class="v10-rev-ret-fill ${retentionTier}" style="width: ${hasWords ? summary.avgRetention : 0}%"></div>
            </div>
            <span class="v10-rev-kpi-sub">${escapeHtml(retentionSubText)}</span>
          </div>
        </div>

        <div class="v10-rev-kpi">
          <div class="v10-rev-kpi-head">
            <span class="v10-rev-kpi-label">追踪词库总量</span>
          </div>
          <div class="v10-rev-kpi-val-row">
            <strong class="v10-rev-kpi-num">${summary.totalTracked}</strong>
            <span class="v10-rev-kpi-unit">词</span>
          </div>
          <span class="v10-rev-kpi-sub">${summary.streakDays > 0 ? `连续 ${summary.streakDays} 天 · 护盾 ${streakStatus.shieldCount}/${streakStatus.shieldMax}` : (hasWords ? `护盾 ${streakStatus.shieldCount}/${streakStatus.shieldMax} · 本地持久化排期` : `护盾 ${streakStatus.shieldCount}/${streakStatus.shieldMax} · 全考纲自动建档`)}</span>
        </div>
      </section>

      <!-- 2.5 Restrained Streak & Shield Status Bar -->
      ${buildStreakShieldStripHtml(streakStatus, now)}

      <!-- 3. Dual High-Signal Charts (Forgetting Curve + 7-Day Forecast) -->
      <section class="v10-rev-viz-grid" aria-label="遗忘曲线与未来7日负荷可视化">
        <article class="v10-rev-card">
          <div class="v10-rev-card-head">
            <div class="v10-rev-card-titles">
              <h3>艾宾浩斯遗忘曲线</h3>
              <p>自然遗忘衰减 vs 关键节点间隔巩固</p>
            </div>
            <div class="v10-rev-legend">
              <span class="v10-rev-legend-item is-unrev"><i></i>自然遗忘</span>
              <span class="v10-rev-legend-item is-srs"><i></i>间隔巩固</span>
              ${hasWords ? '<span class="v10-rev-legend-item is-anchor"><i></i>当前均值</span>' : ''}
            </div>
          </div>
          <div class="v10-rev-chart-box">
            ${buildRetentionCurveSvg(curveData)}
          </div>
        </article>

        <article class="v10-rev-card">
          <div class="v10-rev-card-head">
            <div class="v10-rev-card-titles">
              <h3>未来 7 日复习负荷</h3>
              <p>每日到期词量排期分布</p>
            </div>
            <span class="v10-rev-pill-meta ${forecast[0]?.count > 0 ? 'is-due' : ''}">今日 ${forecast[0]?.count ?? 0} 词</span>
          </div>
          <div class="v10-rev-chart-box v10-rev-fc-box">
            ${buildForecastBarsHtml(forecast)}
          </div>
        </article>
      </section>

      <!-- 4. Monkeytype-Style Vocabulary Tracking Matrix -->
      <section class="v10-rev-bank" aria-label="词库记忆追踪列表">
        <div class="v10-rev-bank-head">
          <div class="v10-rev-bank-title-row">
            <h3>词库记忆追踪</h3>
            <span class="v10-rev-bank-count" data-srs-match-count>${hasWords ? `${filteredWords.length} / ${allWords.length} 词` : '0 词'}</span>
          </div>

          ${hasWords ? `
            <div class="v10-rev-toolbar">
              <div class="v10-rev-seg" role="tablist" aria-label="词汇记忆状态筛选">
                ${filterTabs.map(tab => `
                  <button type="button" role="tab"
                          class="v10-rev-seg-btn ${currentFilter === tab.id ? 'active' : ''}"
                          aria-selected="${currentFilter === tab.id ? 'true' : 'false'}"
                          data-srs-filter="${tab.id}">
                    <span>${tab.label}</span>
                    <em class="v10-rev-seg-num">${tab.count}</em>
                  </button>
                `).join('')}
              </div>

              <label class="v10-rev-search-wrap">
                <span class="v10-rev-search-icon" aria-hidden="true">${ICON_SEARCH}</span>
                <input type="search"
                       class="v10-rev-search"
                       data-srs-search
                       value="${escapeHtml(currentQuery)}"
                       placeholder="搜索单词或释义…"
                       aria-label="搜索追踪词汇" />
              </label>
            </div>
          ` : ''}
        </div>

        <div class="v10-rev-list-host" data-srs-list-host>
          ${listContentHtml}
        </div>
      </section>
    </div>
  `;

  // Helper to bind dynamic events inside list host (word cards + empty/reset actions)
  const bindListEvents = () => {
    const listHost = containerEl.querySelector('[data-srs-list-host]');
    if (!listHost) return;

    listHost.querySelector('[data-srs-view-action="go-lobby"]')?.addEventListener('click', () => {
      opts.onGoLobby?.();
    });

    listHost.querySelector('[data-srs-view-action="reset-filter"]')?.addEventListener('click', () => {
      viewStateMap.set(containerEl, { filter: 'all', query: '' });
      renderSrsView(containerEl, { ...opts, filter: 'all', _useInternalState: true });
    });

    listHost.querySelectorAll('[data-card-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-card-action');
        const word = btn.getAttribute('data-word');
        if (!word) return;

        const actionNow = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
        if (action === 'speak') {
          opts.onSpeak?.(word);
          return;
        }
        if (action === 'reset') {
          const updated = store.resetWordSchedule(word, actionNow);
          opts.onResetSchedule?.(word, updated);
          opts.onChange?.();
          renderSrsView(containerEl, { ...opts, _useInternalState: true });
          return;
        }
        if (action === 'master') {
          const updated = store.markWordMastered(word, actionNow);
          opts.onMarkMastered?.(word, updated);
          opts.onChange?.();
          renderSrsView(containerEl, { ...opts, _useInternalState: true });
        }
      });
    });
  };

  // Bind header quick actions
  containerEl.querySelector('.v10-rev-header [data-srs-view-action="radio-drill-srs"]')?.addEventListener('click', () => {
    radioPlayer.startDrill({ source: 'srs', openDrawer: true, restart: true });
  });
  containerEl.querySelector('.v10-rev-header [data-srs-view-action="start-due"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: false, includeUpcoming: true, limit: 6, mode: 'due' });
  });
  containerEl.querySelector('.v10-rev-header [data-srs-view-action="start-dictation"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: true, includeUpcoming: true, limit: 6, mode: 'due' });
  });
  containerEl.querySelector('.v10-rev-header [data-srs-view-action="start-weakest"]')?.addEventListener('click', () => {
    opts.onStartReview?.({ dictation: false, includeUpcoming: true, limit: 6, mode: 'weakest' });
  });
  containerEl.querySelector('.v10-rev-header [data-srs-view-action="go-lobby"]')?.addEventListener('click', () => {
    opts.onGoLobby?.();
  });

  // Bind segmented filter pills (updates in-place smoothly)
  containerEl.querySelectorAll('[data-srs-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.getAttribute('data-srs-filter') || 'all';
      const st = viewStateMap.get(containerEl) || { filter: 'all', query: '' };
      viewStateMap.set(containerEl, { ...st, filter: nextFilter });

      containerEl.querySelectorAll('[data-srs-filter]').forEach(tab => {
        const isActive = tab.getAttribute('data-srs-filter') === nextFilter;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });

      const nextFiltered = getFilteredWords(buckets, nextFilter, st.query);
      const listHost = containerEl.querySelector('[data-srs-list-host]');
      const countEl = containerEl.querySelector('[data-srs-match-count]');
      if (countEl) countEl.textContent = `${nextFiltered.length} / ${allWords.length} 词`;
      if (listHost) {
        listHost.innerHTML = buildWordListRegionHtml({
          hasWords,
          filteredWords: nextFiltered,
          currentFilter: nextFilter,
          query: st.query,
          now,
          hasGoLobby: !!opts.onGoLobby
        });
        bindListEvents();
      }
    });
  });

  // Bind live search input without losing focus
  const searchInput = containerEl.querySelector('[data-srs-search]');
  searchInput?.addEventListener('input', () => {
    const nextQuery = searchInput.value;
    const st = viewStateMap.get(containerEl) || { filter: 'all', query: '' };
    viewStateMap.set(containerEl, { ...st, query: nextQuery });

    const nextFiltered = getFilteredWords(buckets, st.filter, nextQuery);
    const listHost = containerEl.querySelector('[data-srs-list-host]');
    const countEl = containerEl.querySelector('[data-srs-match-count]');
    if (countEl) countEl.textContent = `${nextFiltered.length} / ${allWords.length} 词`;
    if (listHost) {
      listHost.innerHTML = buildWordListRegionHtml({
        hasWords,
        filteredWords: nextFiltered,
        currentFilter: st.filter,
        query: nextQuery,
        now,
        hasGoLobby: !!opts.onGoLobby
      });
      bindListEvents();
    }
  });

  bindListEvents();

  return summary;
}

/**
 * 3. Render post-battle SRS schedule delta card inside Battle Report view.
 *
 * deltas: Array returned by srsStore.recordBattle(report)
 * opts:
 * - onOpenSrsView(): navigate to #view-review
 * - store: SRSEngine instance (defaults to srsStore)
 * - now: timestamp ms
 */
export function renderReportSrsDelta(containerEl, deltas = [], opts = {}) {
  if (!containerEl) return;
  const list = Array.isArray(deltas) ? deltas : [];
  const store = opts.store || srsStore;
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
  const summary = opts.summary || store.getSummary(now);

  if (list.length === 0) {
    containerEl.innerHTML = `
      <div class="v5-report-srs-card v10-report-srs is-empty">
        <div class="v5-rsrs-head">
          <div>
            <h4>跨天艾宾浩斯复习曲线</h4>
            <p>本局暂无已锻造词汇写入跨天排期，完成至少 1 词拼写即可自动纳入防遗忘曲线。</p>
          </div>
          <button type="button" class="v10-rev-btn v10-rev-btn-sec v10-rev-btn-xs" data-rsrs-action="open-curve">
            查看遗忘曲线 →
          </button>
        </div>
      </div>
    `;
    containerEl.querySelector('[data-rsrs-action="open-curve"]')?.addEventListener('click', () => {
      opts.onOpenSrsView?.();
    });
    return;
  }

  const promotedCount = list.filter(d => d.nextStage > d.prevStage).length;
  const lapseCount = list.filter(d => d.quality <= 2).length;

  const itemsHtml = list.map(d => {
    const stageLabel = d.stageLabel || SRS_STAGE_LABELS[d.nextStage] || SRS_STAGE_LABELS[0];
    const cleanNext = stripLeadingDecor(d.nextLabel);
    let badgeText = '巩固';
    let badgeTone = 'hold';
    if (d.quality <= 2) {
      badgeText = '优先重练';
      badgeTone = 'lapse';
    } else if (d.nextStage > d.prevStage) {
      badgeText = d.quality === 5 ? '完美升阶' : '升阶';
      badgeTone = 'up';
    }

    return `
      <div class="v5-rsrs-item tone-${badgeTone}">
        <div class="v5-rsrs-word-wrap">
          <strong class="v5-rsrs-word">${escapeHtml(d.word)}</strong>
          <span class="v5-rsrs-zh">${escapeHtml(d.zh || '')}</span>
        </div>
        <div class="v5-rsrs-schedule">
          <span class="v5-rsrs-arrow" aria-hidden="true">→</span>
          <strong class="v5-rsrs-next">${escapeHtml(cleanNext)}</strong>
          <span class="v5-rsrs-stage">${escapeHtml(stageLabel)}</span>
          <span class="v5-rsrs-pill ${badgeTone}">${badgeText}</span>
        </div>
      </div>
    `;
  }).join('');

  const subtitleParts = [`已写入 ${list.length} 词跨天排期`];
  if (promotedCount > 0) subtitleParts.push(`${promotedCount} 词升阶`);
  if (lapseCount > 0) subtitleParts.push(`${lapseCount} 词已置顶复训`);
  subtitleParts.push(`累计追踪 ${summary.totalTracked} 词`);

  containerEl.innerHTML = `
    <div class="v5-report-srs-card v10-report-srs">
      <div class="v5-rsrs-head">
        <div>
          <h4>本局跨天复习排期已更新</h4>
          <p>${escapeHtml(subtitleParts.join(' · '))}</p>
        </div>
        <button type="button" class="v10-rev-btn v10-rev-btn-sec v10-rev-btn-xs" data-rsrs-action="open-curve">
          查看遗忘曲线 →
        </button>
      </div>
      <div class="v5-rsrs-list">
        ${itemsHtml}
      </div>
    </div>
  `;

  containerEl.querySelector('[data-rsrs-action="open-curve"]')?.addEventListener('click', () => {
    opts.onOpenSrsView?.();
  });
}
