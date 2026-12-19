/**
 * LexiBlade V10 — Mistake Forge Studio (#view-mistakes)
 * Native ES Module · Zero External Dependencies · Strict XSS Escaping
 * Exports: renderMistakesVault(containerEl, opts)
 */

import { renderWeaponSVG, WEAPON_TYPES, ELEMENT_PALETTES } from './weapons-svg.js';
import { radioPlayer } from './radio-player.js';

const vaultStateMap = new WeakMap();
let svgUidSeq = 0;

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const STUBBORN_THRESHOLD = 3;

const VALID_WEAPON_SET = new Set(WEAPON_TYPES);
const VALID_ELEMENT_SET = new Set(Object.keys(ELEMENT_PALETTES));

// ==================== RESTRAINED LINEAR SVG ICONS ====================

const ICONS = {
  sword: `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 2.5L6.5 9.5"/><path d="M9.8 2.5h3.7v3.7"/><path d="M4.2 8.2l3.6 3.6"/><path d="M2.5 13.5l2.8-2.8"/></svg>`,
  target: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><circle cx="8" cy="8" r="3"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/></svg>`,
  speaker: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.4l3.3-2.7v9L4.9 9.8H2.5a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 .8-.8z"/><path d="M10.9 5.5a3.6 3.6 0 0 1 0 5"/><path d="M12.9 3.8a6 6 0 0 1 0 8.4"/></svg>`,
  search: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.2" cy="7.2" r="4.6"/><path d="M10.7 10.7l3.2 3.2"/></svg>`,
  xMark: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`,
  chevronDown: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 6.2L8 10l3.8-3.8"/></svg>`,
  check: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8"/></svg>`,
  checkShield: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8l7.5 3.1v5.7c0 4.9-3.2 8.7-7.5 10.1-4.3-1.4-7.5-5.2-7.5-10.1V5.9L12 2.8z"/><path d="M8.6 12.2l2.4 2.4 4.7-5"/></svg>`,
  bulb: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12.2h4M6.8 14.2h2.4"/><path d="M8 2a4.3 4.3 0 0 0-2.6 7.7c.4.3.6.8.6 1.3h4c0-.5.2-1 .6-1.3A4.3 4.3 0 0 0 8 2z"/></svg>`,
  skip: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 4.2L8.8 8l-5.3 3.8V4.2z"/><path d="M11.8 4.2v7.6"/></svg>`,
  arrowRight: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8h9"/><path d="M9 4.5L12.5 8 9 11.5"/></svg>`,
  info: `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 7.3v3.5"/><circle cx="8" cy="5.1" r="0.6" fill="currentColor" stroke="none"/></svg>`
};

// ==================== SAFE HELPERS ====================

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegex(str) {
  return String(str ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function speakWord(word, onSpeak) {
  const clean = String(word || '').trim();
  if (!clean) return;
  if (typeof onSpeak === 'function') {
    try {
      onSpeak(clean);
      return;
    } catch {
      // Fallback to native speechSynthesis
    }
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'en-US';
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Ignore audio errors in headless environments
  }
}

function normalizeMistakesList(rawMistakes) {
  let entries = [];
  if (Array.isArray(rawMistakes)) {
    entries = rawMistakes
      .filter(item => item && typeof item === 'object' && String(item.word || '').trim())
      .map((item, idx) => ({
        key: String(item.key ?? item.word).trim(),
        word: String(item.word).trim(),
        zh: String(item.zh || '').trim(),
        phonetic: String(item.phonetic || '').trim(),
        syllables: String(item.syllables || '').trim(),
        pos: String(item.pos || '').trim(),
        example: String(item.example || '').trim(),
        exampleZh: String(item.exampleZh || '').trim(),
        tip: String(item.tip || '').trim(),
        rootCause: String(item.rootCause || '').trim(),
        aiEnriched: Boolean(item.aiEnriched),
        weaponType: VALID_WEAPON_SET.has(item.weaponType) ? item.weaponType : 'blade',
        weaponName: String(item.weaponName || '').trim(),
        element: VALID_ELEMENT_SET.has(item.element) ? item.element : 'fire',
        wrongCount: Math.max(1, Math.floor(Number(item.wrongCount) || 1)),
        lastWrong: String(item.lastWrong || '').trim(),
        updatedAt: Number.isFinite(Number(item.updatedAt)) && Number(item.updatedAt) > 0
          ? Number(item.updatedAt)
          : 0,
        _order: idx
      }));
  } else if (rawMistakes && typeof rawMistakes === 'object') {
    entries = Object.entries(rawMistakes)
      .filter(([, item]) => item && typeof item === 'object' && String(item.word || '').trim())
      .map(([k, item], idx) => ({
        key: String(item.key ?? k).trim(),
        word: String(item.word).trim(),
        zh: String(item.zh || '').trim(),
        phonetic: String(item.phonetic || '').trim(),
        syllables: String(item.syllables || '').trim(),
        pos: String(item.pos || '').trim(),
        example: String(item.example || '').trim(),
        exampleZh: String(item.exampleZh || '').trim(),
        tip: String(item.tip || '').trim(),
        rootCause: String(item.rootCause || '').trim(),
        aiEnriched: Boolean(item.aiEnriched),
        weaponType: VALID_WEAPON_SET.has(item.weaponType) ? item.weaponType : 'blade',
        weaponName: String(item.weaponName || '').trim(),
        element: VALID_ELEMENT_SET.has(item.element) ? item.element : 'fire',
        wrongCount: Math.max(1, Math.floor(Number(item.wrongCount) || 1)),
        lastWrong: String(item.lastWrong || '').trim(),
        updatedAt: Number.isFinite(Number(item.updatedAt)) && Number(item.updatedAt) > 0
          ? Number(item.updatedAt)
          : 0,
        _order: idx
      }));
  }
  return entries;
}

function computeRecentKeySet(items, now) {
  const recentWithinWindow = items.filter(w => w.updatedAt > 0 && (now - w.updatedAt) <= RECENT_WINDOW_MS);
  if (recentWithinWindow.length > 0) {
    return new Set(recentWithinWindow.map(w => w.key));
  }
  // Legacy fallback: records without updatedAt or all older than 7 days -> top N most recent
  const sorted = items.slice().sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a._order - b._order;
  });
  const limit = Math.min(6, sorted.length);
  return new Set(sorted.slice(0, limit).map(w => w.key));
}

function formatRelativeUpdated(ts, now) {
  if (!ts || ts <= 0) return '';
  const diff = Math.max(0, now - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return mins <= 2 ? '刚刚' : `${mins} 分钟前`;
  const hrs = Math.floor(diff / 3600000);
  if (hrs < 24) return `${hrs} 小时前`;
  const days = Math.floor(diff / 86400000);
  if (days === 1) return '昨天';
  if (days <= 30) return `${days} 天前`;
  return '较早收录';
}

function sortItems(items, sortMode) {
  const arr = items.slice();
  if (sortMode === 'recent') {
    arr.sort((a, b) => {
      if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.word.localeCompare(b.word);
    });
    return arr;
  }
  if (sortMode === 'alpha') {
    arr.sort((a, b) => a.word.localeCompare(b.word));
    return arr;
  }
  // Default: 'wrong' (错次优先)
  arr.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.word.localeCompare(b.word);
  });
  return arr;
}

function filterAndSortItems(items, recentKeys, filter, query, sortMode) {
  let list = items;
  if (filter === 'stubborn') {
    list = list.filter(w => w.wrongCount >= STUBBORN_THRESHOLD);
  } else if (filter === 'recent') {
    list = list.filter(w => recentKeys.has(w.key));
  }

  const q = String(query || '').trim().toLowerCase();
  if (q) {
    list = list.filter(w =>
      w.word.toLowerCase().includes(q) ||
      w.zh.toLowerCase().includes(q) ||
      w.lastWrong.toLowerCase().includes(q) ||
      w.phonetic.toLowerCase().includes(q)
    );
  }

  return sortItems(list, sortMode);
}

function highlightWordInSentence(sentence, word) {
  const safeSentence = escapeHtml(sentence || '');
  const cleanWord = String(word || '').trim();
  if (!cleanWord) return safeSentence;
  const escapedWord = escapeHtml(cleanWord);
  try {
    const boundary = /^[a-zA-Z]+$/.test(cleanWord)
      ? `\\b(${escapeRegex(escapedWord)}[a-zA-Z]*)\\b`
      : `(${escapeRegex(escapedWord)})`;
    const re = new RegExp(boundary, 'i');
    if (re.test(safeSentence)) {
      return safeSentence.replace(re, '<mark class="v10-mis-ex-hl">$1</mark>');
    }
  } catch {
    // Fallback to plain escaped sentence
  }
  return safeSentence;
}

function buildClozeExampleHtml(sentence, word) {
  const safeSentence = escapeHtml(sentence || '');
  const cleanWord = String(word || '').trim();
  if (!safeSentence) return '';
  if (!cleanWord) return safeSentence;
  const escapedWord = escapeHtml(cleanWord);
  try {
    const boundary = /^[a-zA-Z]+$/.test(cleanWord)
      ? `\\b${escapeRegex(escapedWord)}[a-zA-Z]*\\b`
      : escapeRegex(escapedWord);
    const re = new RegExp(boundary, 'gi');
    if (re.test(safeSentence)) {
      return safeSentence.replace(re, '<span class="v10-mis-drill-cloze-blank">______</span>');
    }
  } catch {
    // Ignore regex issues
  }
  return safeSentence;
}

function buildDrillSlotsHtml(targetWord, typedValue, hintLevel) {
  const target = String(targetWord || '');
  const typed = String(typedValue || '');
  const chars = Array.from(target);
  const revealCount = hintLevel >= 2
    ? Math.max(2, Math.ceil(chars.length * 0.45))
    : (hintLevel === 1 ? Math.min(2, chars.length) : 1);

  return chars.map((ch, idx) => {
    if (ch === ' ') {
      return `<span class="v10-mis-slot is-space" aria-hidden="true"></span>`;
    }
    if (ch === '-' || ch === '\'') {
      return `<span class="v10-mis-slot is-hint">${escapeHtml(ch)}</span>`;
    }
    const typedCh = typed[idx];
    if (typedCh !== undefined) {
      return `<span class="v10-mis-slot is-filled">${escapeHtml(typedCh)}</span>`;
    }
    if (idx < revealCount) {
      return `<span class="v10-mis-slot is-hint">${escapeHtml(ch)}</span>`;
    }
    return `<span class="v10-mis-slot">_</span>`;
  }).join('');
}

function buildSpellingDiffHtml(typedRaw, targetRaw) {
  const typed = String(typedRaw || '').trim();
  const target = String(targetRaw || '').trim();
  const tLower = target.toLowerCase();
  const uLower = typed.toLowerCase();
  const maxLen = Math.max(typed.length, target.length);

  const spans = [];
  for (let i = 0; i < maxLen; i++) {
    const uCh = typed[i];
    const tCh = target[i];
    if (uCh !== undefined && tCh !== undefined) {
      if (uLower[i] === tLower[i]) {
        spans.push(`<span class="v10-mis-ch is-ok">${escapeHtml(uCh)}</span>`);
      } else {
        spans.push(`<span class="v10-mis-ch is-err">${escapeHtml(uCh)}</span>`);
      }
    } else if (uCh !== undefined) {
      spans.push(`<span class="v10-mis-ch is-err">${escapeHtml(uCh)}</span>`);
    } else {
      spans.push(`<span class="v10-mis-ch is-miss">·</span>`);
    }
  }
  return spans.join('');
}

function buildSkeletonHint(word) {
  const chars = Array.from(String(word || ''));
  return chars.map((ch, idx) => {
    if (ch === ' ' || ch === '-' || ch === '\'') return ch;
    if (idx === 0 || idx === chars.length - 1 || idx % 2 === 0) return ch;
    return '_';
  }).join(' ');
}

function getOrCreateState(containerEl) {
  let st = vaultStateMap.get(containerEl);
  if (!st) {
    st = {
      filter: 'all',
      sort: 'wrong',
      query: '',
      drillOpen: false,
      drillWordKey: null,
      drillInput: '',
      drillHintLevel: 0,
      drillFeedback: null,
      drillSessionCleared: 0,
      renderSeq: 0
    };
    vaultStateMap.set(containerEl, st);
  }
  return st;
}

// ==================== HTML BUILDERS ====================

function buildDrillPanelHtml(st, items, activeQueue) {
  if (!st.drillOpen) return '';

  const totalPending = items.length;
  const sessionCleared = st.drillSessionCleared || 0;
  const clearedBannerHtml = st.drillFeedback?.type === 'cleared'
    ? `
      <div class="v10-mis-drill-toast" role="status">
        ${ICONS.check}
        <span>已清零「${escapeHtml(st.drillFeedback.word)}」${st.drillFeedback.zh ? `（${escapeHtml(st.drillFeedback.zh)}）` : ''}，已移出错词本并记入掌握</span>
      </div>
    `
    : '';

  // All cleared completion card
  if (totalPending === 0) {
    return `
      <section class="v10-mis-drill-panel is-complete" data-mis-drill-panel aria-label="原地拼写清零台">
        ${clearedBannerHtml}
        <div class="v10-mis-drill-done">
          <div class="v10-mis-drill-done-copy">
            <div class="v10-mis-drill-done-icon">${ICONS.check}</div>
            <div>
              <h4>本轮错词已全部速测清零</h4>
              <p>${sessionCleared > 0 ? `本次速测共斩除 ${sessionCleared} 个顽固错词，记忆防线已全面加固。` : '当前错词队列为空，可前往大厅或复习曲线继续巩固。'}</p>
            </div>
          </div>
          <button type="button" class="v10-mis-btn v10-mis-btn-sec v10-mis-btn-xs" data-mis-drill-action="close">
            收起速测台
          </button>
        </div>
      </section>
    `;
  }

  const queue = activeQueue.length > 0 ? activeQueue : items;
  let currentIdx = queue.findIndex(w => w.key === st.drillWordKey);
  if (currentIdx === -1) {
    // Check in full items list (e.g., if user clicked a word then changed filter)
    const fallbackItem = items.find(w => w.key === st.drillWordKey);
    if (fallbackItem) {
      queue.unshift(fallbackItem);
      currentIdx = 0;
    } else {
      currentIdx = 0;
      st.drillWordKey = queue[0].key;
    }
  }
  const target = queue[currentIdx];
  const letterCount = target.word.replace(/\s+/g, '').length;
  const firstChar = target.word.charAt(0) || '';
  const isWrong = st.drillFeedback?.type === 'wrong' && st.drillFeedback.key === target.key;

  let hintHtml = '';
  if (st.drillHintLevel >= 1) {
    const prefixLen = target.word.length <= 3 ? 1 : 2;
    const prefixText = target.word.slice(0, prefixLen);
    const lines = [];
    lines.push(
      `<div>前缀提示：<strong>${escapeHtml(prefixText)}${'·'.repeat(Math.max(0, target.word.length - prefixLen))}</strong>${target.syllables ? ` · 音节结构 ${escapeHtml(target.syllables.replace(/[a-zA-Z]/g, (c, i) => (i < prefixLen ? c : '•')))}` : ''}</div>`
    );
    if (target.tip) {
      lines.push(`<div>记忆锚点：${escapeHtml(target.tip)}</div>`);
    }
    if (st.drillHintLevel >= 2) {
      if (target.example) {
        lines.push(`<div>例句挖空：${buildClozeExampleHtml(target.example, target.word)}${target.exampleZh ? ` <span style="color:var(--v10-ink-3)">(${escapeHtml(target.exampleZh)})</span>` : ''}</div>`);
      } else {
        lines.push(`<div>字母骨架：<strong>${escapeHtml(buildSkeletonHint(target.word))}</strong></div>`);
      }
    }
    hintHtml = `<div class="v10-mis-drill-hint-box">${lines.join('')}</div>`;
  }

  const diffHtml = isWrong
    ? `
      <div class="v10-mis-drill-diff" role="alert">
        <div class="v10-mis-drill-diff-title">拼写略有偏差，对照差异立即重输一次即可巩固：</div>
        <div class="v10-mis-diff-rows">
          <div class="v10-mis-diff-line">
            <span class="v10-mis-diff-tag">你的输入</span>
            <span class="v10-mis-diff-chars">${buildSpellingDiffHtml(st.drillFeedback.typed, target.word)}</span>
          </div>
          <div class="v10-mis-diff-line">
            <span class="v10-mis-diff-tag">正确拼写</span>
            <span class="v10-mis-diff-target">${escapeHtml(target.word)}</span>
            ${target.syllables ? `<span class="v10-mis-diff-syllables">(${escapeHtml(target.syllables)})</span>` : ''}
          </div>
        </div>
      </div>
    `
    : '';

  const hintBtnLabel = st.drillHintLevel === 0
    ? '看提示'
    : (st.drillHintLevel === 1 ? '更多提示' : '已显示提示');

  return `
    <section class="v10-mis-drill-panel" data-mis-drill-panel aria-label="原地拼写清零台">
      <div class="v10-mis-drill-head">
        <div class="v10-mis-drill-head-left">
          <span class="v10-mis-drill-badge">${ICONS.target}<span>原地速测清零</span></span>
          <span class="v10-mis-drill-progress">第 ${currentIdx + 1} / ${queue.length} 词</span>
          ${sessionCleared > 0 ? `<span class="v10-mis-drill-cleared-pill">${ICONS.check}<span>本次已清零 ${sessionCleared}</span></span>` : ''}
        </div>
        <div class="v10-mis-drill-head-right">
          <button type="button" class="v10-mis-btn v10-mis-btn-ghost v10-mis-btn-xs" data-mis-drill-action="close" aria-label="收起速测台">
            ${ICONS.xMark}<span>收起</span>
          </button>
        </div>
      </div>

      ${clearedBannerHtml}

      <div class="v10-mis-drill-body">
        <div class="v10-mis-drill-prompt-row">
          <div class="v10-mis-drill-meaning-group">
            <h3 class="v10-mis-drill-zh">${escapeHtml(target.zh || '请听音或结合提示盲拼出该单词')}</h3>
            <div class="v10-mis-drill-meta">
              ${target.pos ? `<span class="v10-mis-pos">${escapeHtml(target.pos)}</span>` : ''}
              ${target.phonetic ? `<span class="v10-mis-phonetic">${escapeHtml(target.phonetic)}</span>` : ''}
              <span class="v10-mis-wrong-badge ${target.wrongCount >= STUBBORN_THRESHOLD ? 'is-crimson' : 'is-amber'}">
                累计 ${target.wrongCount} 次
              </span>
            </div>
          </div>

          <button type="button" class="v10-mis-btn v10-mis-btn-sec v10-mis-btn-xs" data-mis-drill-action="speak" data-word="${escapeHtml(target.word)}">
            ${ICONS.speaker}<span>朗读发音</span>
          </button>
        </div>

        <div class="v10-mis-drill-slots-wrap">
          <div class="v10-mis-drill-slots" data-mis-drill-slots aria-hidden="true">
            ${buildDrillSlotsHtml(target.word, st.drillInput, st.drillHintLevel)}
          </div>
          <span class="v10-mis-drill-clue-text">${letterCount} 字母 · 首字母 ${escapeHtml(firstChar)}</span>
        </div>

        ${hintHtml}

        <form class="v10-mis-drill-form" data-mis-drill-form autocomplete="off" novalidate>
          <input
            type="text"
            class="v10-mis-drill-input${isWrong ? ' is-wrong' : ''}"
            data-mis-drill-input
            value="${escapeHtml(st.drillInput)}"
            placeholder="输入英文拼写，按 Enter 校验…"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            aria-label="输入目标单词拼写"
          />
          <button type="submit" class="v10-mis-btn v10-mis-btn-primary v10-mis-drill-submit">
            校验拼写
          </button>
        </form>

        ${diffHtml}

        <div class="v10-mis-drill-foot">
          <div class="v10-mis-drill-tools">
            <button
              type="button"
              class="v10-mis-btn v10-mis-btn-ghost v10-mis-btn-xs"
              data-mis-drill-action="hint"
              ${st.drillHintLevel >= 2 ? 'disabled' : ''}
            >
              ${ICONS.bulb}<span>${hintBtnLabel}</span>
            </button>
            <button
              type="button"
              class="v10-mis-btn v10-mis-btn-ghost v10-mis-btn-xs"
              data-mis-drill-action="skip"
              ${queue.length <= 1 ? 'disabled' : ''}
            >
              ${ICONS.skip}<span>跳过下一词</span>
            </button>
          </div>
          <span class="v10-mis-drill-tip">零倒计时无压巩固 · 拼对即自动移出错词本</span>
        </div>
      </div>
    </section>
  `;
}

function buildCardsHtml(items, filteredItems, st, now, grammarMistakeCount) {
  if (items.length === 0) {
    return `
      <div class="v10-mis-empty">
        <div class="v10-mis-empty-emblem">${ICONS.checkShield}</div>
        <h3>错词熔炉已清零</h3>
        <p>所有战斗与情景中的易错拼写均已彻底消化。继续前往大厅开启新教材对决，或检查跨天复习曲线稳固长时记忆。</p>
        <div class="v10-mis-empty-actions">
          <button type="button" class="v10-mis-btn v10-mis-btn-primary" data-mis-nav="lobby">
            前往备战大厅开战
          </button>
          <button type="button" class="v10-mis-btn v10-mis-btn-sec" data-mis-nav="review">
            查看复习曲线
          </button>
        </div>
        ${grammarMistakeCount > 0 ? `
          <div class="v10-mis-empty-grammar">
            <span>语法道场当前仍有 <strong>${grammarMistakeCount}</strong> 道待清零错题</span>
            <button type="button" class="v10-mis-empty-grammar-btn" data-mis-nav="grammar">
              一键前往语法错题本 ${ICONS.arrowRight}
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  if (filteredItems.length === 0) {
    return `
      <div class="v10-mis-nomatch">
        <p>当前筛选或搜索条件下没有匹配的错词。</p>
        <button type="button" class="v10-mis-btn v10-mis-btn-sec v10-mis-btn-xs" data-mis-action="reset-filters">
          重置筛选与搜索
        </button>
      </div>
    `;
  }

  return filteredItems.map(item => {
    const isStubborn = item.wrongCount >= STUBBORN_THRESHOLD;
    const isDrilling = st.drillOpen && st.drillWordKey === item.key;
    const relTime = formatRelativeUpdated(item.updatedAt, now);
    const uid = `v10mis-${++svgUidSeq}`;
    const cardClasses = [
      'v10-mis-card',
      isStubborn ? 'is-stubborn' : '',
      isDrilling ? 'is-drilling' : ''
    ].filter(Boolean).join(' ');

    const badgeClass = isStubborn ? 'is-crimson' : 'is-amber';
    const badgeLabel = isStubborn ? `高危 · ${item.wrongCount} 次` : `累计 ${item.wrongCount} 次`;

    return `
      <article class="${cardClasses}" data-mis-card-key="${escapeHtml(item.key)}">
        <div class="v10-mis-card-top">
          <div class="v10-mis-weapon-box" title="${escapeHtml(item.weaponName || item.word)}">
            ${renderWeaponSVG(item.weaponType, item.element, { size: 32, uid })}
          </div>
          <div class="v10-mis-card-id">
            <div class="v10-mis-word-row">
              <strong class="v10-mis-word">${escapeHtml(item.word)}</strong>
              <button
                type="button"
                class="v10-mis-speak-btn"
                data-mis-speak="${escapeHtml(item.word)}"
                aria-label="朗读 ${escapeHtml(item.word)}"
                title="朗读发音"
              >
                ${ICONS.speaker}
              </button>
            </div>
            ${(item.pos || item.phonetic || item.aiEnriched) ? `
              <div class="v10-mis-meta-row">
                ${item.pos ? `<span class="v10-mis-pos">${escapeHtml(item.pos)}</span>` : ''}
                ${item.phonetic ? `<span class="v10-mis-phonetic">${escapeHtml(item.phonetic)}</span>` : ''}
                ${item.aiEnriched ? `<span class="v10-mis-ai-badge" title="已由从简 AI 锻造助记与地道例句">✦ AI 助记</span>` : ''}
              </div>
            ` : ''}
          </div>
          <span class="v10-mis-wrong-badge ${badgeClass}">${badgeLabel}</span>
        </div>

        <div class="v10-mis-card-body">
          <div class="v10-mis-zh">${escapeHtml(item.zh || '暂无中文释义')}</div>

          ${(item.lastWrong || relTime) ? `
            <div class="v10-mis-diag">
              ${item.lastWrong ? `
                <span class="v10-mis-last-wrong-chip" title="曾误写: ${escapeHtml(item.lastWrong)}">
                  <span>曾误写</span>
                  <del>${escapeHtml(item.lastWrong)}</del>
                </span>
              ` : ''}
              ${relTime ? `<span class="v10-mis-updated-tag">${escapeHtml(relTime)}</span>` : ''}
            </div>
          ` : ''}

          ${item.tip ? `
            <div class="v10-mis-tip" title="${escapeHtml(item.tip)}">
              <span class="v10-mis-tip-icon" aria-hidden="true">💡</span>
              <span class="v10-mis-tip-text">${escapeHtml(item.tip)}</span>
            </div>
          ` : ''}

          ${item.example ? `
            <div class="v10-mis-example" title="${escapeHtml(item.example)}">
              <div class="v10-mis-example-en">${highlightWordInSentence(item.example, item.word)}</div>
              ${item.exampleZh ? `<div class="v10-mis-example-zh">${escapeHtml(item.exampleZh)}</div>` : ''}
            </div>
          ` : ''}
        </div>

        <div class="v10-mis-card-foot">
          <button type="button" class="v10-mis-card-btn is-drill" data-mis-drill-key="${escapeHtml(item.key)}">
            ${ICONS.target}<span>${isDrilling ? '正在速测' : '速测清零'}</span>
          </button>
          <button type="button" class="v10-mis-card-btn is-ai" data-mis-ai-key="${escapeHtml(item.key)}" title="调用从简 AI 诊断此词错因并锻造助记">
            <span>✦ AI 诊断</span>
          </button>
          <button type="button" class="v10-mis-card-btn mv-btn mv-btn-ask-ai" data-mv-action="ask-ai" data-mv-word="${escapeHtml(item.word)}" data-mv-key="${escapeHtml(item.key)}" title="向 AI 助教提问这个单词的词根、辨析与用法">
            <span>💬 问 AI</span>
          </button>
          <button type="button" class="v10-mis-card-btn is-master" data-mis-remove-key="${escapeHtml(item.key)}">
            ${ICONS.check}<span>已掌握</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

// ==================== MAIN EXPORT ====================

/**
 * Render the V10 Mistake Forge Studio inside containerEl.
 *
 * @param {HTMLElement} containerEl
 * @param {object} opts
 */
export function renderMistakesVault(containerEl, opts = {}) {
  if (!containerEl) return;

  const st = getOrCreateState(containerEl);
  const myRenderSeq = ++st.renderSeq;
  const now = Date.now();

  const items = normalizeMistakesList(opts.mistakes);
  const totalCount = items.length;
  const stubbornItems = items.filter(w => w.wrongCount >= STUBBORN_THRESHOLD);
  const stubbornCount = stubbornItems.length;
  const totalWrongs = items.reduce((sum, w) => sum + w.wrongCount, 0);
  const recentKeys = computeRecentKeySet(items, now);
  const recentCount = recentKeys.size;
  const grammarMistakeCount = Math.max(0, Math.floor(Number(opts.grammarMistakeCount) || 0));

  const noticeMessage = String(opts.noticeMessage || '').trim();
  const noticeTone = opts.noticeTone === 'warn' || opts.noticeTone === 'success' ? opts.noticeTone : 'info';
  const clearArmed = Boolean(opts.clearArmed);

  // If filter is 'stubborn' and stubborn became 0 after clearing, gently reset to 'all'
  if (st.filter === 'stubborn' && stubbornCount === 0 && totalCount > 0) {
    st.filter = 'all';
  }
  if (totalCount === 0) {
    st.filter = 'all';
    st.query = '';
  }

  // Capture focus & caret before re-rendering
  let focusSnapshot = null;
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  if (activeEl && containerEl.contains(activeEl)) {
    if (activeEl.matches('[data-mis-search]')) {
      focusSnapshot = {
        selector: '[data-mis-search]',
        start: typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null,
        end: typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null
      };
    } else if (activeEl.matches('[data-mis-drill-input]')) {
      focusSnapshot = {
        selector: '[data-mis-drill-input]',
        start: typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null,
        end: typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null
      };
    }
  }

  const filteredItems = filterAndSortItems(items, recentKeys, st.filter, st.query, st.sort);

  // KPI derived text & semantic classes
  const kpi1Dot = totalCount === 0 ? 'is-emerald' : (stubbornCount > 0 ? 'is-crimson' : 'is-amber');
  const kpi1NumCls = totalCount === 0 ? 'is-emerald' : '';
  const kpi1Sub = totalCount === 0
    ? '已全部清零 · 无拼写积压'
    : (totalCount < 4 ? '少于 4 词 · 开战自动混入单元词' : `待巩固 ${totalCount - stubbornCount} 词 · 高危 ${stubbornCount} 词`);

  const kpi2Dot = stubbornCount > 0 ? 'is-crimson' : '';
  const kpi2NumCls = stubbornCount > 0 ? 'is-crimson' : 'is-muted';
  const kpi2Sub = stubbornCount > 0 ? '累计误拼 ≥ 3 次 · 建议优先清零' : '暂无高频顽固错词';

  const kpi3Dot = totalWrongs > 0 ? 'is-amber' : '';
  const kpi3NumCls = totalWrongs > 0 ? '' : 'is-muted';
  const kpi3Sub = totalCount === 0
    ? '继续保持零错防线'
    : (totalCount < 4 ? '复仇局将自动补齐为 4–6 词特训' : '推荐先速测高危词，再开启复仇局');

  const kpi4Dot = grammarMistakeCount > 0 ? 'is-amber' : 'is-emerald';
  const kpi4NumCls = grammarMistakeCount > 0 ? 'is-amber' : 'is-emerald';

  const noticeClass = [
    'mistakes-notice',
    'v10-mis-notice',
    noticeTone === 'warn' ? 'warn is-warn' : (noticeTone === 'success' ? 'is-success' : 'is-info'),
    noticeMessage ? '' : 'hidden'
  ].filter(Boolean).join(' ');

  const clearBtnClass = [
    'v10-mis-btn',
    'v10-mis-btn-danger-text',
    'v10-mis-btn-xs',
    clearArmed ? 'btn-danger-confirm' : '',
    totalCount === 0 && !clearArmed ? 'is-quiet' : ''
  ].filter(Boolean).join(' ');

  const drillToggleBtnClass = [
    'v10-mis-btn',
    'v10-mis-btn-sec',
    'v10-mis-btn-xs',
    st.drillOpen ? 'is-active' : ''
  ].filter(Boolean).join(' ');

  const toolbarHtml = totalCount > 0
    ? `
      <div class="v10-mis-toolbar">
        <div class="v10-mis-toolbar-left">
          <div class="v10-mis-seg" role="tablist" aria-label="错词筛选">
            <button
              type="button"
              role="tab"
              aria-selected="${st.filter === 'all' ? 'true' : 'false'}"
              class="v10-mis-seg-btn${st.filter === 'all' ? ' active' : ''}"
              data-mis-filter="all"
            >
              <span>全部</span>
              <em class="v10-mis-seg-num">${totalCount}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${st.filter === 'stubborn' ? 'true' : 'false'}"
              class="v10-mis-seg-btn is-stubborn-tab${st.filter === 'stubborn' ? ' active' : ''}"
              data-mis-filter="stubborn"
            >
              <span>高危顽固 ≥3次</span>
              <em class="v10-mis-seg-num${stubbornCount > 0 ? ' has-alert' : ''}">${stubbornCount}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${st.filter === 'recent' ? 'true' : 'false'}"
              class="v10-mis-seg-btn${st.filter === 'recent' ? ' active' : ''}"
              data-mis-filter="recent"
            >
              <span>近期收录</span>
              <em class="v10-mis-seg-num">${recentCount}</em>
            </button>
          </div>
          <span class="v10-mis-match-count" data-mis-match-count>${filteredItems.length} / ${totalCount} 词</span>
        </div>

        <div class="v10-mis-toolbar-right">
          <div class="v10-mis-search-wrap">
            <span class="v10-mis-search-icon" aria-hidden="true">${ICONS.search}</span>
            <input
              type="text"
              class="v10-mis-search"
              data-mis-search
              value="${escapeHtml(st.query)}"
              placeholder="搜索英文、中文或误写…"
              aria-label="搜索错词"
            />
            <button
              type="button"
              class="v10-mis-search-clear${st.query ? '' : ' hidden'}"
              data-mis-search-clear
              aria-label="清除搜索"
            >
              ${ICONS.xMark}
            </button>
          </div>

          <div class="v10-mis-sort-wrap">
            <select class="v10-mis-sort" data-mis-sort aria-label="排序方式">
              <option value="wrong"${st.sort === 'wrong' ? ' selected' : ''}>错次优先</option>
              <option value="recent"${st.sort === 'recent' ? ' selected' : ''}>最近出错</option>
              <option value="alpha"${st.sort === 'alpha' ? ' selected' : ''}>字母 A-Z</option>
            </select>
            <span class="v10-mis-sort-caret" aria-hidden="true">${ICONS.chevronDown}</span>
          </div>
        </div>
      </div>
    `
    : '';

  containerEl.innerHTML = `
    <div class="v10-mis-page">
      <!-- 1. V10 Minimalist Header -->
      <header class="v10-mis-header">
        <div class="v10-mis-header-copy">
          <div class="v10-eyebrow v10-mis-eyebrow">MISTAKE FORGE · 错词熔炉</div>
          <h2 class="v10-mis-title">错词熔炉</h2>
          <p class="v10-mis-lead">自动沉淀战斗与情景中的拼错及低熟练度单词，支持原地速测清零或一键复仇特训。</p>
        </div>

        <div class="v10-mis-actions">
          <button id="btn-battle-mistakes" type="button" class="v10-mis-btn v10-mis-btn-primary v10-mis-cta-main">
            ${ICONS.sword}
            <span>开启错词复仇局</span>
            ${totalCount > 0 ? `<span class="v10-mis-cta-count">${totalCount} 词</span>` : ''}
          </button>

          <div class="v10-mis-sub-actions">
            <button
              type="button"
              class="lb-inpage-listen-btn"
              data-mis-action="radio-drill-mistakes"
              title="打开双轨随身听，用私人词单磨耳朵连播错词"
            >
              <span>🎧 磨耳朵连播错词</span>
            </button>

            ${totalCount > 0 ? `
              <button
                type="button"
                class="v10-mis-btn v10-mis-btn-ai v10-mis-btn-xs"
                data-mis-action="ai-coach-all"
              >
                <span>✦ AI 错因微故事</span>
              </button>
            ` : ''}

            <button
              type="button"
              class="${drillToggleBtnClass}"
              data-mis-action="toggle-drill"
              ${totalCount === 0 && !st.drillOpen ? 'disabled' : ''}
            >
              ${ICONS.target}
              <span>${st.drillOpen ? '收起速测台' : '原地速测清零'}</span>
            </button>

            <button id="btn-clear-mistakes" type="button" class="${clearBtnClass}">
              ${clearArmed ? '再次点击确认清空' : '清空错词本'}
            </button>
          </div>
        </div>
      </header>

      <!-- 2. Notice Bar (Stable ID #mistakes-notice) -->
      <div id="mistakes-notice" class="${noticeClass}" role="status" aria-live="polite">
        ${noticeMessage ? `${ICONS.info}<span>${escapeHtml(noticeMessage)}</span>` : ''}
      </div>

      <!-- 3. 4-Column Stripe Hairline KPI Strip -->
      <section class="v10-mis-kpi-strip" aria-label="错词核心指标">
        <div class="v10-mis-kpi">
          <div class="v10-mis-kpi-head">
            <span class="v10-mis-kpi-label">待清零错词</span>
            <span class="v10-mis-dot ${kpi1Dot}" aria-hidden="true"></span>
          </div>
          <div class="v10-mis-kpi-val-row">
            <strong class="v10-mis-kpi-num ${kpi1NumCls}">${totalCount}</strong>
            <span class="v10-mis-kpi-unit">词</span>
          </div>
          <div class="v10-mis-kpi-sub${totalCount === 0 ? ' is-emerald' : ''}">${escapeHtml(kpi1Sub)}</div>
        </div>

        <div class="v10-mis-kpi">
          <div class="v10-mis-kpi-head">
            <span class="v10-mis-kpi-label">顽固高危词</span>
            <span class="v10-mis-dot ${kpi2Dot}" aria-hidden="true"></span>
          </div>
          <div class="v10-mis-kpi-val-row">
            <strong class="v10-mis-kpi-num ${kpi2NumCls}">${stubbornCount}</strong>
            <span class="v10-mis-kpi-unit">词</span>
          </div>
          <div class="v10-mis-kpi-sub">${escapeHtml(kpi2Sub)}</div>
        </div>

        <div class="v10-mis-kpi">
          <div class="v10-mis-kpi-head">
            <span class="v10-mis-kpi-label">累计误拼次数</span>
            <span class="v10-mis-dot ${kpi3Dot}" aria-hidden="true"></span>
          </div>
          <div class="v10-mis-kpi-val-row">
            <strong class="v10-mis-kpi-num ${kpi3NumCls}">${totalWrongs}</strong>
            <span class="v10-mis-kpi-unit">次</span>
          </div>
          <div class="v10-mis-kpi-sub">${escapeHtml(kpi3Sub)}</div>
        </div>

        <div class="v10-mis-kpi">
          <div class="v10-mis-kpi-head">
            <span class="v10-mis-kpi-label">语法待清零</span>
            <span class="v10-mis-dot ${kpi4Dot}" aria-hidden="true"></span>
          </div>
          <div class="v10-mis-kpi-val-row">
            <strong class="v10-mis-kpi-num ${kpi4NumCls}">${grammarMistakeCount}</strong>
            <span class="v10-mis-kpi-unit">题</span>
          </div>
          <div class="v10-mis-kpi-sub-row">
            ${grammarMistakeCount > 0 ? `
              <button type="button" class="v10-mis-kpi-link" data-mis-nav="grammar">
                <span>去语法道场清零</span>
                <span aria-hidden="true">→</span>
              </button>
            ` : `
              <span>句法零积压</span>
              <span aria-hidden="true">·</span>
              <button type="button" class="v10-mis-kpi-link" data-mis-nav="grammar">
                <span>去语法道场</span>
                <span aria-hidden="true">→</span>
              </button>
            `}
          </div>
        </div>
      </section>

      <!-- 4. On-Demand Inline Spelling Drill Host -->
      <div data-mis-drill-host>
        ${buildDrillPanelHtml(st, items, filteredItems)}
      </div>

      <!-- 5. Mistakes Vault Workspace & Cards Grid -->
      <section class="v10-mis-vault${totalCount === 0 ? ' is-empty-vault' : ''}" aria-label="错词卡片清单">
        ${toolbarHtml}
        <div id="mistakes-list" class="v10-mis-grid${totalCount === 0 || filteredItems.length === 0 ? ' is-single-col' : ''}">
          ${buildCardsHtml(items, filteredItems, st, now, grammarMistakeCount)}
        </div>
      </section>
    </div>
  `;

  // ==================== IN-PLACE UPDATE HELPERS ====================

  function getCurrentFiltered() {
    return filterAndSortItems(items, recentKeys, st.filter, st.query, st.sort);
  }

  function updateGridInPlace() {
    const nextFiltered = getCurrentFiltered();
    const listEl = containerEl.querySelector('#mistakes-list');
    const countEl = containerEl.querySelector('[data-mis-match-count]');
    if (countEl) countEl.textContent = `${nextFiltered.length} / ${totalCount} 词`;
    if (listEl) {
      listEl.classList.toggle('is-single-col', totalCount === 0 || nextFiltered.length === 0);
      listEl.innerHTML = buildCardsHtml(items, nextFiltered, st, Date.now(), grammarMistakeCount);
      bindCardEvents();
    }
  }

  function updateDrillInPlace({ focusInput = false, scrollIntoView = false } = {}) {
    const drillHost = containerEl.querySelector('[data-mis-drill-host]');
    const toggleBtn = containerEl.querySelector('[data-mis-action="toggle-drill"]');
    const currentFiltered = getCurrentFiltered();

    if (toggleBtn) {
      toggleBtn.classList.toggle('is-active', st.drillOpen);
      toggleBtn.disabled = totalCount === 0 && !st.drillOpen;
      const span = toggleBtn.querySelector('span');
      if (span) span.textContent = st.drillOpen ? '收起速测台' : '原地速测清零';
    }

    if (drillHost) {
      drillHost.innerHTML = buildDrillPanelHtml(st, items, currentFiltered);
      bindDrillEvents();
    }

    // Sync card highlight state without disturbing search input
    containerEl.querySelectorAll('.v10-mis-card').forEach(card => {
      const key = card.getAttribute('data-mis-card-key');
      const isActive = st.drillOpen && key === st.drillWordKey;
      card.classList.toggle('is-drilling', isActive);
      const drillBtnSpan = card.querySelector('[data-mis-drill-key] span');
      if (drillBtnSpan) drillBtnSpan.textContent = isActive ? '正在速测' : '速测清零';
    });

    if (scrollIntoView && drillHost) {
      try {
        drillHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch {
        // Ignore in headless environments
      }
    }

    if (focusInput) {
      const inputEl = containerEl.querySelector('[data-mis-drill-input]');
      if (inputEl) {
        try {
          inputEl.focus({ preventScroll: true });
        } catch {
          inputEl.focus();
        }
      }
    }
  }

  function openDrillForWord(targetKey, { shouldSpeak = true, scrollIntoView = false } = {}) {
    if (items.length === 0) return;
    const currentFiltered = getCurrentFiltered();
    const queue = currentFiltered.length > 0 ? currentFiltered : items;
    const found = (targetKey && items.find(w => w.key === targetKey)) || queue[0];
    if (!found) return;

    st.drillOpen = true;
    st.drillWordKey = found.key;
    st.drillInput = '';
    st.drillHintLevel = 0;
    st.drillFeedback = null;

    updateDrillInPlace({ focusInput: true, scrollIntoView });
    if (shouldSpeak) {
      speakWord(found.word, opts.onSpeak);
    }
  }

  function bindDrillEvents() {
    const panel = containerEl.querySelector('[data-mis-drill-panel]');
    if (!panel) return;

    panel.querySelector('[data-mis-drill-action="close"]')?.addEventListener('click', () => {
      st.drillOpen = false;
      st.drillInput = '';
      st.drillFeedback = null;
      updateDrillInPlace();
    });

    panel.querySelector('[data-mis-drill-action="speak"]')?.addEventListener('click', (e) => {
      const w = e.currentTarget.getAttribute('data-word');
      if (w) speakWord(w, opts.onSpeak);
      const inp = panel.querySelector('[data-mis-drill-input]');
      inp?.focus();
    });

    panel.querySelector('[data-mis-drill-action="hint"]')?.addEventListener('click', () => {
      st.drillHintLevel = Math.min(2, (st.drillHintLevel || 0) + 1);
      updateDrillInPlace({ focusInput: true });
    });

    panel.querySelector('[data-mis-drill-action="skip"]')?.addEventListener('click', () => {
      const currentFiltered = getCurrentFiltered();
      const queue = currentFiltered.length > 0 ? currentFiltered : items;
      if (queue.length <= 1) return;
      const idx = queue.findIndex(w => w.key === st.drillWordKey);
      const nextItem = queue[(idx + 1) % queue.length];
      if (!nextItem) return;
      st.drillWordKey = nextItem.key;
      st.drillInput = '';
      st.drillHintLevel = 0;
      st.drillFeedback = null;
      updateDrillInPlace({ focusInput: true });
      speakWord(nextItem.word, opts.onSpeak);
    });

    const inputEl = panel.querySelector('[data-mis-drill-input]');
    inputEl?.addEventListener('input', () => {
      st.drillInput = inputEl.value;
      inputEl.classList.remove('is-wrong');
      const target = items.find(w => w.key === st.drillWordKey);
      const slotsEl = panel.querySelector('[data-mis-drill-slots]');
      if (target && slotsEl) {
        slotsEl.innerHTML = buildDrillSlotsHtml(target.word, st.drillInput, st.drillHintLevel);
      }
    });

    const formEl = panel.querySelector('[data-mis-drill-form]');
    formEl?.addEventListener('submit', (e) => {
      e.preventDefault();
      const target = items.find(w => w.key === st.drillWordKey);
      if (!target) return;

      const typed = String(inputEl?.value ?? st.drillInput ?? '').trim();
      if (!typed) {
        inputEl?.focus();
        return;
      }

      if (typed.toLowerCase() === target.word.trim().toLowerCase()) {
        // Pick next word in queue before notifying parent
        const currentFiltered = getCurrentFiltered();
        const queue = currentFiltered.length > 0 ? currentFiltered : items;
        const remaining = queue.filter(w => w.key !== target.key);
        const fallbackRemaining = items.filter(w => w.key !== target.key);
        const nextCandidate = remaining[0] || fallbackRemaining[0] || null;

        st.drillSessionCleared = (st.drillSessionCleared || 0) + 1;
        st.drillWordKey = nextCandidate ? nextCandidate.key : null;
        st.drillInput = '';
        st.drillHintLevel = 0;
        st.drillFeedback = {
          type: 'cleared',
          word: target.word,
          zh: target.zh,
          key: target.key
        };

        const seqBefore = st.renderSeq;
        opts.onDrillWordCleared?.(target.key);

        // If parent did not synchronously re-render, update local view cleanly
        if (st.renderSeq === seqBefore) {
          const remainingLocal = items.filter(w => w.key !== target.key);
          renderMistakesVault(containerEl, {
            ...opts,
            mistakes: remainingLocal
          });
        } else {
          // Parent re-rendered; ensure drill input receives focus if still drilling
          const freshInput = containerEl.querySelector('[data-mis-drill-input]');
          if (freshInput) {
            try {
              freshInput.focus({ preventScroll: true });
            } catch {
              freshInput.focus();
            }
          }
        }
        return;
      }

      // Wrong spelling -> gentle char-by-char diagnostic feedback, ready to retype
      st.drillInput = typed;
      st.drillFeedback = {
        type: 'wrong',
        key: target.key,
        typed,
        target: target.word
      };
      updateDrillInPlace({ focusInput: true });
      const freshInput = containerEl.querySelector('[data-mis-drill-input]');
      if (freshInput) {
        try {
          freshInput.select();
        } catch {
          // Ignore selection errors
        }
      }
    });
  }

  function bindCardEvents() {
    containerEl.querySelectorAll('[data-mis-speak]').forEach(btn => {
      btn.addEventListener('click', () => {
        const w = btn.getAttribute('data-mis-speak');
        if (w) speakWord(w, opts.onSpeak);
      });
    });

    containerEl.querySelectorAll('[data-mis-drill-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-mis-drill-key');
        openDrillForWord(key, { shouldSpeak: true, scrollIntoView: true });
      });
    });

    containerEl.querySelectorAll('[data-mis-ai-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-mis-ai-key');
        const found = items.find(w => w.key === key);
        if (found) opts.onAiCoachWord?.(found);
      });
    });

    containerEl.querySelectorAll('[data-mv-action="ask-ai"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-mv-key');
        const wordAttr = btn.getAttribute('data-mv-word');
        const found = items.find(w => (key && w.key === key) || (wordAttr && w.word === wordAttr));
        if (!found) return;
        if (typeof opts.onAskAiWord === 'function') {
          opts.onAskAiWord(found);
          return;
        }
        window.dispatchEvent(new CustomEvent('lexiblade:open-ai-studio', {
          detail: {
            tab: 'chat',
            source: 'mistake_card',
            context: {
              activeWord: {
                word: found.word,
                zh: found.zh || '',
                phonetic: found.phonetic || '',
                pos: found.pos || '',
                example: found.example || '',
                exampleZh: found.exampleZh || '',
                lastWrong: found.lastWrong || '',
                wrongCount: found.wrongCount || 1
              }
            }
          },
          cancelable: true
        }));
      });
    });

    containerEl.querySelectorAll('[data-mis-remove-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-mis-remove-key');
        if (!key) return;
        if (st.drillWordKey === key) {
          const next = items.find(w => w.key !== key);
          st.drillWordKey = next ? next.key : null;
          st.drillInput = '';
          st.drillHintLevel = 0;
          st.drillFeedback = null;
        }
        opts.onRemoveWord?.(key);
      });
    });

    containerEl.querySelector('[data-mis-action="reset-filters"]')?.addEventListener('click', () => {
      st.filter = 'all';
      st.query = '';
      const searchEl = containerEl.querySelector('[data-mis-search]');
      const clearBtn = containerEl.querySelector('[data-mis-search-clear]');
      if (searchEl) searchEl.value = '';
      if (clearBtn) clearBtn.classList.add('hidden');
      containerEl.querySelectorAll('[data-mis-filter]').forEach(tab => {
        const active = tab.getAttribute('data-mis-filter') === 'all';
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      updateGridInPlace();
    });

    containerEl.querySelectorAll('#mistakes-list [data-mis-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dest = btn.getAttribute('data-mis-nav');
        if (dest === 'lobby') opts.onOpenLobby?.();
        if (dest === 'review') opts.onOpenReview?.();
        if (dest === 'grammar') opts.onOpenGrammarMistakes?.();
      });
    });
  }

  // ==================== BIND TOP-LEVEL EVENTS ====================

  containerEl.querySelector('#btn-battle-mistakes')?.addEventListener('click', () => {
    opts.onStartRevengeBattle?.();
  });

  containerEl.querySelector('#btn-clear-mistakes')?.addEventListener('click', (e) => {
    opts.onClearAll?.(e.currentTarget);
  });

  containerEl.querySelector('[data-mis-action="radio-drill-mistakes"]')?.addEventListener('click', () => {
    radioPlayer.startDrill({ source: 'mistakes', openDrawer: true, restart: true });
  });

  containerEl.querySelector('[data-mis-action="ai-coach-all"]')?.addEventListener('click', () => {
    const currentFiltered = getCurrentFiltered();
    opts.onAiCoachMistakes?.(currentFiltered.length ? currentFiltered : items);
  });

  containerEl.querySelector('[data-mis-action="toggle-drill"]')?.addEventListener('click', () => {
    if (st.drillOpen) {
      st.drillOpen = false;
      st.drillInput = '';
      st.drillFeedback = null;
      updateDrillInPlace();
    } else {
      openDrillForWord(null, { shouldSpeak: true, scrollIntoView: false });
    }
  });

  containerEl.querySelectorAll('.v10-mis-kpi-strip [data-mis-nav="grammar"]').forEach(btn => {
    btn.addEventListener('click', () => {
      opts.onOpenGrammarMistakes?.();
    });
  });

  // Segmented filter tabs
  containerEl.querySelectorAll('[data-mis-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.getAttribute('data-mis-filter') || 'all';
      st.filter = nextFilter;
      containerEl.querySelectorAll('[data-mis-filter]').forEach(tab => {
        const active = tab.getAttribute('data-mis-filter') === nextFilter;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      updateGridInPlace();
    });
  });

  // Live search input (in-place update, never loses focus or IME composition)
  const searchInput = containerEl.querySelector('[data-mis-search]');
  const searchClearBtn = containerEl.querySelector('[data-mis-search-clear]');

  searchInput?.addEventListener('input', () => {
    st.query = searchInput.value;
    if (searchClearBtn) searchClearBtn.classList.toggle('hidden', !st.query);
    updateGridInPlace();
  });

  searchClearBtn?.addEventListener('click', () => {
    st.query = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    searchClearBtn.classList.add('hidden');
    updateGridInPlace();
  });

  // Sort dropdown
  const sortSelect = containerEl.querySelector('[data-mis-sort]');
  sortSelect?.addEventListener('change', () => {
    const val = sortSelect.value;
    st.sort = (val === 'recent' || val === 'alpha') ? val : 'wrong';
    updateGridInPlace();
  });

  bindDrillEvents();
  bindCardEvents();

  // Restore focus & selection range if this render interrupted an active input
  if (focusSnapshot && st.renderSeq === myRenderSeq) {
    const restored = containerEl.querySelector(focusSnapshot.selector);
    if (restored) {
      try {
        restored.focus({ preventScroll: true });
      } catch {
        restored.focus();
      }
      if (
        typeof restored.setSelectionRange === 'function' &&
        focusSnapshot.start !== null &&
        focusSnapshot.end !== null
      ) {
        try {
          restored.setSelectionRange(focusSnapshot.start, focusSnapshot.end);
        } catch {
          // Ignore on non-selectable input types
        }
      }
    }
  }
}
