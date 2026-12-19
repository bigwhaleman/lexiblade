// LexiBlade V9 Dual-Theme Controller
// Default: 'light' (Warm Paper Editorial) | Optional: 'dark' (Obsidian Editorial Night)

const STORAGE_THEME_KEY = 'lexiblade_theme_v1';
const VALID_THEMES = new Set(['light', 'dark']);

function normalizeTheme(value) {
  return VALID_THEMES.has(value) ? value : 'light';
}

export function getTheme() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (VALID_THEMES.has(attr)) return attr;
  }
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (VALID_THEMES.has(saved)) return saved;
  } catch {}
  return 'light';
}

export function isLightTheme() {
  return getTheme() === 'light';
}

function syncToggleButton(theme) {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-theme-toggle');
  if (!btn) return;
  const isLight = theme === 'light';
  btn.textContent = isLight ? '☾ 星夜' : '☀ 日间';
  btn.title = isLight
    ? '当前：暖纸日间模式，点击切换至黑曜星夜模式'
    : '当前：黑曜星夜模式，点击切换至暖纸日间模式';
  btn.setAttribute('aria-label', btn.title);
  btn.setAttribute('aria-pressed', String(!isLight));
  btn.classList.toggle('is-dark-active', !isLight);
}

export function applyTheme(nextTheme, { persist = true, emit = true } = {}) {
  const theme = normalizeTheme(nextTheme);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }
  if (persist) {
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {}
  }
  syncToggleButton(theme);
  if (emit && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lexiblade:themechange', { detail: { theme } }));
  }
  return theme;
}

export function toggleTheme() {
  return applyTheme(isLightTheme() ? 'dark' : 'light');
}

export function initThemeController() {
  const current = applyTheme(getTheme(), { persist: false, emit: false });
  if (typeof document !== 'undefined') {
    const btn = document.getElementById('btn-theme-toggle');
    if (btn && !btn.dataset.themeBound) {
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', () => {
        toggleTheme();
      });
    }
  }
  if (typeof window !== 'undefined') {
    window.LexiTheme = {
      get: getTheme,
      isLight: isLightTheme,
      set: (t) => applyTheme(t),
      toggle: toggleTheme
    };
  }
  return current;
}
