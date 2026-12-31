export type ModCategory =
  | 'all'
  | 'jokers'
  | 'content'
  | 'qol'
  | 'decks'
  | 'visual'
  | 'api';

const EXCLUDED_EXACT = new Set([
  'lovely',
  'lovelyinjector',
  'r2modman',
  'galemodmanager',
  'gale',
  'balatromodmanager',
  'balatromobilemaker',
  'balatromodpackmanager',
  'balatrosaveeditor',
  'brainstormrerolled',
]);

export function isExcludedCatalogItem(name: string): boolean {
  const clean = name.toLowerCase().replace(/[\s\-_]/g, '');
  return EXCLUDED_EXACT.has(clean);
}

export interface CategoryDef {
  id: ModCategory;
  label: string;
  badgeLabel: string;
  dotColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: 'all',
    label: 'All Mods',
    badgeLabel: 'ALL',
    dotColor: '#ffffff',
    badgeBg: 'bg-white/10',
    badgeBorder: 'border-white/20',
    badgeText: 'text-white',
  },
  {
    id: 'jokers',
    label: 'Jokers',
    badgeLabel: 'JOKER',
    dotColor: '#fe5f55',
    badgeBg: 'bg-[#fe5f55]/15',
    badgeBorder: 'border-[#fe5f55]/40',
    badgeText: 'text-[#fe5f55]',
  },
  {
    id: 'content',
    label: 'Overhauls',
    badgeLabel: 'OVERHAUL',
    dotColor: '#cb724c',
    badgeBg: 'bg-[#cb724c]/15',
    badgeBorder: 'border-[#cb724c]/40',
    badgeText: 'text-[#cb724c]',
  },
  {
    id: 'qol',
    label: 'Quality of Life',
    badgeLabel: 'QOL',
    dotColor: '#4bc292',
    badgeBg: 'bg-[#4bc292]/15',
    badgeBorder: 'border-[#4bc292]/40',
    badgeText: 'text-[#4bc292]',
  },
  {
    id: 'decks',
    label: 'Decks',
    badgeLabel: 'DECKS',
    dotColor: '#009dff',
    badgeBg: 'bg-[#009dff]/15',
    badgeBorder: 'border-[#009dff]/40',
    badgeText: 'text-[#64c4ff]',
  },
  {
    id: 'visual',
    label: 'Visual & Audio',
    badgeLabel: 'VISUAL',
    dotColor: '#a682c9',
    badgeBg: 'bg-[#8867a5]/25',
    badgeBorder: 'border-[#8867a5]/40',
    badgeText: 'text-[#ccaee8]',
  },
  {
    id: 'api',
    label: 'API & Libs',
    badgeLabel: 'API',
    dotColor: '#f3b958',
    badgeBg: 'bg-[#f3b958]/15',
    badgeBorder: 'border-[#f3b958]/40',
    badgeText: 'text-[#f3b958]',
  },
];

// Keyword matching sets based on requirements:
// Jokers: joker, jonkler, jimbo
const JOKER_KEYWORDS = ['joker', 'jonkler', 'jimbo'];

// Content & Overhauls: overhaul, expansion, collection, pack, cryptid, pokermon, tarot, planet, spectral, voucher, challenge
const CONTENT_KEYWORDS = [
  'overhaul',
  'expansion',
  'collection',
  'pack',
  'cryptid',
  'pokermon',
  'pokemon',
  'tarot',
  'planet',
  'spectral',
  'voucher',
  'challenge',
  'content',
];

// Quality of Life: qol, speed, display, ui, tracker, shortcut, drag, search, forecast, log, calculator, tooltip
const QOL_KEYWORDS = [
  'qol',
  'speed',
  'display',
  'ui',
  'tracker',
  'shortcut',
  'drag',
  'search',
  'forecast',
  'log',
  'calculator',
  'tooltip',
  'info',
  'preview',
];

// Decks & Backs: deck, sleeve, card back, stake, blind, tag
const DECKS_KEYWORDS = ['deck', 'sleeve', 'card back', 'cardback', 'stake', 'blind', 'tag'];

// Visual & Audio: texture, skin, theme, shader, sound, music, audio, sprite, palette, contrast, art
const VISUAL_KEYWORDS = [
  'texture',
  'skin',
  'theme',
  'shader',
  'sound',
  'music',
  'audio',
  'sprite',
  'palette',
  'contrast',
  'art',
  'sfx',
  'crt',
];

// API & Libraries: api, lib, framework, steamodded, smods, nativefs, json, util, talisman, lovely
const API_KEYWORDS = [
  'api',
  'lib',
  'library',
  'framework',
  'steamodded',
  'smods',
  'nativefs',
  'json',
  'util',
  'talisman',
  'lovely',
  'hook',
  'injector',
];

export function getModCategories(mod: {
  name: string;
  description?: string;
  categories?: string[];
}): ModCategory[] {
  const text = `${mod.name} ${mod.description || ''} ${(mod.categories || []).join(' ')}`.toLowerCase();
  const matched = new Set<ModCategory>();

  const matchesAny = (keywords: string[]) => keywords.some((kw) => text.includes(kw));

  if (matchesAny(JOKER_KEYWORDS)) matched.add('jokers');
  if (matchesAny(CONTENT_KEYWORDS)) matched.add('content');
  if (matchesAny(QOL_KEYWORDS)) matched.add('qol');
  if (matchesAny(DECKS_KEYWORDS)) matched.add('decks');
  if (matchesAny(VISUAL_KEYWORDS)) matched.add('visual');
  if (matchesAny(API_KEYWORDS)) matched.add('api');

  // If none matched, default to content
  if (matched.size === 0) {
    matched.add('content');
  }

  return Array.from(matched);
}

export function getPrimaryCategory(categories: ModCategory[]): CategoryDef {
  const order: ModCategory[] = ['jokers', 'content', 'qol', 'decks', 'visual', 'api'];
  for (const cat of order) {
    if (categories.includes(cat)) {
      const found = CATEGORIES.find((c) => c.id === cat);
      if (found) return found;
    }
  }
  return CATEGORIES[2]; // Default to Content
}

/**
 * Compare two numeric dotted version strings (e.g. "v1.2.3" vs "1.2.0").
 * Returns true strictly if vOnline > vInstalled and both are numeric versions
 * (ignoring commit hashes like "7e97cb6" or arbitrary tags).
 */
export function isNewerVersion(vOnline?: string, vInstalled?: string): boolean {
  if (!vOnline || !vInstalled) return false;

  const parseNumeric = (v: string): number[] | null => {
    const base = v.trim().replace(/^v/i, '').split(/[-+]/)[0];
    if (!/^\d+(\.\d+)*$/.test(base)) return null;
    return base.split('.').map((part) => parseInt(part, 10));
  };

  const oParts = parseNumeric(vOnline);
  const iParts = parseNumeric(vInstalled);
  if (!oParts || !iParts) return false;

  const len = Math.max(oParts.length, iParts.length);
  for (let i = 0; i < len; i++) {
    const o = oParts[i] ?? 0;
    const inst = iParts[i] ?? 0;
    if (o > inst) return true;
    if (o < inst) return false;
  }

  return false;
}

/**
 * Strip stray leading "v" from non-numeric git commit hashes (e.g. "v8b98475" -> "8b98475")
 * and keep version strings clean and uniform without redundant prefixes.
 */
export function formatModVersion(version?: string): string {
  if (!version) return '';
  return version.trim().replace(/^v(?=[0-9a-z])/i, '');
}
