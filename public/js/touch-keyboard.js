// LexiBlade V5 — Mobile/Tablet Touch Input & Virtual Spelling Keyboard Controller
// Pure native ES Module · Zero external dependencies

export const TOUCH_INPUT_MODES = ['native', 'qwerty', 'tiles'];

export const TOUCH_INPUT_MODE_META = {
  native: {
    id: 'native',
    label: '系统/物理',
    icon: '⌨️',
    desc: '使用物理键盘或手机系统键盘拼写'
  },
  qwerty: {
    id: 'qwerty',
    label: '虚拟键盘',
    icon: '🔤',
    desc: '内置防遮挡纯英文键盘，免切中文输入法'
  },
  tiles: {
    id: 'tiles',
    label: '字母点拼',
    icon: '🧩',
    desc: '大号发光字母符文块点选拼词，单手拇指畅玩'
  }
};

const QWERTY_ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const QWERTY_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const QWERTY_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const VOWEL_POOL = ['a', 'e', 'i', 'o', 'u'];
const HIGH_FREQ_CONSONANTS = ['r', 's', 't', 'n', 'l', 'c', 'm', 'd', 'p', 'g', 'h', 'b', 'f', 'v', 'k', 'y'];

const CONFUSABLE_MAP = {
  a: ['e', 'o', 'u'],
  e: ['a', 'i', 'y'],
  i: ['e', 'y', 'a'],
  o: ['u', 'a', 'e'],
  u: ['o', 'a', 'e'],
  b: ['p', 'd'],
  c: ['s', 'k', 't'],
  d: ['t', 'b'],
  f: ['v', 'p'],
  g: ['c', 'k', 'j'],
  h: ['n', 'r'],
  k: ['c', 'g'],
  l: ['r', 't', 'n'],
  m: ['n', 'r'],
  n: ['m', 'r', 'l'],
  p: ['b', 't'],
  r: ['l', 'n', 't'],
  s: ['c', 'z', 't'],
  t: ['d', 's', 'r'],
  v: ['f', 'w'],
  w: ['v', 'u'],
  y: ['i', 'e']
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fisherYatesShuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function safeVibrate(ms = 8) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch (_) {
    // Silent fallback when vibration API is unavailable or blocked
  }
}

export function detectPreferredInputMode() {
  if (typeof window === 'undefined') return 'native';
  try {
    const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const isNarrow = Number(window.innerWidth) > 0 && window.innerWidth <= 900;
    return (isCoarse || isNarrow) ? 'qwerty' : 'native';
  } catch (_) {
    return 'native';
  }
}

function pickDistractors(targetChars, count) {
  if (count <= 0) return [];
  const presentSet = new Set(targetChars);
  const scored = new Map();

  const bump = (ch, weight) => {
    if (!/^[a-z]$/.test(ch)) return;
    scored.set(ch, (scored.get(ch) || 0) + weight);
  };

  // Seed with vowels and high-frequency consonants
  VOWEL_POOL.forEach(ch => bump(ch, presentSet.has(ch) ? 2 : 5));
  HIGH_FREQ_CONSONANTS.forEach((ch, idx) => {
    const base = idx < 7 ? 4.5 : 2.5;
    bump(ch, presentSet.has(ch) ? base * 0.5 : base);
  });

  // Boost visually/phonetically confusable neighbors of letters in the word
  targetChars.forEach(ch => {
    const neighbors = CONFUSABLE_MAP[ch];
    if (neighbors) {
      neighbors.forEach(n => bump(n, presentSet.has(n) ? 1.5 : 4));
    }
  });

  const vowelCandidates = fisherYatesShuffle(
    VOWEL_POOL.filter(ch => !presentSet.has(ch))
  );
  const fallbackVowels = fisherYatesShuffle(VOWEL_POOL);

  const rankedAll = Array.from(scored.entries())
    .sort((a, b) => (b[1] + Math.random() * 2.4) - (a[1] + Math.random() * 2.4))
    .map(([ch]) => ch);

  const picked = [];
  const pickedSet = new Set();

  // Include at least 1 confusable vowel when count >= 2 for realistic spelling recall
  if (count >= 2) {
    const v = vowelCandidates[0] || fallbackVowels[0];
    if (v) {
      picked.push(v);
      pickedSet.add(v);
    }
  }

  for (const ch of rankedAll) {
    if (picked.length >= count) break;
    if (pickedSet.has(ch)) continue;
    picked.push(ch);
    pickedSet.add(ch);
  }

  // Fallback fill if somehow still short
  const fallbackPool = fisherYatesShuffle([...HIGH_FREQ_CONSONANTS, ...VOWEL_POOL]);
  for (const ch of fallbackPool) {
    if (picked.length >= count) break;
    if (!pickedSet.has(ch)) {
      picked.push(ch);
      pickedSet.add(ch);
    }
  }

  return picked.slice(0, count);
}

export class TouchKeyboardController {
  constructor({
    mountEl = null,
    spellInputEl = null,
    onValueChange = null,
    onSubmit = null,
    onSpeak = null,
    onHint = null,
    onModeChange = null
  } = {}) {
    this.mountEl = mountEl || null;
    this.spellInputEl = spellInputEl || null;
    this.onValueChange = typeof onValueChange === 'function' ? onValueChange : null;
    this.onSubmit = typeof onSubmit === 'function' ? onSubmit : null;
    this.onSpeak = typeof onSpeak === 'function' ? onSpeak : null;
    this.onHint = typeof onHint === 'function' ? onHint : null;
    this.onModeChange = typeof onModeChange === 'function' ? onModeChange : null;

    this.mode = detectPreferredInputMode();
    this.visible = true;
    this.currentWeapon = null;
    this.targetWord = '';
    this.syllables = '';
    this.extraSymbols = [];
    this.wordOptions = { hintLevel: 1, assistMode: 'guided', dictationMode: false };

    this.tilePool = [];
    this.usedTileIds = [];
    this.currentValue = '';

    this._poolSeq = 0;
    this._wordSig = '';
    this._lastPointerActionTs = 0;
    this._backspaceDelayTimer = null;
    this._backspaceRepeatTimer = null;
    this._activePressedEl = null;

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerEnd = this._handlePointerEnd.bind(this);
    this._onClick = this._handleClickFallback.bind(this);

    if (this.mountEl) {
      this.mountEl.addEventListener('pointerdown', this._onPointerDown);
      this.mountEl.addEventListener('click', this._onClick);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerup', this._onPointerEnd);
      window.addEventListener('pointercancel', this._onPointerEnd);
      window.addEventListener('blur', this._onPointerEnd);
    }

    this._applyInputModeAttributes({ blurIfVirtual: false });
    this.render();
  }

  getMode() {
    return this.mode;
  }

  setMode(mode, { silent = false } = {}) {
    const nextMode = TOUCH_INPUT_MODES.includes(mode) ? mode : 'native';
    const prevMode = this.mode;
    this.mode = nextMode;

    this._stopBackspaceRepeat();
    this._applyInputModeAttributes({ blurIfVirtual: nextMode !== 'native' && prevMode === 'native' });

    const currentText = this._getInputValue();
    this.syncValue(currentText);
    this.render();

    if (!silent && this.onModeChange) {
      try {
        this.onModeChange(this.mode);
      } catch (_) {}
    }
    return this.mode;
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    if (!this.visible) {
      this._stopBackspaceRepeat();
    }
    if (this.mountEl) {
      this.mountEl.classList.toggle('hidden', !this.visible);
    }
  }

  setTargetWord(weapon, options = {}) {
    this.currentWeapon = weapon || null;
    const rawWord = String(weapon?.word || '').trim().toLowerCase();
    const syllables = String(weapon?.syllables || rawWord).trim();
    const hintLevel = Number(options?.hintLevel) || 1;
    const assistMode = String(options?.assistMode || 'guided');
    const dictationMode = Boolean(options?.dictationMode);
    const force = Boolean(options?.force);

    const weaponIdx = weapon && weapon.index !== undefined ? String(weapon.index) : '';
    const nextSig = `${weaponIdx}|${rawWord}|${hintLevel}|${assistMode}|${dictationMode}`;

    const isSameSig = nextSig === this._wordSig && (this.tilePool.length > 0 || rawWord.length === 0);

    this.targetWord = rawWord;
    this.syllables = syllables;
    this.wordOptions = { hintLevel, assistMode, dictationMode };

    const symbols = [];
    if (rawWord.includes('-')) symbols.push('-');
    if (rawWord.includes("'")) symbols.push("'");
    this.extraSymbols = symbols;

    if (isSameSig && !force) {
      this.syncValue(this._getInputValue());
      return;
    }

    this._wordSig = nextSig;
    this.tilePool = this._buildTilePool(rawWord, this.wordOptions);
    this.usedTileIds = [];
    this.currentValue = '';

    // If spellInputEl already holds text (unlikely on word switch), sync cleanly
    const existingVal = this._getInputValue();
    if (existingVal) {
      this._reconcileUsedTiles(existingVal);
      this.currentValue = existingVal;
    }

    this.render();
  }

  syncValue(val) {
    const clean = this._sanitizeInput(val);
    this.currentValue = clean;
    this._reconcileUsedTiles(clean);
    this._updateLiveStates();
  }

  handlePhysicalChar(ch) {
    const c = String(ch || '').toLowerCase();
    if (!/^[a-z\-']$/.test(c)) return false;
    const cur = this._getInputValue();
    const maxLen = Math.max(24, (this.targetWord?.length || 0) + 6);
    if (cur.length >= maxLen) return false;

    let matchedTileId = null;
    if (this.tilePool.length > 0) {
      const taken = new Set(this.usedTileIds);
      const tile =
        this.tilePool.find(t => !taken.has(t.id) && !t.isDistractor && t.ch === c) ||
        this.tilePool.find(t => !taken.has(t.id) && t.ch === c);
      if (tile) {
        this.usedTileIds.push(tile.id);
        matchedTileId = tile.id;
      }
    }

    const nextVal = cur + c;
    this._flashVirtualVisual(c, matchedTileId);
    this._commitValue(nextVal, { addedChar: c, isBackspace: false, isClear: false });
    return true;
  }

  handlePhysicalBackspace() {
    const cur = this._getInputValue();
    if (!cur.length) return false;
    const nextVal = cur.slice(0, -1);
    if (this.usedTileIds.length > 0) {
      // If stack matches current length, pop top to preserve exact undo order
      if (this.usedTileIds.length >= cur.length) {
        this.usedTileIds.pop();
      }
    }
    this._commitValue(nextVal, { addedChar: '', isBackspace: true, isClear: false });
    return true;
  }

  shuffleTiles() {
    if (!this.tilePool.length) return;
    this.tilePool = fisherYatesShuffle(this.tilePool);
    if (this.mode === 'tiles') {
      this.render();
      if (this.mountEl) {
        this.mountEl.querySelectorAll('.v5-tile-btn').forEach(btn => {
          btn.classList.remove('tile-pop');
          void btn.offsetWidth;
          btn.classList.add('tile-pop');
        });
      }
    }
  }

  clearInput() {
    const cur = this._getInputValue();
    this.usedTileIds = [];
    if (!cur.length && !this.currentValue.length) {
      this._updateLiveStates();
      return;
    }
    this._commitValue('', { addedChar: '', isBackspace: false, isClear: true });
  }

  render() {
    if (!this.mountEl) return;

    const isNative = this.mode === 'native';
    const isQwerty = this.mode === 'qwerty';
    const isTiles = this.mode === 'tiles';

    this.mountEl.classList.toggle('hidden', !this.visible);

    const modeButtonsHtml = TOUCH_INPUT_MODES.map(modeId => {
      const meta = TOUCH_INPUT_MODE_META[modeId];
      const active = this.mode === modeId;
      return `
        <button
          type="button"
          class="v5-kb-mode-btn ${active ? 'active' : ''}"
          data-kb-mode="${modeId}"
          title="${escapeHtml(meta.desc)}"
          aria-pressed="${active ? 'true' : 'false'}"
        >
          <span class="v5-mode-ico">${meta.icon}</span>
          <span class="v5-mode-lbl">${escapeHtml(meta.label)}</span>
        </button>
      `;
    }).join('');

    const progressText = this._getProgressLabel();

    let bodyHtml = '';
    if (isQwerty) {
      bodyHtml = this._renderQwertyBody();
    } else if (isTiles) {
      bodyHtml = this._renderTilesBody();
    }

    this.mountEl.innerHTML = `
      <div class="v5-touch-kb-wrap mode-${this.mode}" data-kb-root="true">
        <div class="v5-kb-modebar" role="toolbar" aria-label="输入模式切换">
          <div class="v5-kb-mode-group">
            ${modeButtonsHtml}
          </div>
          <span class="v5-kb-status-pill" data-kb-progress="true">${escapeHtml(progressText)}</span>
        </div>
        ${isNative ? '' : `<div class="v5-kb-body">${bodyHtml}</div>`}
      </div>
    `;

    this._updateLiveStates();
  }

  destroy() {
    this._stopBackspaceRepeat();
    if (this.mountEl) {
      this.mountEl.removeEventListener('pointerdown', this._onPointerDown);
      this.mountEl.removeEventListener('click', this._onClick);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerup', this._onPointerEnd);
      window.removeEventListener('pointercancel', this._onPointerEnd);
      window.removeEventListener('blur', this._onPointerEnd);
    }
    if (this.spellInputEl) {
      this.spellInputEl.inputMode = 'latin';
      this.spellInputEl.setAttribute('inputmode', 'latin');
      this.spellInputEl.readOnly = false;
      this.spellInputEl.classList.remove('v5-virtual-active');
    }
  }

  // ==================== INTERNAL RENDERING ====================

  _renderQwertyBody() {
    const renderKey = (ch) => `
      <button type="button" class="v5-key-btn v5-key-char" data-kb-action="char" data-char="${escapeHtml(ch)}" aria-label="${escapeHtml(ch.toUpperCase())}">
        ${escapeHtml(ch.toUpperCase())}
      </button>
    `;

    const row1 = QWERTY_ROW_1.map(renderKey).join('');
    const row2 = QWERTY_ROW_2.map(renderKey).join('');
    const row3Chars = QWERTY_ROW_3.map(renderKey).join('');

    const symbolKeysHtml = this.extraSymbols.map(sym => `
      <button type="button" class="v5-key-btn v5-key-symbol" data-kb-action="char" data-char="${escapeHtml(sym)}" title="输入符号 ${escapeHtml(sym)}" aria-label="符号 ${escapeHtml(sym)}">
        ${escapeHtml(sym)}
      </button>
    `).join('');

    return `
      <div class="v5-qwerty-grid" role="group" aria-label="内置纯英文虚拟键盘">
        <div class="v5-qwerty-row v5-row-1">${row1}</div>
        <div class="v5-qwerty-row v5-row-2">${row2}</div>
        <div class="v5-qwerty-row v5-row-3">
          <button type="button" class="v5-key-btn v5-key-fn v5-key-speak" data-kb-action="speak" title="听当前单词发音" aria-label="听音">
            <span>🔊</span>
          </button>
          ${row3Chars}
          <button type="button" class="v5-key-btn v5-key-fn v5-key-back" data-kb-action="backspace" title="删除最后一个字母" aria-label="退格">
            <span>⌫</span>
          </button>
        </div>
        <div class="v5-qwerty-row v5-row-actions">
          <button type="button" class="v5-key-btn v5-key-fn v5-key-hint" data-kb-action="hint" title="揭示微提示">
            <span class="v5-act-icon">💡</span><span class="v5-act-label">提示</span>
          </button>
          <button type="button" class="v5-key-btn v5-key-fn v5-key-clear" data-kb-action="clear" title="清空当前输入">
            <span class="v5-act-icon">✕</span><span class="v5-act-label">清空</span>
          </button>
          ${symbolKeysHtml}
          <button type="button" class="v5-key-btn v5-key-submit" data-kb-action="submit" title="确认拼写并出招">
            <span>⚔️ 确认出招</span>
          </button>
        </div>
      </div>
    `;
  }

  _renderTilesBody() {
    const usedIndexMap = new Map();
    this.usedTileIds.forEach((id, idx) => usedIndexMap.set(id, idx + 1));

    const tilesHtml = this.tilePool.length > 0
      ? this.tilePool.map(tile => {
          const orderNum = usedIndexMap.get(tile.id) || 0;
          const isUsed = orderNum > 0;
          return `
            <button
              type="button"
              class="v5-tile-btn ${isUsed ? 'used' : ''}"
              data-kb-action="tile"
              data-tile-id="${escapeHtml(tile.id)}"
              data-char="${escapeHtml(tile.ch)}"
              aria-pressed="${isUsed ? 'true' : 'false'}"
              aria-label="字母块 ${escapeHtml(tile.ch.toUpperCase())}"
            >
              <span class="v5-tile-char">${escapeHtml(tile.ch)}</span>
              <span class="v5-tile-order ${isUsed ? '' : 'hidden'}">${orderNum || ''}</span>
            </button>
          `;
        }).join('')
      : '<div class="v5-tiles-empty">等待目标单词加载...</div>';

    return `
      <div class="v5-tiles-wrap" role="group" aria-label="字母块点拼面板">
        <div class="v5-tiles-toolbar">
          <span class="v5-tiles-hint" data-kb-tiles-hint="true">🧩 依次点选发光符文拼出单词（再点已选块可撤回）</span>
          <button type="button" class="v5-tiles-clear-chip" data-kb-action="clear" title="清空已点选字母">
            ✕ 清空
          </button>
        </div>
        <div class="v5-tiles-grid">
          ${tilesHtml}
        </div>
        <div class="v5-tiles-actions">
          <button type="button" class="v5-key-btn v5-key-fn v5-key-speak" data-kb-action="speak" title="听当前单词发音">
            <span class="v5-act-icon">🔊</span><span class="v5-act-label">听音</span>
          </button>
          <button type="button" class="v5-key-btn v5-key-fn v5-key-hint" data-kb-action="hint" title="揭示微提示">
            <span class="v5-act-icon">💡</span><span class="v5-act-label">提示</span>
          </button>
          <button type="button" class="v5-key-btn v5-key-fn v5-key-shuffle" data-kb-action="shuffle" title="打乱重排字母块">
            <span class="v5-act-icon">🔀</span><span class="v5-act-label">洗牌</span>
          </button>
          <button type="button" class="v5-key-btn v5-key-fn v5-key-back" data-kb-action="backspace" title="撤回上一个字母">
            <span class="v5-act-icon">⌫</span><span class="v5-act-label">退格</span>
          </button>
          <button type="button" class="v5-key-btn v5-key-submit" data-kb-action="submit" title="确认拼写并出招">
            <span>⚔️ 确认出招</span>
          </button>
        </div>
      </div>
    `;
  }

  // ==================== INTERNAL STATE & TILE ENGINE ====================

  _buildTilePool(word, { hintLevel = 1, assistMode = 'guided', dictationMode = false } = {}) {
    const cleanChars = Array.from(String(word || '').toLowerCase())
      .filter(ch => /^[a-z\-']$/.test(ch));

    if (cleanChars.length === 0) return [];

    let desiredDistractors = 3;
    if (dictationMode || assistMode === 'hardcore' || hintLevel >= 3) {
      desiredDistractors = 4;
    } else if (assistMode === 'guided' && hintLevel === 1) {
      desiredDistractors = 2;
    }

    // Keep total tiles <= 16 when target word length > 10 for tidy 2~3 row mobile grids
    let distractorCount = desiredDistractors;
    if (cleanChars.length > 10) {
      distractorCount = Math.max(0, Math.min(desiredDistractors, 16 - cleanChars.length));
    }

    const distractors = pickDistractors(cleanChars, distractorCount);

    this._poolSeq += 1;
    const seq = this._poolSeq;

    const raw = [
      ...cleanChars.map((ch, idx) => ({ id: `t-${seq}-w-${idx}`, ch, isDistractor: false })),
      ...distractors.map((ch, idx) => ({ id: `t-${seq}-d-${idx}`, ch, isDistractor: true }))
    ];

    let shuffled = fisherYatesShuffle(raw);

    // Avoid accidentally leaving non-distractor letters in exact word order
    if (cleanChars.length >= 3) {
      const targetOrder = cleanChars.join('');
      const nonDistractorOrder = shuffled.filter(t => !t.isDistractor).map(t => t.ch).join('');
      if (nonDistractorOrder === targetOrder) {
        shuffled = fisherYatesShuffle(shuffled);
      }
    }

    return shuffled;
  }

  _applyInputModeAttributes({ blurIfVirtual = false } = {}) {
    if (!this.spellInputEl) return;
    if (this._origPlaceholder === undefined) {
      this._origPlaceholder = this.spellInputEl.getAttribute('placeholder') || '';
    }
    const isVirtual = this.mode === 'qwerty' || this.mode === 'tiles';

    if (isVirtual) {
      this.spellInputEl.inputMode = 'none';
      this.spellInputEl.setAttribute('inputmode', 'none');
      this.spellInputEl.readOnly = true;
      this.spellInputEl.classList.add('v5-virtual-active');
      this.spellInputEl.setAttribute(
        'placeholder',
        this.mode === 'tiles' ? '点按下方发光符文拼词...' : '点按下方虚拟键盘拼写英文...'
      );
      if (blurIfVirtual && typeof document !== 'undefined' && document.activeElement === this.spellInputEl) {
        try { this.spellInputEl.blur(); } catch (_) {}
      }
    } else {
      this.spellInputEl.inputMode = 'latin';
      this.spellInputEl.setAttribute('inputmode', 'latin');
      this.spellInputEl.readOnly = false;
      this.spellInputEl.classList.remove('v5-virtual-active');
      if (this._origPlaceholder) {
        this.spellInputEl.setAttribute('placeholder', this._origPlaceholder);
      }
    }
  }

  _sanitizeInput(raw) {
    return String(raw ?? '').replace(/[^a-zA-Z\-']/g, '').toLowerCase();
  }

  _getInputValue() {
    if (this.spellInputEl) {
      return this._sanitizeInput(this.spellInputEl.value);
    }
    return this.currentValue;
  }

  _reconcileUsedTiles(cleanVal) {
    if (!this.tilePool.length) {
      this.usedTileIds = [];
      return;
    }

    if (!cleanVal) {
      this.usedTileIds = [];
      return;
    }

    const tileById = new Map(this.tilePool.map(t => [t.id, t]));
    const validUsed = this.usedTileIds.filter(id => tileById.has(id));
    const stackStr = validUsed.map(id => tileById.get(id).ch).join('');

    // Exact match — preserve user's exact tile selection order
    if (stackStr === cleanVal) {
      this.usedTileIds = validUsed;
      return;
    }

    // Backspace / prefix trim — preserve earlier selections
    if (stackStr.startsWith(cleanVal)) {
      this.usedTileIds = validUsed.slice(0, cleanVal.length);
      return;
    }

    // Appended characters — keep existing prefix and greedily claim new chars
    if (cleanVal.startsWith(stackStr)) {
      const taken = new Set(validUsed);
      const nextUsed = validUsed.slice();
      for (let i = stackStr.length; i < cleanVal.length; i++) {
        const ch = cleanVal[i];
        const match =
          this.tilePool.find(t => !taken.has(t.id) && !t.isDistractor && t.ch === ch) ||
          this.tilePool.find(t => !taken.has(t.id) && t.ch === ch);
        if (match) {
          taken.add(match.id);
          nextUsed.push(match.id);
        }
      }
      this.usedTileIds = nextUsed;
      return;
    }

    // Arbitrary external mutation — greedy match from scratch
    const taken = new Set();
    const rebuilt = [];
    for (let i = 0; i < cleanVal.length; i++) {
      const ch = cleanVal[i];
      const match =
        this.tilePool.find(t => !taken.has(t.id) && !t.isDistractor && t.ch === ch) ||
        this.tilePool.find(t => !taken.has(t.id) && t.ch === ch);
      if (match) {
        taken.add(match.id);
        rebuilt.push(match.id);
      }
    }
    this.usedTileIds = rebuilt;
  }

  _getProgressLabel() {
    const typedLen = this.currentValue.length;
    const totalLen = this.targetWord.length;
    if (this.mode === 'native') {
      return totalLen > 0 ? `系统输入 · ${typedLen}/${totalLen}` : '系统/物理键盘';
    }
    if (totalLen > 0) {
      return `已拼 ${typedLen}/${totalLen} 字母`;
    }
    return this.mode === 'tiles' ? '符文点拼就绪' : '防遮挡键盘就绪';
  }

  _updateLiveStates() {
    if (!this.mountEl) return;

    const typedLen = this.currentValue.length;
    const totalLen = this.targetWord.length;
    const hasInput = typedLen > 0;
    const isFullLen = totalLen > 0 && typedLen === totalLen;

    const progressEl = this.mountEl.querySelector('[data-kb-progress]');
    if (progressEl) {
      progressEl.textContent = this._getProgressLabel();
      progressEl.classList.toggle('is-ready', isFullLen);
    }

    // Update submit button highlight
    this.mountEl.querySelectorAll('.v5-key-submit').forEach(btn => {
      btn.classList.toggle('has-input', hasInput);
      btn.classList.toggle('ready-full', isFullLen);
    });

    // Update clear/backspace muted visual state
    this.mountEl.querySelectorAll('[data-kb-action="clear"], [data-kb-action="backspace"]').forEach(btn => {
      btn.classList.toggle('is-empty', !hasInput);
    });

    // Update tile buttons in-place for smooth zero-flicker feedback
    if (this.mode === 'tiles') {
      const usedOrder = new Map();
      this.usedTileIds.forEach((id, idx) => usedOrder.set(id, idx + 1));

      this.mountEl.querySelectorAll('.v5-tile-btn').forEach(btn => {
        const id = btn.dataset.tileId;
        const order = usedOrder.get(id) || 0;
        const isUsed = order > 0;
        btn.classList.toggle('used', isUsed);
        btn.setAttribute('aria-pressed', isUsed ? 'true' : 'false');
        const badge = btn.querySelector('.v5-tile-order');
        if (badge) {
          badge.textContent = isUsed ? String(order) : '';
          badge.classList.toggle('hidden', !isUsed);
        }
      });
    }
  }

  _flashVirtualVisual(ch, matchedTileId = null) {
    if (!this.mountEl || this.mode === 'native') return;
    let targetEl = null;
    if (this.mode === 'tiles' && matchedTileId) {
      targetEl = this.mountEl.querySelector(`.v5-tile-btn[data-tile-id="${matchedTileId}"]`);
    } else if (this.mode === 'qwerty') {
      const safeChar = ch.replace(/["\\]/g, '\\$&');
      targetEl = this.mountEl.querySelector(`.v5-key-btn[data-char="${safeChar}"]`);
    }
    if (!targetEl) return;
    targetEl.classList.add('is-pressed');
    setTimeout(() => targetEl.classList.remove('is-pressed'), 120);
  }

  _commitValue(nextValue, meta) {
    const val = this._sanitizeInput(nextValue);
    if (this.spellInputEl) {
      // Update value directly without dispatching a duplicate native input event
      this.spellInputEl.value = val;
    }
    this.currentValue = val;
    this._reconcileUsedTiles(val);
    this._updateLiveStates();

    if (this.onValueChange) {
      try {
        this.onValueChange(val, {
          addedChar: meta?.addedChar || '',
          isBackspace: Boolean(meta?.isBackspace),
          isClear: Boolean(meta?.isClear)
        });
      } catch (_) {}
    }
  }

  // ==================== POINTER & INTERACTION HANDLERS ====================

  _handlePointerDown(e) {
    // Ignore right/middle click on desktop mice
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const modeBtn = e.target.closest?.('[data-kb-mode]');
    const actionBtn = e.target.closest?.('[data-kb-action]');
    const targetBtn = modeBtn || actionBtn;
    if (!targetBtn || !this.mountEl?.contains(targetBtn)) return;

    // Prevent input blur bounce and mobile double-tap zoom
    e.preventDefault();
    this._lastPointerActionTs = Date.now();

    if (this._activePressedEl && this._activePressedEl !== targetBtn) {
      this._activePressedEl.classList.remove('is-pressed');
    }
    this._activePressedEl = targetBtn;
    targetBtn.classList.add('is-pressed');

    if (modeBtn) {
      safeVibrate(6);
      this.setMode(modeBtn.dataset.kbMode);
      return;
    }

    const action = actionBtn.dataset.kbAction;
    this._executeAction(action, actionBtn, { allowBackspaceHold: true });
  }

  _handlePointerEnd() {
    this._stopBackspaceRepeat();
    if (this._activePressedEl) {
      this._activePressedEl.classList.remove('is-pressed');
      this._activePressedEl = null;
    }
  }

  _handleClickFallback(e) {
    // Deduplicate clicks that immediately follow a handled pointerdown
    if (Date.now() - this._lastPointerActionTs < 450) {
      e.preventDefault();
      return;
    }

    const modeBtn = e.target.closest?.('[data-kb-mode]');
    if (modeBtn && this.mountEl?.contains(modeBtn)) {
      e.preventDefault();
      safeVibrate(6);
      this.setMode(modeBtn.dataset.kbMode);
      return;
    }

    const actionBtn = e.target.closest?.('[data-kb-action]');
    if (actionBtn && this.mountEl?.contains(actionBtn)) {
      e.preventDefault();
      this._executeAction(actionBtn.dataset.kbAction, actionBtn, { allowBackspaceHold: false });
    }
  }

  _executeAction(action, btnEl, { allowBackspaceHold = false } = {}) {
    switch (action) {
      case 'char': {
        const ch = String(btnEl?.dataset?.char || '').toLowerCase();
        if (!/^[a-z\-']$/.test(ch)) return;
        const cur = this._getInputValue();
        const maxLen = Math.max(24, (this.targetWord?.length || 0) + 6);
        if (cur.length >= maxLen) return;
        safeVibrate(8);
        this._commitValue(cur + ch, { addedChar: ch, isBackspace: false, isClear: false });
        break;
      }

      case 'tile': {
        const tileId = btnEl?.dataset?.tileId;
        if (!tileId) return;
        this._handleTileTap(tileId);
        break;
      }

      case 'backspace': {
        safeVibrate(8);
        this.handlePhysicalBackspace();
        if (allowBackspaceHold) {
          this._startBackspaceRepeat();
        }
        break;
      }

      case 'clear': {
        safeVibrate(10);
        this.clearInput();
        break;
      }

      case 'shuffle': {
        safeVibrate(8);
        this.shuffleTiles();
        break;
      }

      case 'speak': {
        safeVibrate(6);
        if (this.onSpeak) {
          try { this.onSpeak(); } catch (_) {}
        }
        break;
      }

      case 'hint': {
        safeVibrate(6);
        if (this.onHint) {
          try { this.onHint(); } catch (_) {}
        }
        break;
      }

      case 'submit': {
        safeVibrate(12);
        if (this.onSubmit) {
          try { this.onSubmit(); } catch (_) {}
        }
        break;
      }
    }
  }

  _handleTileTap(tileId) {
    const tile = this.tilePool.find(t => t.id === tileId);
    if (!tile) return;

    const cur = this._getInputValue();
    const existingIdx = this.usedTileIds.lastIndexOf(tileId);

    // Tapping an already-used tile undoes it
    if (existingIdx !== -1) {
      safeVibrate(6);
      const tileById = new Map(this.tilePool.map(t => [t.id, t]));
      const stackMatchesVal =
        this.usedTileIds.length === cur.length &&
        this.usedTileIds.every((id, idx) => tileById.get(id)?.ch === cur[idx]);

      this.usedTileIds.splice(existingIdx, 1);

      let nextVal;
      if (stackMatchesVal) {
        nextVal = this.usedTileIds.map(id => tileById.get(id)?.ch || '').join('');
      } else if (existingIdx === cur.length - 1) {
        nextVal = cur.slice(0, -1);
      } else {
        const charIdx = cur.lastIndexOf(tile.ch);
        nextVal = charIdx !== -1 ? (cur.slice(0, charIdx) + cur.slice(charIdx + 1)) : cur.slice(0, -1);
      }

      this._commitValue(nextVal, { addedChar: '', isBackspace: true, isClear: false });
      return;
    }

    const maxLen = Math.max(24, (this.targetWord?.length || 0) + 6);
    if (cur.length >= maxLen) return;

    safeVibrate(8);
    this.usedTileIds.push(tile.id);
    this._commitValue(cur + tile.ch, { addedChar: tile.ch, isBackspace: false, isClear: false });
  }

  _startBackspaceRepeat() {
    this._stopBackspaceRepeat();
    this._backspaceDelayTimer = setTimeout(() => {
      this._backspaceRepeatTimer = setInterval(() => {
        if (!this._getInputValue().length) {
          this._stopBackspaceRepeat();
          return;
        }
        safeVibrate(4);
        this.handlePhysicalBackspace();
      }, 95);
    }, 420);
  }

  _stopBackspaceRepeat() {
    if (this._backspaceDelayTimer) {
      clearTimeout(this._backspaceDelayTimer);
      this._backspaceDelayTimer = null;
    }
    if (this._backspaceRepeatTimer) {
      clearInterval(this._backspaceRepeatTimer);
      this._backspaceRepeatTimer = null;
    }
  }
}
