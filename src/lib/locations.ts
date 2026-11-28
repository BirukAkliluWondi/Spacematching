/**
 * Centralized Addis Ababa Location Catalog, Custom Input Parser,
 * Bilingual Normalization, and Alias Equivalence Matching.
 */

export const ADDIS_LOCATIONS_PAGE_1: readonly string[] = [
  'Bole',
  'Kazanchis',
  'CMC',
  'Sarbet',
  'Megenagna',
  'Mexico',
  'Ayat',
  'Summit',
  'Gerji',
  'Lebu',
  'Jemo',
  '22 (Hayahulet)',
  'Piassa',
  '4 Kilo',
];

export const ADDIS_LOCATIONS_PAGE_2: readonly string[] = [
  'Lemi Kura',
  'Yeka',
  'Arada',
  'Kirkos',
  'Akaki Kality',
  'Nifas Silk',
  'Kolfe Keraniyo',
  'Gullele',
  'Lideta',
  'Bisrate Gabriel',
  'Bethel',
  'Kera',
  '6 Kilo',
  'Kotebe',
];

export const ALL_ADDIS_LOCATIONS: readonly string[] = [
  ...ADDIS_LOCATIONS_PAGE_1,
  ...ADDIS_LOCATIONS_PAGE_2,
];

export const MINI_APP_QUICK_LOCATIONS: readonly string[] = [
  'All',
  'Bole',
  'Kazanchis',
  'CMC',
  'Sarbet',
  'Megenagna',
  'Mexico',
  'Ayat',
  'Summit',
  'Gerji',
  'Lebu',
  'Jemo',
  '22 (Hayahulet)',
  'Piassa',
  '4 Kilo',
];

export const LOCATION_AMHARIC_MAP: Record<string, string> = {
  'ሜክሲኮ': 'Mexico',
  'ቦሌ': 'Bole',
  'ካዛንቺስ': 'Kazanchis',
  'ሳርቤት': 'Sarbet',
  'መገናኛ': 'Megenagna',
  'ፒያሳ': 'Piassa',
  'ሲኤምሲ': 'CMC',
  'ገርጂ': 'Gerji',
  'አያት': 'Ayat',
  'ሰሚት': 'Summit',
  'ለቡ': 'Lebu',
  'ጀሞ': 'Jemo',
  'ሀያ ሁለት': 'Hayahulet',
  '22': 'Hayahulet',
  'ለሚ ኩራ': 'Lemi Kura',
  'የካ': 'Yeka',
  'አራት ኪሎ': '4 Kilo',
  '4 ኪሎ': '4 Kilo',
  'ስድስት ኪሎ': '6 Kilo',
  '6 ኪሎ': '6 Kilo',
  'አራዳ': 'Arada',
  'ቂርቆስ': 'Kirkos',
  'ጉለሌ': 'Gullele',
  'ልደታ': 'Lideta',
  'ኮልፌ ቀራኒዮ': 'Kolfe Keraniyo',
  'ኮልፌ': 'Kolfe',
  'አቃቂ ቃሊቲ': 'Akaki Kality',
  'አቃቂ': 'Akaki',
  'ንፋስ ስልክ': 'Nifas Silk',
  'ብስራተ ገብርኤል': 'Bisrate Gabriel',
  'ቤተል': 'Bethel',
  'ቄራ': 'Kera',
  'ኮተቤ': 'Kotebe',
  'ፊጋ': 'Figa',
  'ጣፎ': 'Tafo',
  'አዲስ አበባ': 'Addis Ababa',
};

/**
 * Bidirectional neighborhood/subcity/Amharic/spelling alias clusters.
 * Any two tokens appearing in the same cluster are treated as overlapping
 * when filtering or scoring Search / Matchmaker / Mini App queries.
 */
export const LOCATION_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['22', '22 (hayahulet)', 'hayahulet', 'haya hulet', 'haya-hulet', 'ሀያ ሁለት'],
  ['4 kilo', '4kilo', 'arat kilo', 'aratkilo', 'አራት ኪሎ', '4 ኪሎ', 'arada', 'አራዳ'],
  ['6 kilo', '6kilo', 'sidist kilo', 'sidistkilo', 'ስድስት ኪሎ', '6 ኪሎ', 'yeka', 'የካ', 'arada'],
  ['mexico', 'mexiko', 'ሜክሲኮ', 'lideta', 'ልደታ', 'kirkos', 'ቂርቆስ'],
  ['ayat', 'አያት', 'tafo', 'ጣፎ', 'lemi kura', 'ለሚ ኩራ'],
  ['summit', 'semit', 'ሰሚት', 'figa', 'ፊጋ', 'lemi kura', 'ለሚ ኩራ', 'bole'],
  ['cmc', 'ሲኤምሲ', 'lemi kura', 'ለሚ ኩራ', 'yeka', 'የካ'],
  ['gerji', 'ገርጂ', 'bole', 'ቦሌ'],
  ['jemo', 'ጀሞ', 'lebu', 'ለቡ', 'lafto', 'nifas silk', 'ንፋስ ስልክ', 'nifassilk'],
  ['bisrate gabriel', 'ብስራተ ገብርኤል', 'sarbet', 'ሳርቤት'],
  ['kera', 'ቄራ', 'kirkos', 'ቂርቆስ', 'gotera'],
  ['bethel', 'ቤተል', 'kolfe', 'kolfe keraniyo', 'ኮልፌ', 'ኮልፌ ቀራኒዮ', 'tor hailoch'],
  ['kotebe', 'ኮተቤ', 'yeka', 'የካ'],
  ['kazanchis', 'ካዛንቺስ', 'kirkos', 'ቂርቆስ'],
  ['bole', 'ቦሌ', 'bole bulbula', 'bulbula', 'atlas', 'ruwanda', 'rwanda'],
  ['piassa', 'ፒያሳ', 'piazza', 'arada', 'አራዳ'],
  ['akaki', 'akaki kality', 'kality', 'kaliti', 'saris', 'አቃቂ', 'አቃቂ ቃሊቲ'],
  ['megenagna', 'መገናኛ', 'yeka', 'የካ', 'signal'],
];

function cleanLocToken(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function expandLocationTokens(raw: string): string[] {
  const tokens = new Set<string>();
  const base = cleanLocToken(raw);
  if (!base) return [];
  tokens.add(base);

  // Strip parenthetical suffix e.g. "22 (hayahulet)" -> "22", "hayahulet"
  const parenMatch = base.match(/^(.+?)\s*\((.+?)\)$/);
  if (parenMatch) {
    tokens.add(cleanLocToken(parenMatch[1]));
    tokens.add(cleanLocToken(parenMatch[2]));
  }

  // Amharic -> English normalization
  for (const [amh, eng] of Object.entries(LOCATION_AMHARIC_MAP)) {
    const cleanAmh = cleanLocToken(amh);
    if (base === cleanAmh || base.includes(cleanAmh)) {
      tokens.add(cleanLocToken(eng));
    }
  }

  // Alias / parent subcity group expansion
  const snapshot = Array.from(tokens);
  for (const tok of snapshot) {
    for (const group of LOCATION_ALIAS_GROUPS) {
      if (group.some((alias) => alias === tok || tok.includes(alias) || alias.includes(tok))) {
        for (const member of group) {
          tokens.add(cleanLocToken(member));
        }
      }
    }
  }

  return Array.from(tokens).filter(Boolean);
}

/**
 * Checks whether any location in `queryAreas` overlaps with `candidateAreas`
 * using direct/substring matching, Amharic->English canonical mapping,
 * and neighborhood/sub-city alias clusters.
 */
export function locationsOverlap(
  queryAreas: string[] = [],
  candidateAreas: string[] = []
): boolean {
  if (!Array.isArray(queryAreas) || queryAreas.length === 0) return true;
  if (!Array.isArray(candidateAreas) || candidateAreas.length === 0) return false;

  if (candidateAreas.some((c) => cleanLocToken(c).includes('addis ababa'))) {
    return true;
  }

  const candidateExpanded = new Set<string>();
  const candidateRaw: string[] = [];
  for (const cand of candidateAreas) {
    const cleanCand = cleanLocToken(cand);
    if (!cleanCand) continue;
    candidateRaw.push(cleanCand);
    for (const exp of expandLocationTokens(cleanCand)) {
      candidateExpanded.add(exp);
    }
  }

  for (const q of queryAreas) {
    const cleanQ = cleanLocToken(q);
    if (!cleanQ) continue;
    if (cleanQ === 'all' || cleanQ === 'addis ababa') return true;

    const qExpanded = expandLocationTokens(cleanQ);
    for (const qTok of qExpanded) {
      if (candidateExpanded.has(qTok)) return true;
      for (const cRaw of candidateRaw) {
        if (cRaw === qTok || (qTok.length >= 3 && (cRaw.includes(qTok) || qTok.includes(cRaw)))) {
          return true;
        }
      }
    }
  }

  return false;
}

function toDisplayLocationLabel(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  // Match canonical preset label (exact or inside parentheses)
  const lower = trimmed.toLowerCase();
  const presetHit = ALL_ADDIS_LOCATIONS.find(
    (p) => p.toLowerCase() === lower || p.toLowerCase().includes(`(${lower})`)
  );
  if (presetHit) return presetHit;

  // Map Amharic exact input to canonical bilingual/Latin preset if applicable
  const amhMapped = LOCATION_AMHARIC_MAP[trimmed];
  if (amhMapped) {
    const mappedPreset = ALL_ADDIS_LOCATIONS.find(
      (p) => p.toLowerCase() === amhMapped.toLowerCase() || p.toLowerCase().includes(`(${amhMapped.toLowerCase()})`)
    );
    return mappedPreset || amhMapped;
  }

  // Keep Amharic / non-ASCII text cleanly intact, title-case plain Latin words
  if (/[^\x00-\x7F]/.test(trimmed)) return trimmed;
  return trimmed
    .split(' ')
    .map((w) => (w.length <= 3 && w === w.toUpperCase() && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

export interface ParsedCustomLocationsResult {
  added: string[];
  merged: string[];
  error?: string;
}

/**
 * Validates and parses comma/newline/ampersand-separated custom locations typed by a user.
 * Rejects URLs, @handles, slash commands, phone numbers, and single-char/overlong junk.
 */
export function parseCustomLocationsInput(
  rawText: string,
  existing: string[] = [],
  options: { maxPerInput?: number; maxTotal?: number } = {}
): ParsedCustomLocationsResult {
  const maxPerInput = options.maxPerInput ?? 3;
  const maxTotal = options.maxTotal ?? 15;

  const trimmedAll = String(rawText || '').trim();
  if (!trimmedAll) {
    return {
      added: [],
      merged: [...existing],
      error: 'Please enter a valid neighborhood or area name (e.g. Ayat, Hayahulet, Kera). / እባክዎ ትክክለኛ የአካባቢ ስም ያስገቡ።',
    };
  }

  if (trimmedAll.startsWith('/')) {
    return {
      added: [],
      merged: [...existing],
      error: 'Please type an area name, not a command. / እባክዎ ትክክለኛ የአካባቢ ስም ይጻፉ።',
    };
  }

  if (/https?:\/\/|www\.|t\.me\//i.test(trimmedAll) || trimmedAll.includes('@')) {
    return {
      added: [],
      merged: [...existing],
      error: 'Links and usernames are not allowed as area names. / ማስፈንጠሪያዎች ወይም @username አይፈቀዱም።',
    };
  }

  const parts = trimmedAll
    .split(/[,;&\n]+/)
    .map((p) => p.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  if (parts.length === 0) {
    return {
      added: [],
      merged: [...existing],
      error: 'Please type at least one neighborhood name (e.g. Figa, Hayat). / እባክዎ ቢያንስ 1 የአካባቢ ስም ያስገቡ።',
    };
  }

  const existingLower = new Set(existing.map((e) => e.trim().toLowerCase()));
  const added: string[] = [];

  for (const part of parts) {
    if (added.length >= maxPerInput) break;
    if (/https?:\/\/|www\.|t\.me\//i.test(part) || part.includes('@')) {
      return {
        added: [],
        merged: [...existing],
        error: 'Links and usernames are not allowed as area names. / ማስፈንጠሪያዎች ወይም @username አይፈቀዱም።',
      };
    }

    const digitsOnly = part.replace(/[\s+()-]/g, '');
    if (/^\d{5,}$/.test(digitsOnly) || /^(?:09|07|\+?251)\d{6,}$/.test(digitsOnly)) {
      return {
        added: [],
        merged: [...existing],
        error: 'Please enter an area name, not a phone number. / እባክዎ ስልክ ቁጥር ሳይሆን የአካባቢ ስም ያስገቡ።',
      };
    }

    if (part.length < 2 || part.length > 40) {
      return {
        added: [],
        merged: [...existing],
        error: 'Each area name must be between 2 and 40 characters. / እያንዳንዱ የአካባቢ ስም ከ2 እስከ 40 ፊደላት መሆን አለበት።',
      };
    }

    // Must contain at least one Latin or Ethiopic letter (reject pure punctuation/digits like "123")
    if (!/[a-zA-Z\u1200-\u137F]/.test(part)) {
      return {
        added: [],
        merged: [...existing],
        error: 'Please enter a real neighborhood name in English or Amharic. / እባክዎ ትክክለኛ የአካባቢ ስም በእንግሊዝኛ ወይም በአማርኛ ያስገቡ።',
      };
    }

    const label = toDisplayLocationLabel(part);
    const key = label.toLowerCase();
    if (label && !existingLower.has(key)) {
      existingLower.add(key);
      added.push(label);
    }
  }

  const merged = [...existing, ...added].slice(0, maxTotal);
  return { added, merged };
}

/**
 * Normalizes a location label into a clean Telegram hashtag token (without `#`).
 */
export function normalizeLocationForHashtag(rawLoc: string): string {
  const trimmed = String(rawLoc || '').trim();
  if (!trimmed) return 'AddisAbaba';

  // "22 (Hayahulet)" -> "Hayahulet"
  const parenMatch = trimmed.match(/\(([^)]+)\)/);
  if (parenMatch && /[a-zA-Z]/.test(parenMatch[1])) {
    const cleanParen = parenMatch[1].replace(/[^a-zA-Z0-9]/g, '');
    if (cleanParen) return cleanParen;
  }

  const slashHead = trimmed.includes('/') ? trimmed.split('/')[0].trim() : trimmed;
  const cleanSlash = slashHead.replace(/[^a-zA-Z0-9]/g, '');
  if (cleanSlash) return cleanSlash;

  for (const [amh, eng] of Object.entries(LOCATION_AMHARIC_MAP)) {
    if (trimmed.includes(amh)) {
      const cleanEng = eng.replace(/[^a-zA-Z0-9]/g, '');
      if (cleanEng) return cleanEng;
    }
  }

  return trimmed.replace(/[^a-zA-Z0-9]/g, '') || 'AddisAbaba';
}
