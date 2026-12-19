// LexiBlade V5 — Acoustic Dictation Boss Mode UI Console
// Pure native ES Module (zero external dependencies)

const deckStates = new WeakMap();
const waveTimers = new WeakMap();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDeckState(containerEl) {
  let state = deckStates.get(containerEl);
  if (!state) {
    state = {
      sig: '',
      handlers: {},
      bound: false,
      doubleTimerId: null
    };
    deckStates.set(containerEl, state);
  }
  return state;
}

function clearDoubleTimer(state) {
  if (state && state.doubleTimerId) {
    clearTimeout(state.doubleTimerId);
    state.doubleTimerId = null;
  }
}

function ensureDelegatedListeners(containerEl, state) {
  if (state.bound) return;
  state.bound = true;

  containerEl.addEventListener('click', (event) => {
    const trigger = event.target?.closest?.('[data-dict-action]');
    if (!trigger || !containerEl.contains(trigger)) return;

    const action = trigger.dataset.dictAction;
    const handlers = state.handlers || {};

    if (action === 'speak-normal') {
      clearDoubleTimer(state);
      pulseDictationWave(containerEl, 1050);
      handlers.onSpeakNormal?.();
      return;
    }

    if (action === 'speak-slow') {
      clearDoubleTimer(state);
      pulseDictationWave(containerEl, 1450);
      handlers.onSpeakSlow?.();
      return;
    }

    if (action === 'speak-double') {
      clearDoubleTimer(state);
      pulseDictationWave(containerEl, 2250);
      if (typeof handlers.onSpeakDouble === 'function') {
        handlers.onSpeakDouble();
      } else {
        handlers.onSpeakNormal?.();
        state.doubleTimerId = setTimeout(() => {
          state.doubleTimerId = null;
          pulseDictationWave(containerEl, 1350);
          state.handlers?.onSpeakSlow?.();
        }, 900);
      }
      return;
    }

    if (action === 'peek-meaning') {
      if (trigger.classList.contains('is-peeked')) return;
      handlers.onPeekMeaning?.();
    }
  });
}

/**
 * Trigger vibrant acoustic wave animation on `.v5-soundwave` while pronunciation plays.
 * @param {HTMLElement | null} containerEl
 * @param {number} durationMs
 */
export function pulseDictationWave(containerEl, durationMs = 1100) {
  if (!containerEl) return;
  const waveEl = containerEl.classList?.contains('v5-soundwave')
    ? containerEl
    : containerEl.querySelector?.('.v5-soundwave');
  if (!waveEl) return;

  const prevTimer = waveTimers.get(waveEl);
  if (prevTimer) {
    clearTimeout(prevTimer);
  }

  waveEl.classList.add('playing');
  const ms = Math.max(260, Number(durationMs) || 1100);
  const timerId = setTimeout(() => {
    waveEl.classList.remove('playing');
    waveTimers.delete(waveEl);
  }, ms);
  waveTimers.set(waveEl, timerId);
}

/**
 * Render (with signature caching) the acoustic dictation deck inside the battle forge console.
 * Never leaks the English spelling; Chinese meaning & phonetic stay strictly hidden unless peeked.
 * @param {HTMLElement | null} containerEl
 * @param {object | null} snap
 * @param {object} handlers
 */
export function renderDictationDeck(containerEl, snap, handlers = {}) {
  if (!containerEl) return;
  const state = getDeckState(containerEl);
  state.handlers = handlers || {};

  if (!snap || !snap.dictationMode || !snap.activeWeapon) {
    clearDoubleTimer(state);
    state.sig = '';
    containerEl.classList.add('hidden');
    if (containerEl.innerHTML !== '') {
      containerEl.innerHTML = '';
    }
    return;
  }

  ensureDelegatedListeners(containerEl, state);
  containerEl.classList.remove('hidden');

  const w = snap.activeWeapon;
  const stats = snap.dictationStats || {};
  const pureAudioHits = Math.max(0, Math.round(Number(stats.pureAudioHits) || 0));
  const peekCount = Math.max(0, Math.round(Number(stats.peekCount) || 0));
  const totalHits = Math.max(0, Math.round(Number(stats.totalHits) || 0));
  const peeked = !!(snap.activeMeaningPeeked || w.meaningPeeked);
  const wordLen = String(w.word || '').length;
  const posText = String(w.pos || '').trim();

  const nextSig = [
    snap.dictationMode ? 1 : 0,
    w.index ?? 0,
    wordLen,
    posText,
    peeked ? 1 : 0,
    peeked ? String(w.zh || '') : '',
    peeked ? String(w.phonetic || '') : '',
    pureAudioHits,
    peekCount,
    totalHits
  ].join('|');

  if (state.sig === nextSig) {
    return;
  }

  // Cancel any pending fallback double-speak if switching to a different word
  const prevWordKey = state.sig.split('|')[1];
  const nextWordKey = String(w.index ?? 0);
  if (prevWordKey !== nextWordKey) {
    clearDoubleTimer(state);
  }

  // Preserve active soundwave animation state across signature updates (e.g. clicking peek mid-speech)
  const existingWave = containerEl.querySelector?.('.v5-soundwave');
  const wasPlaying = !!(existingWave && existingWave.classList.contains('playing'));
  const prevWaveTimer = existingWave ? waveTimers.get(existingWave) : null;

  state.sig = nextSig;

  const waveBars = Array.from({ length: 9 }, (_, idx) => (
    `<span class="v5-wave-bar" data-bar="${idx + 1}" aria-hidden="true"></span>`
  )).join('');

  const metaPrefix = posText ? `词性：${escapeHtml(posText)} · ` : '';
  const metaHint = `${metaPrefix}共 ${wordLen} 字母 · 先听音再拼写，可点击慢速精听`;

  const peekBoxHtml = peeked
    ? `
      <div class="v5-dict-peek-box" role="status" aria-live="polite">
        <span class="v5-dict-peek-tag">👀 释义已揭晓</span>
        <strong class="v5-dict-peek-zh">${escapeHtml(w.zh || '暂无中文释义')}</strong>
        ${w.phonetic ? `<span class="v5-dict-peek-phonetic">${escapeHtml(w.phonetic)}</span>` : ''}
      </div>
    `
    : '';

  const peekSubText = peekCount > 0
    ? `<span class="v5-dict-peek-stat">偷看 ${peekCount}</span>`
    : '';

  containerEl.innerHTML = `
    <div class="v5-dictation-deck" role="region" aria-label="听音盲拼声学控制台">
      <div class="v5-dict-top">
        <div class="v5-dict-badges">
          <span class="v5-dict-badge">🎧 纯听音盲拼模式 · 无偷看 +25% 伤害</span>
        </div>
        <div class="v5-dict-counters">
          <span class="v5-dict-counter" title="无偷看释义且无微提示纯听音拼对次数">
            ✨ 听音贯耳 <strong>${pureAudioHits}</strong> 词
          </span>
          ${peekSubText}
        </div>
      </div>

      <div class="v5-dict-stage">
        <button
          type="button"
          class="v5-soundwave-trigger"
          data-dict-action="speak-normal"
          title="点击重播单词常速发音 (Tab)"
          aria-label="声波播放器，点击重播常速发音"
        >
          <span class="v5-soundwave${wasPlaying ? ' playing' : ''}" aria-hidden="true">
            ${waveBars}
          </span>
          <span class="v5-soundwave-caption">点击声波重播 · 听音辨形</span>
        </button>
      </div>

      <div class="v5-dict-actions">
        <button type="button" class="v5-dict-btn v5-dict-btn-primary" data-dict-action="speak-normal">
          <span class="v5-dict-btn-ico">🔊</span>
          <span>重播常速</span>
        </button>
        <button type="button" class="v5-dict-btn v5-dict-btn-slow" data-dict-action="speak-slow">
          <span class="v5-dict-btn-ico">🐢</span>
          <span>慢速精听 (0.72×)</span>
        </button>
        <button type="button" class="v5-dict-btn v5-dict-btn-double" data-dict-action="speak-double">
          <span class="v5-dict-btn-ico">🔁</span>
          <span>连续双遍</span>
        </button>
        <button
          type="button"
          class="v5-dict-btn v5-dict-btn-peek${peeked ? ' is-peeked' : ''}"
          data-dict-action="peek-meaning"
          aria-pressed="${peeked ? 'true' : 'false'}"
        >
          <span class="v5-dict-btn-ico">${peeked ? '✅' : '👀'}</span>
          <span>${peeked ? '已显示释义' : '偷看释义'}</span>
        </button>
      </div>

      ${peekBoxHtml}

      <div class="v5-dict-meta">
        <span>${metaHint}</span>
      </div>
    </div>
  `;

  if (wasPlaying) {
    if (prevWaveTimer) {
      clearTimeout(prevWaveTimer);
      waveTimers.delete(existingWave);
    }
    pulseDictationWave(containerEl, 750);
  }
}

/**
 * Render post-battle dictation performance banner HTML.
 * Returns empty string `''` for non-dictation battles.
 * @param {object | null} report
 * @returns {string}
 */
export function renderDictationReportBadge(report) {
  if (!report) return '';
  const stats = report.dictationStats || {};
  const enabled = Boolean(report.dictationMode || stats.enabled);
  if (!enabled) return '';

  const pureAudioHits = Math.max(0, Math.round(Number(stats.pureAudioHits) || 0));
  const totalHits = Math.max(0, Math.round(Number(stats.totalHits) || 0));
  const peekCount = Math.max(0, Math.round(Number(stats.peekCount) || 0));
  const pureRate = Number.isFinite(Number(stats.pureRate))
    ? Math.max(0, Math.min(100, Math.round(Number(stats.pureRate))))
    : (totalHits > 0 ? Math.round((pureAudioHits / totalHits) * 100) : 0);

  let tierLabel = '🎧 听音盲拼专项局';
  let tierClass = 'tier-normal';
  if (pureRate >= 90 && pureAudioHits >= 3) {
    tierLabel = '🌟 顺风耳神级盲听';
    tierClass = 'tier-legend';
  } else if (pureRate >= 75 && pureAudioHits >= 2) {
    tierLabel = '🔥 听音斩魂高手';
    tierClass = 'tier-elite';
  } else if (totalHits > 0) {
    tierLabel = '⚡ 听觉辨词稳步进阶';
    tierClass = 'tier-steady';
  }

  return `
    <div class="v5-dict-report-strip ${tierClass}" role="region" aria-label="听音盲拼专项战绩">
      <div class="v5-dict-report-head">
        <div class="v5-dict-report-title">
          <span class="v5-dict-report-icon" aria-hidden="true">🎧</span>
          <div>
            <strong>听音盲拼专项战绩</strong>
            <span class="v5-dict-report-tier">${escapeHtml(tierLabel)}</span>
          </div>
        </div>
        <div class="v5-dict-report-rate-box">
          <div class="v5-dict-report-rate-row">
            <span>听音盲拼率</span>
            <strong>${pureRate}%</strong>
          </div>
          <div class="v5-dict-report-bar">
            <div class="v5-dict-report-bar-fill" style="width:${pureRate}%"></div>
          </div>
        </div>
      </div>
      <div class="v5-dict-report-metrics">
        <span class="v5-dict-metric-chip pure">
          ✨ 听音贯耳 <strong>${pureAudioHits}</strong> 次${totalHits > 0 ? ` / ${totalHits}` : ''}
        </span>
        <span class="v5-dict-metric-chip peek">
          👀 偷看释义 <strong>${peekCount}</strong> 次
        </span>
        <span class="v5-dict-metric-chip bonus">
          ⚡ 无偷看触发 +25% 声波暴伤
        </span>
      </div>
    </div>
  `;
}
