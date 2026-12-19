// Original Vector Weapon Renderer (10 Archetypes x 6 Elements)

export const ELEMENT_PALETTES = {
  fire: {
    name: '炽焰',
    primary: '#f97316',
    secondary: '#fbbf24',
    dark: '#7c2d12',
    glow: 'rgba(249, 115, 22, 0.55)',
    particle: '#fb923c'
  },
  ice: {
    name: '寒霜',
    primary: '#38bdf8',
    secondary: '#e0f2fe',
    dark: '#0c4a6e',
    glow: 'rgba(56, 189, 248, 0.55)',
    particle: '#7dd3fc'
  },
  lightning: {
    name: '雷霆',
    primary: '#eab308',
    secondary: '#fef08a',
    dark: '#713f12',
    glow: 'rgba(234, 179, 8, 0.55)',
    particle: '#fde047'
  },
  light: {
    name: '圣光',
    primary: '#f59e0b',
    secondary: '#fef3c7',
    dark: '#78350f',
    glow: 'rgba(245, 158, 11, 0.55)',
    particle: '#fcd34d'
  },
  wind: {
    name: '疾风',
    primary: '#10b981',
    secondary: '#a7f3d0',
    dark: '#064e3b',
    glow: 'rgba(16, 185, 129, 0.55)',
    particle: '#34d399'
  },
  arcane: {
    name: '奥术',
    primary: '#a855f7',
    secondary: '#e9d5ff',
    dark: '#581c87',
    glow: 'rgba(168, 85, 247, 0.55)',
    particle: '#c084fc'
  }
};

export const WEAPON_TYPES = [
  'blade', 'staff', 'spear', 'bow', 'axe',
  'shield', 'daggers', 'scythe', 'grimoire', 'hammer'
];

export function renderWeaponSVG(type = 'blade', element = 'fire', opts = {}) {
  const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire;
  const uid = opts.uid || `${type}-${element}-${Math.random().toString(36).slice(2, 7)}`;
  const size = opts.size || 64;
  const rusting = !!opts.rusting;
  const locked = !!opts.locked;

  const p1 = locked ? '#64748b' : (rusting ? '#b45309' : pal.primary);
  const p2 = locked ? '#94a3b8' : (rusting ? '#d97706' : pal.secondary);
  const pd = locked ? '#1e293b' : (rusting ? '#451a03' : pal.dark);

  let body = '';
  switch (type) {
    case 'blade':
      body = `
        <path d="M52 10 L44 24 L26 42 L22 38 L40 20 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.6"/>
        <path d="M52 10 L41 21 L24 38" stroke="#fff" stroke-width="1.2" opacity="0.7" fill="none"/>
        <rect x="16" y="34" width="16" height="4.5" rx="2" transform="rotate(45 24 36)" fill="${p2}" stroke="${pd}" stroke-width="1.3"/>
        <path d="M21 43 L13 51" stroke="${pd}" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="12" cy="52" r="3.4" fill="${p1}" stroke="${pd}" stroke-width="1.2"/>
      `;
      break;
    case 'staff':
      body = `
        <path d="M14 52 L42 24" stroke="${pd}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M14 52 L42 24" stroke="#d6b48c" stroke-width="2" stroke-linecap="round"/>
        <path d="M38 14 C46 8, 56 14, 52 24 C49 30, 42 28, 42 24" fill="none" stroke="${p2}" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="46,12 52,19 46,26 40,19" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.3"/>
        <circle cx="46" cy="19" r="2.5" fill="#fff" opacity="0.85"/>
      `;
      break;
    case 'spear':
      body = `
        <path d="M12 52 L42 22" stroke="${pd}" stroke-width="3.8" stroke-linecap="round"/>
        <path d="M12 52 L42 22" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M54 10 L46 26 L42 22 L38 18 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.5"/>
        <path d="M36 22 L42 28" stroke="${p2}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="39" cy="25" r="2.6" fill="${p1}"/>
      `;
      break;
    case 'bow':
      body = `
        <path d="M18 14 C42 12, 52 26, 46 50" fill="none" stroke="url(#g-${uid})" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M18 14 L46 50" stroke="${p2}" stroke-width="1.3" stroke-dasharray="2 1" opacity="0.9"/>
        <path d="M16 48 L48 16" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <polygon points="51,13 42,15 49,22" fill="${p1}" stroke="${pd}" stroke-width="1.1"/>
      `;
      break;
    case 'axe':
      body = `
        <path d="M14 52 L46 20" stroke="${pd}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M14 52 L46 20" stroke="#b08968" stroke-width="2" stroke-linecap="round"/>
        <path d="M34 14 C46 10, 56 20, 52 34 C44 30, 38 24, 34 14 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.6"/>
        <path d="M36 28 C28 24, 24 18, 28 12 C32 18, 36 22, 36 28 Z" fill="${p2}" stroke="${pd}" stroke-width="1.3"/>
      `;
      break;
    case 'shield':
      body = `
        <path d="M32 9 L50 16 V32 C50 44, 41 52, 32 56 C23 52, 14 44, 14 32 V16 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="2"/>
        <path d="M32 14 L45 19 V31 C45 40, 38 46, 32 50 C26 46, 19 40, 19 31 V19 Z" fill="${pd}" opacity="0.28"/>
        <path d="M32 18 L36 29 L44 30 L37 36 L39 44 L32 39 L25 44 L27 36 L20 30 L28 29 Z" fill="${p2}" stroke="${pd}" stroke-width="1"/>
      `;
      break;
    case 'daggers':
      body = `
        <path d="M48 12 L34 32 L28 28 L42 14 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.4"/>
        <path d="M29 31 L20 42" stroke="${pd}" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M16 14 L36 36 L31 41 L15 20 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.4"/>
        <path d="M34 38 L44 48" stroke="${pd}" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="29" cy="31" r="2.6" fill="${p2}"/>
        <circle cx="34" cy="38" r="2.6" fill="${p2}"/>
      `;
      break;
    case 'scythe':
      body = `
        <path d="M16 54 L42 16" stroke="${pd}" stroke-width="4" stroke-linecap="round"/>
        <path d="M42 16 C30 10, 14 14, 10 28 C18 22, 30 22, 42 26 Z" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.6"/>
        <path d="M12 26 C18 18, 30 16, 40 19" stroke="#fff" stroke-width="1.2" fill="none" opacity="0.7"/>
      `;
      break;
    case 'grimoire':
      body = `
        <rect x="15" y="12" width="34" height="40" rx="4" fill="url(#g-${uid})" stroke="${pd}" stroke-width="2"/>
        <rect x="19" y="16" width="26" height="32" rx="2" fill="${pd}" opacity="0.35"/>
        <path d="M21 12 V52" stroke="${p2}" stroke-width="3"/>
        <circle cx="34" cy="32" r="8" fill="none" stroke="${p2}" stroke-width="2"/>
        <polygon points="34,25 36,30 41,32 36,34 34,39 32,34 27,32 32,30" fill="#fff"/>
      `;
      break;
    case 'hammer':
    default:
      body = `
        <path d="M15 51 L41 25" stroke="${pd}" stroke-width="4.8" stroke-linecap="round"/>
        <path d="M15 51 L41 25" stroke="#b08968" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="30" y="10" width="22" height="16" rx="3" transform="rotate(45 41 18)" fill="url(#g-${uid})" stroke="${pd}" stroke-width="1.8"/>
        <circle cx="41" cy="18" r="3" fill="${p2}"/>
      `;
      break;
  }

  const crackOverlay = rusting ? `
    <path d="M24 20 L30 28 L26 36 L34 42" stroke="#fef08a" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.9"/>
  ` : '';

  return `
    <svg class="weapon-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="g-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${p2}"/>
          <stop offset="55%" stop-color="${p1}"/>
          <stop offset="100%" stop-color="${pd}"/>
        </linearGradient>
      </defs>
      ${body}
      ${crackOverlay}
    </svg>
  `;
}
