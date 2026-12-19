// LexiBlade V11 Grammar Dojo Persistence Store
// Tracks studied topics, drill/battle accuracy, mistake book with auto-clearing, and battle focus policy.

import {
  GRAMMAR_TIERS,
  GRAMMAR_TOPICS,
  getTopicsByTier,
  getTopicById,
  getQuestionsByTopic,
  getAllQuestionsWithMeta,
  resolveTopicForQuestion,
  resolveQuickHintForQuestion
} from './grammar-curriculum.js';

const STORAGE_KEY = 'lexiblade_grammar_progress_v1';
const VALID_MODES = new Set(['all', 'studied', 'topic']);
const VALID_TIERS = new Set(GRAMMAR_TIERS.map(t => t.id));

function createDefaultState() {
  return {
    version: 1,
    topics: {},
    mistakes: [],
    battlePolicy: {
      mode: 'all',
      focusTopicId: null
    }
  };
}

function getSafeStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch (_) {
    // Ignore storage access errors in private/restricted environments
  }
  return null;
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;

  if (raw.topics && typeof raw.topics === 'object') {
    for (const [topicId, entry] of Object.entries(raw.topics)) {
      if (!entry || typeof entry !== 'object') continue;
      base.topics[topicId] = {
        studied: Boolean(entry.studied),
        attempts: Math.max(0, Number(entry.attempts) || 0),
        correct: Math.max(0, Number(entry.correct) || 0),
        updatedAt: Number(entry.updatedAt) || 0
      };
    }
  }

  if (Array.isArray(raw.mistakes)) {
    base.mistakes = raw.mistakes
      .filter(m => m && typeof m === 'object' && (m.prompt || m.zh || m.point))
      .map(m => ({
        id: String(m.id || m.key || `${m.tier || 'college'}:${m.point || ''}:${m.prompt || m.zh || ''}`),
        key: m.key ? String(m.key) : null,
        tier: VALID_TIERS.has(m.tier) ? m.tier : 'college',
        skillKind: ['fill', 'fix', 'order'].includes(m.skillKind) ? m.skillKind : (Array.isArray(m.chunks) ? 'order' : 'fill'),
        topicId: m.topicId || null,
        point: String(m.point || ''),
        prompt: String(m.prompt || ''),
        zh: String(m.zh || ''),
        options: Array.isArray(m.options) ? [...m.options] : null,
        answer: typeof m.answer === 'number' ? m.answer : null,
        chunks: Array.isArray(m.chunks) ? [...m.chunks] : null,
        explanation: String(m.explanation || ''),
        quickHint: String(m.quickHint || ''),
        wrongCount: Math.max(1, Number(m.wrongCount) || 1),
        lastSource: String(m.lastSource || 'dojo'),
        updatedAt: Number(m.updatedAt) || 0
      }));
  }

  if (raw.battlePolicy && typeof raw.battlePolicy === 'object') {
    const mode = VALID_MODES.has(raw.battlePolicy.mode) ? raw.battlePolicy.mode : 'all';
    const focusTopicId = raw.battlePolicy.focusTopicId && getTopicById(raw.battlePolicy.focusTopicId)
      ? raw.battlePolicy.focusTopicId
      : null;
    base.battlePolicy = { mode, focusTopicId };
  }

  return base;
}

function buildContentSignature(point, promptText) {
  const p = String(point || '').trim().toLowerCase();
  const q = String(promptText || '').trim().toLowerCase();
  if (!p && !q) return '';
  return `${p}::${q}`;
}

function findCanonicalBankQuestion(key) {
  if (!key) return null;
  const all = getAllQuestionsWithMeta();
  return all.find(item => item.key === key) || null;
}

class GrammarStore {
  constructor() {
    this._state = this._load();
    this._lastTs = 0;
  }

  _nextTimestamp() {
    const now = Date.now();
    this._lastTs = now > this._lastTs ? now : this._lastTs + 1;
    return this._lastTs;
  }

  _load() {
    const storage = getSafeStorage();
    if (!storage) return createDefaultState();
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return normalizeState(JSON.parse(raw));
    } catch (_) {
      return createDefaultState();
    }
  }

  _save() {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(this._state));
    } catch (_) {
      // Ignore quota / security errors gracefully
    }
  }

  reloadFromStorage() {
    try {
      this._state = this._load();
    } catch (_) {
      // Keep current valid state if storage access throws unexpectedly
    }
    return this.getState();
  }

  _ensureTopicEntry(topicId) {
    if (!this._state.topics[topicId]) {
      this._state.topics[topicId] = {
        studied: false,
        attempts: 0,
        correct: 0,
        updatedAt: 0
      };
    }
    return this._state.topics[topicId];
  }

  getState() {
    return {
      version: this._state.version,
      topics: Object.fromEntries(
        Object.entries(this._state.topics).map(([k, v]) => [k, { ...v }])
      ),
      mistakes: this._state.mistakes.map(m => ({
        ...m,
        options: Array.isArray(m.options) ? [...m.options] : null,
        chunks: Array.isArray(m.chunks) ? [...m.chunks] : null
      })),
      battlePolicy: { ...this._state.battlePolicy }
    };
  }

  markTopicStudied(topicId) {
    if (!topicId || !getTopicById(topicId)) return false;
    const entry = this._ensureTopicEntry(topicId);
    entry.studied = true;
    entry.updatedAt = this._nextTimestamp();
    this._save();
    return true;
  }

  isTopicStudied(topicId) {
    if (!topicId) return false;
    return Boolean(this._state.topics[topicId]?.studied);
  }

  getTopicProgress(topicId) {
    const entry = this._state.topics[topicId] || { studied: false, attempts: 0, correct: 0 };
    const attempts = entry.attempts || 0;
    const correct = entry.correct || 0;
    const masteryPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
    const mistakeCount = this._state.mistakes.filter(m => m.topicId === topicId).length;
    return {
      studied: Boolean(entry.studied),
      attempts,
      correct,
      masteryPct,
      mistakeCount
    };
  }

  recordAttempt({ question, isCorrect, source = 'dojo', tier = 'college' } = {}) {
    if (!question || typeof question !== 'object') {
      return { topicId: null, isCorrect: Boolean(isCorrect), clearedMistake: false, pendingMistakes: this._state.mistakes.length };
    }

    const fallbackTier = VALID_TIERS.has(question.tier)
      ? question.tier
      : (VALID_TIERS.has(tier) ? tier : 'college');

    const resolvedTopic = resolveTopicForQuestion(question, fallbackTier);
    const topicId = resolvedTopic ? resolvedTopic.id : null;
    const resolvedTier = resolvedTopic?.tier || fallbackTier;
    const quickHint = resolveQuickHintForQuestion(question, resolvedTier);

    const ts = this._nextTimestamp();
    if (topicId) {
      const entry = this._ensureTopicEntry(topicId);
      entry.studied = true;
      entry.attempts += 1;
      if (isCorrect) entry.correct += 1;
      entry.updatedAt = ts;
    }

    const normalizedKey = typeof question.key === 'string' && question.key.trim()
      ? question.key.trim()
      : null;
    const canonical = normalizedKey ? findCanonicalBankQuestion(normalizedKey) : null;

    const skillKind = ['fill', 'fix', 'order'].includes(question.skillKind)
      ? question.skillKind
      : (canonical?.skillKind || (Array.isArray(question.chunks) ? 'order' : 'fill'));

    const point = String(question.point || canonical?.point || '');
    const prompt = String(question.prompt || canonical?.prompt || '');
    const zh = String(question.zh || canonical?.zh || '');
    const explanation = String(question.explanation || canonical?.explanation || '');

    const options = Array.isArray(question.options) && question.options.length > 0
      ? [...question.options]
      : (Array.isArray(canonical?.options) ? [...canonical.options] : null);
    const answer = typeof question.answer === 'number'
      ? question.answer
      : (typeof canonical?.answer === 'number' ? canonical.answer : null);
    const chunks = Array.isArray(question.chunks) && question.chunks.length > 0
      ? [...question.chunks]
      : (Array.isArray(canonical?.chunks) ? [...canonical.chunks] : null);

    const contentSig = buildContentSignature(point, prompt || zh);
    const mistakeId = normalizedKey
      || (typeof question.id === 'string' && question.id.trim() ? question.id.trim() : null)
      || `custom:${resolvedTier}:${skillKind}:${contentSig || ts}`;

    const existingIdx = this._state.mistakes.findIndex(m => {
      if (normalizedKey && (m.key === normalizedKey || m.id === normalizedKey)) return true;
      if (question.id && m.id === String(question.id)) return true;
      if (m.id === mistakeId) return true;
      if (contentSig && buildContentSignature(m.point, m.prompt || m.zh) === contentSig) return true;
      return false;
    });

    let clearedMistake = false;

    if (!isCorrect) {
      if (existingIdx >= 0) {
        const prev = this._state.mistakes[existingIdx];
        this._state.mistakes[existingIdx] = {
          ...prev,
          key: normalizedKey || prev.key,
          tier: resolvedTier,
          skillKind,
          topicId: topicId || prev.topicId,
          point: point || prev.point,
          prompt: prompt || prev.prompt,
          zh: zh || prev.zh,
          options: options || prev.options,
          answer: answer !== null ? answer : prev.answer,
          chunks: chunks || prev.chunks,
          explanation: explanation || prev.explanation,
          quickHint: quickHint || prev.quickHint,
          wrongCount: (prev.wrongCount || 1) + 1,
          lastSource: String(source || 'dojo'),
          updatedAt: ts
        };
      } else {
        this._state.mistakes.push({
          id: mistakeId,
          key: normalizedKey,
          tier: resolvedTier,
          skillKind,
          topicId,
          point,
          prompt,
          zh,
          options,
          answer,
          chunks,
          explanation,
          quickHint,
          wrongCount: 1,
          lastSource: String(source || 'dojo'),
          updatedAt: ts
        });
      }
    } else if (existingIdx >= 0) {
      this._state.mistakes.splice(existingIdx, 1);
      clearedMistake = true;
    }

    this._save();
    return {
      topicId,
      isCorrect: Boolean(isCorrect),
      mistakeId,
      clearedMistake,
      pendingMistakes: this._state.mistakes.length
    };
  }

  getMistakes(tierFilter = 'all') {
    const list = (!tierFilter || tierFilter === 'all')
      ? this._state.mistakes
      : this._state.mistakes.filter(m => m.tier === tierFilter);

    return list
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .map(m => ({
        ...m,
        options: Array.isArray(m.options) ? [...m.options] : null,
        chunks: Array.isArray(m.chunks) ? [...m.chunks] : null
      }));
  }

  clearMistake(mistakeId) {
    if (!mistakeId) return false;
    const target = String(mistakeId);
    const before = this._state.mistakes.length;
    this._state.mistakes = this._state.mistakes.filter(
      m => m.id !== target && m.key !== target
    );
    const removed = this._state.mistakes.length < before;
    if (removed) this._save();
    return removed;
  }

  getBattlePolicy() {
    return { ...this._state.battlePolicy };
  }

  setBattlePolicy({ mode, focusTopicId } = {}) {
    const nextMode = VALID_MODES.has(mode) ? mode : 'all';
    let nextFocus = null;
    if (nextMode === 'topic') {
      const candidate = focusTopicId !== undefined ? focusTopicId : this._state.battlePolicy.focusTopicId;
      nextFocus = candidate && getTopicById(candidate) ? candidate : null;
    } else if (focusTopicId && getTopicById(focusTopicId)) {
      nextFocus = focusTopicId;
    }
    this._state.battlePolicy = {
      mode: nextMode,
      focusTopicId: nextFocus
    };
    this._save();
    return this.getBattlePolicy();
  }

  getAllowedQuestionKeys(tier) {
    const { mode, focusTopicId } = this._state.battlePolicy;
    if (mode === 'all') return null;

    if (mode === 'studied') {
      const safeTier = VALID_TIERS.has(tier) ? tier : 'college';
      const tierTopics = getTopicsByTier(safeTier);
      const keys = new Set();
      for (const topic of tierTopics) {
        if (this.isTopicStudied(topic.id)) {
          for (const q of getQuestionsByTopic(topic.id)) {
            keys.add(q.key);
          }
        }
      }
      return keys.size > 0 ? keys : null;
    }

    if (mode === 'topic') {
      if (!focusTopicId || !getTopicById(focusTopicId)) return null;
      const questions = getQuestionsByTopic(focusTopicId);
      if (questions.length === 0) return null;
      return new Set(questions.map(q => q.key));
    }

    return null;
  }

  getTierSummary(tier) {
    const safeTier = VALID_TIERS.has(tier) ? tier : 'college';
    const topics = getTopicsByTier(safeTier);
    let studiedTopics = 0;
    let masteredTopics = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;

    for (const topic of topics) {
      const prog = this.getTopicProgress(topic.id);
      if (prog.studied) studiedTopics += 1;
      if (prog.attempts >= 2 && prog.masteryPct >= 80 && prog.mistakeCount === 0) {
        masteredTopics += 1;
      }
      totalAttempts += prog.attempts;
      totalCorrect += prog.correct;
    }

    const pendingMistakes = this._state.mistakes.filter(m => m.tier === safeTier).length;
    const accuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return {
      tier: safeTier,
      totalTopics: topics.length,
      studiedTopics,
      masteredTopics,
      totalAttempts,
      totalCorrect,
      accuracyPct,
      pendingMistakes
    };
  }

  getGlobalSummary() {
    let studiedTopics = 0;
    let masteredTopics = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;

    for (const topic of GRAMMAR_TOPICS) {
      const prog = this.getTopicProgress(topic.id);
      if (prog.studied) studiedTopics += 1;
      if (prog.attempts >= 2 && prog.masteryPct >= 80 && prog.mistakeCount === 0) {
        masteredTopics += 1;
      }
      totalAttempts += prog.attempts;
      totalCorrect += prog.correct;
    }

    const pendingMistakes = this._state.mistakes.length;
    const accuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return {
      totalTopics: GRAMMAR_TOPICS.length,
      studiedTopics,
      masteredTopics,
      totalAttempts,
      totalCorrect,
      accuracyPct,
      pendingMistakes
    };
  }
}

export const grammarStore = new GrammarStore();
