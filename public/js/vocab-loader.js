// LexiBlade V7 — Official Full-Scale Vocabulary Lazy Loader & Search Engine
// Pure native ES Module · Zero external dependencies · Imports only autoForgeWeapon & formatSyllables

import { autoForgeWeapon, formatSyllables } from './textbooks.js';

export const OFFICIAL_VOCAB_MANIFEST_URL = './data/vocab/manifest.json';

const WORDS_PER_UNIT = 10;

const DEFAULT_PACK_FILES = {
  'pep-junior': './data/vocab/pep-junior.json',
  'pep-senior': './data/vocab/pep-senior.json',
  nce: './data/vocab/nce.json',
  cet4: './data/vocab/cet4.json',
  cet6: './data/vocab/cet6.json',
  ielts: './data/vocab/ielts.json'
};

let manifestCache = null;
let manifestInFlight = null;

const packCache = new Map();
const packInFlight = new Map();

function normalizeWordKey(word) {
  return String(word || '').trim().toLowerCase();
}

function toMasteredWordSet(masteredInput) {
  const out = new Set();
  if (!masteredInput) return out;

  if (masteredInput instanceof Set) {
    masteredInput.forEach(item => {
      const k = normalizeWordKey(typeof item === 'object' && item ? item.word : item);
      if (k) out.add(k);
    });
    return out;
  }

  if (Array.isArray(masteredInput)) {
    masteredInput.forEach(item => {
      const k = normalizeWordKey(typeof item === 'object' && item ? item.word : item);
      if (k) out.add(k);
    });
    return out;
  }

  if (typeof masteredInput === 'object') {
    Object.entries(masteredInput).forEach(([k, v]) => {
      if (!v) return;
      const key = normalizeWordKey(typeof v === 'object' && v.word ? v.word : k);
      if (key) out.add(key);
    });
  }

  return out;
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

function parsePhrasePair(rawPhrase) {
  const s = String(rawPhrase || '').trim();
  if (!s) return { phraseEn: '', phraseZh: '' };
  const sepIdx = s.indexOf('|');
  if (sepIdx === -1) {
    return { phraseEn: s, phraseZh: '' };
  }
  return {
    phraseEn: s.slice(0, sepIdx).trim(),
    phraseZh: s.slice(sepIdx + 1).trim()
  };
}

function resolvePackUrl(textbookId) {
  const tbId = String(textbookId || '').trim();
  if (!tbId) return '';
  if (manifestCache && Array.isArray(manifestCache.textbooks)) {
    const entry = manifestCache.textbooks.find(t => t.id === tbId);
    if (entry && entry.file) {
      return entry.file;
    }
  }
  return DEFAULT_PACK_FILES[tbId] || `./data/vocab/${encodeURIComponent(tbId)}.json`;
}

/**
 * Hydrate a compact vocabulary tuple `[word, phonetic, pos, zh, phrase?]`
 * (or an existing word object) into a full LexiBlade battle-ready weapon object.
 *
 * @param {Array|Object} tuple
 * @param {number} [idx=0]
 * @returns {Object}
 */
export function hydrateCompactWord(tuple, idx = 0) {
  if (tuple && typeof tuple === 'object' && !Array.isArray(tuple)) {
    if (tuple.word && tuple.weaponType && tuple.weaponName && tuple.element && Number.isFinite(tuple.baseAtk)) {
      return tuple;
    }
    return autoForgeWeapon(tuple, idx);
  }

  const arr = Array.isArray(tuple) ? tuple : [];
  const word = normalizeWordKey(arr[0]);
  const phonetic = String(arr[1] || '').trim();
  const pos = String(arr[2] || '').trim() || 'n./v.';
  const zh = String(arr[3] || '').trim() || '核心词汇';
  const { phraseEn, phraseZh } = parsePhrasePair(arr[4]);

  const syllables = formatSyllables(word);
  const firstLetter = word ? word[0].toUpperCase() : '';

  let example;
  let exampleZh;
  let tip;

  if (phraseEn && phraseZh) {
    example = `Use the expression "${phraseEn}" to practice "${word}" in context.`;
    exampleZh = `高频搭配「${phraseEn}」（${phraseZh}）— 结合核心词 ${word}（${zh}）一并掌握。`;
    tip = `高频搭配：${phraseEn}（${phraseZh}）· 音节 ${syllables}`;
  } else if (phraseEn) {
    example = `Common collocation: "${phraseEn}" — master "${word}" smoothly.`;
    exampleZh = `常见搭配「${phraseEn}」— 掌握核心词 ${word}（${zh}）。`;
    tip = `常见搭配：${phraseEn} · 音节 ${syllables}`;
  } else {
    example = `Recall "${word}" (${pos}) accurately to unleash its forged blade.`;
    exampleZh = `精准拼写 ${word}（${pos} ${zh}）以释放词锋武器威力。`;
    tip = `按音节拆读记忆：${syllables || word}（共 ${word.length} 字母，首字母 ${firstLetter}）`;
  }

  const forged = autoForgeWeapon(
    {
      word,
      syllables,
      phonetic,
      pos,
      zh,
      example,
      exampleZh,
      tip
    },
    idx
  );

  if (phraseEn) {
    forged.phraseEn = phraseEn;
    forged.phraseZh = phraseZh;
  }

  return forged;
}

/**
 * Transform a raw compact textbook JSON shard into volumes + 10-word units.
 *
 * @param {Object} raw
 * @param {string} textbookId
 * @returns {Object}
 */
function buildTextbookPackFromRaw(raw, textbookId) {
  const id = String(raw?.id || textbookId || '').trim();
  const officialTarget = String(raw?.officialTarget || '').trim();
  const rawVolumes = Array.isArray(raw?.volumes) ? raw.volumes : [];

  const volumes = [];
  const allUnits = [];
  let globalWordIndex = 0;

  rawVolumes.forEach((vol, vIdx) => {
    const volId = String(vol?.id || `${id}-vol${vIdx + 1}`);
    const volName = String(vol?.name || `第 ${vIdx + 1} 卷`);
    const volBadge = String(vol?.badge || volName);
    const volTopic = String(vol?.topic || '官方大纲核心词汇');
    const rawWords = Array.isArray(vol?.words) ? vol.words : [];

    const volUnits = [];
    for (let start = 0; start < rawWords.length; start += WORDS_PER_UNIT) {
      const end = Math.min(rawWords.length, start + WORDS_PER_UNIT);
      const slice = rawWords.slice(start, end);
      const unitNum = Math.floor(start / WORDS_PER_UNIT) + 1;
      const hydratedWords = slice.map((tuple, i) => hydrateCompactWord(tuple, globalWordIndex + i));
      globalWordIndex += hydratedWords.length;

      const unitObj = {
        id: `${volId}-u${unitNum}`,
        name: `${volBadge} · 第 ${unitNum} 关`,
        shortName: `第 ${unitNum} 关`,
        topic: `${volName} · ${volTopic}（第 ${start + 1}–${end} 词）`,
        volumeId: volId,
        volumeName: volName,
        volumeBadge: volBadge,
        chapter: volName,
        isOfficialExtra: true,
        unitIndexInVolume: unitNum - 1,
        words: hydratedWords
      };

      volUnits.push(unitObj);
      allUnits.push(unitObj);
    }

    volumes.push({
      id: volId,
      name: volName,
      badge: volBadge,
      topic: volTopic,
      wordCount: rawWords.length,
      unitCount: volUnits.length,
      units: volUnits
    });
  });

  return {
    id,
    officialTarget,
    totalExtraWords: globalWordIndex,
    totalExtraUnits: allUnits.length,
    volumes,
    units: allUnits,
    loadedAt: Date.now()
  };
}

/**
 * Load and cache the lightweight official vocabulary manifest (`manifest.json`).
 * Deduplicates concurrent fetches.
 *
 * @returns {Promise<Object>}
 */
export async function loadVocabManifest() {
  if (manifestCache) {
    return manifestCache;
  }
  if (manifestInFlight) {
    return manifestInFlight;
  }

  manifestInFlight = (async () => {
    const res = await fetch(OFFICIAL_VOCAB_MANIFEST_URL, { cache: 'default' });
    if (!res.ok) {
      throw new Error(`Failed to load vocab manifest (${res.status} ${res.statusText})`);
    }
    const data = await res.json();
    if (!data || !Array.isArray(data.textbooks)) {
      throw new Error('Invalid official vocabulary manifest structure');
    }
    manifestCache = data;
    return manifestCache;
  })();

  try {
    return await manifestInFlight;
  } catch (err) {
    manifestInFlight = null;
    throw err;
  }
}

/**
 * Synchronously retrieve an already-loaded textbook pack from memory cache.
 *
 * @param {string} textbookId
 * @returns {Object|null}
 */
export function getCachedTextbookPack(textbookId) {
  const key = String(textbookId || '').trim();
  if (!key) return null;
  return packCache.get(key) || null;
}

/**
 * Lazily fetch, hydrate, and cache one official textbook vocabulary JSON shard.
 * Concurrent requests for the same `textbookId` share a single network fetch.
 *
 * @param {string} textbookId
 * @returns {Promise<Object>}
 */
export async function loadOfficialTextbookPack(textbookId) {
  const key = String(textbookId || '').trim();
  if (!key) {
    throw new Error('loadOfficialTextbookPack requires a valid textbookId');
  }

  if (packCache.has(key)) {
    return packCache.get(key);
  }
  if (packInFlight.has(key)) {
    return packInFlight.get(key);
  }

  const promise = (async () => {
    const url = resolvePackUrl(key);
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) {
      throw new Error(`Failed to load official vocab pack "${key}" (${res.status} ${res.statusText})`);
    }
    const raw = await res.json();
    if (!raw || !Array.isArray(raw.volumes)) {
      throw new Error(`Invalid official vocab pack JSON for "${key}"`);
    }
    const pack = buildTextbookPackFromRaw(raw, key);
    packCache.set(key, pack);
    return pack;
  })();

  packInFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    packInFlight.delete(key);
  }
}

/**
 * Search across all units (curated + loaded official units) by English word,
 * Chinese meaning, phrase collocation, unit title, or volume name.
 *
 * @param {Array<Object>} allUnits
 * @param {string} query
 * @param {number} [limit=30]
 * @returns {Array<{unit: Object, matchedWords: Array<Object>, matchType: 'word'|'unit', score: number}>}
 */
export function searchUnitsByQuery(allUnits, query, limit = 30) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || !Array.isArray(allUnits) || allUnits.length === 0) {
    return [];
  }

  const maxResults = Math.max(1, Number(limit) || 30);
  const results = [];

  for (let uIdx = 0; uIdx < allUnits.length; uIdx++) {
    const unit = allUnits[uIdx];
    if (!unit || !Array.isArray(unit.words)) continue;

    let bestScore = 0;
    const matchedWordsScored = [];

    for (let i = 0; i < unit.words.length; i++) {
      const w = unit.words[i];
      if (!w) continue;
      const wordStr = normalizeWordKey(w.word);
      const zhStr = String(w.zh || '').toLowerCase();
      const phEn = String(w.phraseEn || '').toLowerCase();
      const phZh = String(w.phraseZh || '').toLowerCase();

      let wScore = 0;
      if (wordStr === q) {
        wScore = 120;
      } else if (wordStr.startsWith(q)) {
        wScore = 80;
      } else if (wordStr.includes(q)) {
        wScore = 45;
      }

      if (zhStr && zhStr.includes(q)) {
        wScore = Math.max(wScore, zhStr.startsWith(q) ? 75 : 55);
      }

      if (wScore === 0 && ((phEn && phEn.includes(q)) || (phZh && phZh.includes(q)))) {
        wScore = 30;
      }

      if (wScore > 0) {
        matchedWordsScored.push({ word: w, score: wScore });
        if (wScore > bestScore) bestScore = wScore;
      }
    }

    const metaText = `${unit.name || ''} ${unit.topic || ''} ${unit.volumeName || ''} ${unit.volumeBadge || ''} ${unit.chapter || ''}`.toLowerCase();
    const metaHit = metaText.includes(q);
    if (metaHit) {
      bestScore = Math.max(bestScore, 25);
    }

    if (bestScore > 0) {
      matchedWordsScored.sort((a, b) => b.score - a.score);
      // Slight bonus for multiple word matches in the same unit
      const totalScore = bestScore + Math.min(18, matchedWordsScored.length * 3);
      results.push({
        unit,
        matchedWords: matchedWordsScored.slice(0, 6).map(m => m.word),
        matchType: matchedWordsScored.length > 0 ? 'word' : 'unit',
        score: totalScore,
        _order: uIdx
      });
    }
  }

  results.sort((a, b) => b.score - a.score || a._order - b._order);

  return results.slice(0, maxResults).map(({ unit, matchedWords, matchType, score }) => ({
    unit,
    matchedWords,
    matchType,
    score
  }));
}

/**
 * Build a randomized battle deck prioritizing unmastered words from the chosen volume
 * (or across all volumes when `volumeId === 'all'`).
 * Falls back to mastered words if fewer than `count` unmastered words remain.
 *
 * @param {Array<Object>} allUnits
 * @param {Set|Array|Object|null} masteredSet
 * @param {number} [count=10]
 * @param {string} [volumeId='all']
 * @returns {{words: Array<Object>, unmasteredCount: number, masteredFallbackCount: number, totalPoolSize: number, totalUnmasteredPool: number, volumeId: string}}
 */
export function buildRandomUnmasteredDeck(allUnits, masteredSet, count = 10, volumeId = 'all') {
  const targetCount = Math.max(1, Math.min(50, Math.round(Number(count) || 10)));
  const reqVol = String(volumeId || 'all').trim() || 'all';
  const unitsList = Array.isArray(allUnits) ? allUnits : [];

  let scopedUnits = unitsList;
  let effectiveVolumeId = reqVol;

  if (reqVol === 'curated') {
    scopedUnits = unitsList.filter(u => u && (!u.isOfficialExtra || u.volumeId === 'curated'));
  } else if (reqVol !== 'all') {
    const filtered = unitsList.filter(u => u && u.volumeId === reqVol);
    if (filtered.length > 0) {
      scopedUnits = filtered;
    } else {
      effectiveVolumeId = 'all';
    }
  }

  const mastered = toMasteredWordSet(masteredSet);
  const seen = new Set();
  const unmastered = [];
  const masteredPool = [];

  for (let u = 0; u < scopedUnits.length; u++) {
    const unit = scopedUnits[u];
    const words = Array.isArray(unit?.words) ? unit.words : [];
    for (let i = 0; i < words.length; i++) {
      const rawItem = words[i];
      const hydrated = Array.isArray(rawItem) ? hydrateCompactWord(rawItem, i) : rawItem;
      const key = normalizeWordKey(hydrated?.word);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const ready = hydrated.weaponType && hydrated.weaponName
        ? hydrated
        : autoForgeWeapon(hydrated, seen.size - 1);
      if (mastered.has(key)) {
        masteredPool.push(ready);
      } else {
        unmastered.push(ready);
      }
    }
  }

  const pickedUnmastered = fisherYatesShuffle(unmastered).slice(0, targetCount);
  const remainingNeeded = Math.max(0, targetCount - pickedUnmastered.length);
  const pickedFallback = remainingNeeded > 0
    ? fisherYatesShuffle(masteredPool).slice(0, remainingNeeded)
    : [];

  const finalWords = [...pickedUnmastered, ...pickedFallback];

  return {
    words: finalWords,
    unmasteredCount: pickedUnmastered.length,
    masteredFallbackCount: pickedFallback.length,
    totalPoolSize: unmastered.length + masteredPool.length,
    totalUnmasteredPool: unmastered.length,
    volumeId: effectiveVolumeId
  };
}
