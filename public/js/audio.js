// Procedural Web Audio Sound Engine + Web Speech Pronunciation Engine (V4 KOF x MOBA Edition)

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.accent = 'en-US';
    this.speechRate = 0.95;
    this._noiseBuffer = null;
  }

  ensureCtx() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.muted && typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  setAccent(accent) {
    this.accent = accent === 'en-GB' ? 'en-GB' : 'en-US';
  }

  setSpeechRate(rate) {
    const n = Number(rate);
    if (!Number.isFinite(n)) {
      this.speechRate = 0.95;
      return this.speechRate;
    }
    this.speechRate = Math.max(0.7, Math.min(1.2, Math.round(n * 100) / 100));
    return this.speechRate;
  }

  playTone(freq, duration = 0.1, type = 'triangle', gainVal = 0.14, slideTo = null, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch (_) {}
  }

  _playNoiseBurst({
    duration = 0.12,
    gainVal = 0.12,
    filterType = 'bandpass',
    freqStart = 1800,
    freqEnd = 420,
    q = 1.4,
    delay = 0
  } = {}) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.max(1, Math.floor(sampleRate * Math.max(0.45, duration + 0.05)));
      if (!this._noiseBuffer || this._noiseBuffer.length < length) {
        const buf = ctx.createBuffer(1, length, sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this._noiseBuffer = buf;
      }

      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, now);
      filter.frequency.setValueAtTime(Math.max(60, freqStart), now);
      if (freqEnd && freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), now + duration);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.012, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.03);
    } catch (_) {}
  }

  playKeyOk(step = 0) {
    const base = 440 + Math.min(step, 12) * 28;
    this.playTone(base, 0.065, 'triangle', 0.09, base * 1.08);
  }

  playKeyError() {
    this.playTone(170, 0.14, 'sawtooth', 0.12, 110);
  }

  playForge() {
    // Metallic anvil ring + ascending chime
    this.playTone(980, 0.28, 'sine', 0.16, 1320, 0);
    this.playTone(1480, 0.35, 'triangle', 0.13, 1960, 0.04);
    this.playTone(523.25, 0.18, 'triangle', 0.14, 659.25, 0.09);
    this.playTone(783.99, 0.32, 'sine', 0.15, 1046.5, 0.16);
  }

  playAttack(isCrit = false) {
    if (isCrit) {
      this.playTone(320, 0.18, 'sawtooth', 0.15, 90, 0);
      this.playTone(660, 0.24, 'triangle', 0.16, 1320, 0.05);
      this.playTone(990, 0.3, 'sine', 0.15, 1760, 0.1);
    } else {
      this.playTone(260, 0.12, 'sawtooth', 0.11, 100, 0);
      this.playTone(520, 0.14, 'triangle', 0.1, 780, 0.03);
    }
  }

  playSlash(isCrit = false, isDouble = false) {
    const triggerSingleSlash = (offset = 0, pitchMult = 1.0) => {
      // Crisp sword wind-cut noise
      this._playNoiseBurst({
        duration: isCrit ? 0.17 : 0.11,
        gainVal: isCrit ? 0.16 : 0.11,
        filterType: 'bandpass',
        freqStart: 3200 * pitchMult,
        freqEnd: 520 * pitchMult,
        q: 1.8,
        delay: offset
      });
      // Metallic blade whistle
      this.playTone(1380 * pitchMult, 0.09, 'triangle', 0.11, 420 * pitchMult, offset);
      this.playTone(240 * pitchMult, 0.11, 'sawtooth', 0.09, 95 * pitchMult, offset + 0.015);

      if (isCrit) {
        // Crit low punch + luminous harmonic resonance chord
        this.playTone(125, 0.18, 'sine', 0.2, 46, offset + 0.01);
        this.playTone(659.25 * pitchMult, 0.22, 'triangle', 0.13, 880 * pitchMult, offset + 0.03);
        this.playTone(987.77 * pitchMult, 0.26, 'sine', 0.12, 1318.5 * pitchMult, offset + 0.055);
        this.playTone(1318.5 * pitchMult, 0.30, 'sine', 0.1, 1760 * pitchMult, offset + 0.08);
      }
    };

    triggerSingleSlash(0, 1.0);
    if (isDouble) {
      // Assassin shadow double-strike 90ms later
      triggerSingleSlash(0.09, 1.16);
    }
  }

  playCounterParry() {
    // 1. KOF razor-sharp metallic parry clang (inharmonic steel overtones)
    this._playNoiseBurst({
      duration: 0.08,
      gainVal: 0.18,
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 900,
      q: 1.2,
      delay: 0
    });
    this.playTone(1760, 0.22, 'triangle', 0.16, 1740, 0);
    this.playTone(2637, 0.26, 'sine', 0.14, 2600, 0.008);
    this.playTone(3520, 0.18, 'sine', 0.09, 3136, 0.015);

    // 2. Heavy low-frequency guard-break slam
    this.playTone(165, 0.24, 'sawtooth', 0.18, 42, 0.045);
    this.playTone(95, 0.26, 'sine', 0.22, 34, 0.05);

    // 3. Triumphant ascending counter triad
    this.playTone(523.25, 0.18, 'triangle', 0.13, 554.37, 0.09);
    this.playTone(659.25, 0.20, 'triangle', 0.14, 698.46, 0.145);
    this.playTone(783.99, 0.24, 'triangle', 0.14, 880, 0.20);
    this.playTone(1046.5, 0.36, 'sine', 0.15, 1174.66, 0.255);
  }

  playMaxBurst() {
    // Rising energy turbine sweep + roaring flame wave
    this._playNoiseBurst({
      duration: 0.42,
      gainVal: 0.17,
      filterType: 'bandpass',
      freqStart: 320,
      freqEnd: 2900,
      q: 1.1,
      delay: 0
    });
    this.playTone(88, 0.34, 'sawtooth', 0.17, 352, 0);
    this.playTone(130.81, 0.36, 'triangle', 0.15, 523.25, 0.03);

    // Blazing MAX awakening chord
    const burstChord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    burstChord.forEach((freq, idx) => {
      this.playTone(
        freq,
        0.52,
        idx < 2 ? 'sawtooth' : 'triangle',
        idx < 2 ? 0.09 : 0.12,
        freq * 1.015,
        0.18 + idx * 0.028
      );
    });
  }

  playAnnouncerChime(tier = 1) {
    const level = Math.max(1, Math.min(5, Math.round(Number(tier) || 1)));
    const scales = {
      1: [587.33, 880.0],
      2: [587.33, 783.99, 1046.5],
      3: [523.25, 659.25, 783.99, 1174.66],
      4: [523.25, 659.25, 783.99, 1046.5, 1318.51],
      5: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    };
    const notes = scales[level];
    const step = level >= 4 ? 0.055 : 0.068;

    notes.forEach((freq, idx) => {
      const isLast = idx === notes.length - 1;
      this.playTone(
        freq,
        isLast ? 0.42 : 0.22,
        isLast ? 'sine' : 'triangle',
        isLast ? 0.15 : 0.12,
        isLast ? freq * 1.01 : freq,
        idx * step
      );
      if (level >= 3 && isLast) {
        // Shimmering fifth / octave accent for high streaks
        this.playTone(freq * 0.5, 0.44, 'triangle', 0.1, freq * 0.5, idx * step);
      }
    });

    if (level >= 4) {
      this._playNoiseBurst({
        duration: 0.16,
        gainVal: 0.08,
        filterType: 'highpass',
        freqStart: 3600,
        freqEnd: 1600,
        q: 1.0,
        delay: (notes.length - 1) * step
      });
    }
  }

  playKO() {
    // 1. Massive arcade impact boom
    this._playNoiseBurst({
      duration: 0.34,
      gainVal: 0.22,
      filterType: 'lowpass',
      freqStart: 1400,
      freqEnd: 160,
      q: 0.9,
      delay: 0
    });
    this.playTone(135, 0.42, 'sine', 0.24, 32, 0);
    this.playTone(190, 0.28, 'sawtooth', 0.14, 48, 0.01);
    // Crisp freeze bell
    this.playTone(1567.98, 0.32, 'sine', 0.13, 1396.91, 0.03);

    // 2. Triumphant victory brass-style fanfare chord
    const fanfare = [
      { f: 392.0, d: 0.18, t: 0.24 },
      { f: 523.25, d: 0.18, t: 0.34 },
      { f: 659.25, d: 0.22, t: 0.44 },
      { f: 783.99, d: 0.62, t: 0.54 },
      { f: 1046.5, d: 0.68, t: 0.56 }
    ];
    fanfare.forEach(({ f, d, t }) => {
      this.playTone(f, d, 'triangle', 0.14, f, t);
      this.playTone(f * 0.5, d, 'sine', 0.08, f * 0.5, t);
    });
  }

  playRepairAlert() {
    this.playTone(620, 0.1, 'sine', 0.08, 480, 0);
    this.playTone(480, 0.12, 'sine', 0.08, 380, 0.12);
  }

  playGrammarSkill() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.28, 'triangle', 0.14, n * 1.03, i * 0.055);
    });
  }

  playEnemyHit() {
    this.playTone(140, 0.22, 'sawtooth', 0.15, 65, 0);
    this.playTone(95, 0.2, 'square', 0.1, 55, 0.04);
  }

  playShieldBlock() {
    this.playTone(420, 0.16, 'sine', 0.14, 840, 0);
    this.playTone(840, 0.22, 'triangle', 0.12, 1120, 0.06);
  }

  playVictory() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => {
      this.playTone(n, 0.45, 'triangle', 0.14, n, i * 0.09);
    });
  }

  speak(text, opts = {}) {
    if (this.muted || !text) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = this.accent;
      const customRate = Number(opts.rate);
      if (Number.isFinite(customRate)) {
        utter.rate = Math.max(0.65, Math.min(1.25, customRate));
      } else {
        utter.rate = opts.slow ? 0.72 : this.speechRate;
      }
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices() || [];
      const exact = voices.find(v => v.lang && v.lang.toLowerCase() === this.accent.toLowerCase());
      const prefix = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('en'));
      if (exact) utter.voice = exact;
      else if (prefix) utter.voice = prefix;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  speakExample(sentence) {
    if (this.muted || !sentence) return;
    const gentleRate = Math.max(0.7, Math.min(0.92, Math.round(this.speechRate * 0.9 * 100) / 100));
    this.speak(sentence, { rate: gentleRate });
  }
}

export const audio = new AudioEngine();
