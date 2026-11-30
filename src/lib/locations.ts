/**
 * Centralized Addis Ababa 79-Neighborhood Catalog, Top-10 Quick Presets,
 * Smart Auto-Match / Disambiguation Search, Custom Input Validation,
 * Bilingual Normalization, and Alias Equivalence Matching.
 */

export const TOP_10_ADDIS_PRESETS: readonly string[] = [
  'Bole',
  'Kazanchis',
  'CMC',
  'Sarbet',
  'Megenagna',
  'Mexico',
  'Ayat',
  'Gerji',
  '22 (Haya Hulet)',
  'Piazza',
];

export const ALL_ADDIS_NEIGHBORHOODS: readonly string[] = [
  // Bole & Airport Corridor
  'Bole',
  'Bole Medhanialem',
  'Bole Atlas',
  'Bole Rwanda',
  'Bole Japan',
  'Bole Bulbula',
  'Bole Michael',
  'Wollo Sefer',
  'Gerji',
  'Jackros',
  'Goro',
  // Central / Kazanchis / Kirkos / Lideta
  'Kazanchis',
  'Meskel Square',
  'Olympia',
  'Dembel',
  'Mexico',
  'Lideta',
  'Stadium',
  'Legehar',
  'Beherawi',
  'Urael',
  'Bambis',
  'Kera',
  'Gotera',
  // North / Arada / Gullele / Yeka West
  'Piazza',
  'Arat Kilo',
  'Sidist Kilo',
  'Amist Kilo',
  'Shiro Meda',
  'Entoto',
  'Kechene',
  'Gullele',
  'Addisu Gebeya',
  'Kebena',
  'Ferensay Legasion',
  'Jan Meda',
  'Bella',
  // West / Merkato / Kolfe / Burayu
  'Merkato',
  'Autobus Tera',
  'Teklehaimanot',
  'Abnet',
  'Tor Hailoch',
  'Bethel',
  'Ayer Tena',
  'Zenebework',
  'Alert',
  'Kolfe',
  'Asko',
  'Wingate',
  'Burayu',
  // South / Sarbet / Lebu / Jemo / Akaki-Kality
  'Old Airport',
  'Bisrate Gebriel',
  'Sarbet',
  'Gofa',
  'Mekanisa',
  'Lebu',
  'Jemo',
  'Lafto',
  'Hana Mariam',
  'Saris',
  'Kality',
  'Akaki',
  'Gelan',
  'Tulu Dimtu',
  'Koye Feche',
  // East / Megenagna / CMC / Lemi Kura
  'Megenagna',
  'Gurd Shola',
  '22 (Haya Hulet)',
  'Hayahulet Mazoria',
  'Signal',
  'Shola',
  'Kotebe',
  'Kara',
  'Yeka Abado',
  'CMC',
  'Summit',
  'Ayat',
  'Tafo',
  'Lemi Kura',
];

// Backward-compatible aliases kept for existing callers/tests
export const ADDIS_LOCATIONS_PAGE_1: readonly string[] = TOP_10_ADDIS_PRESETS;
export const ADDIS_LOCATIONS_PAGE_2: readonly string[] = ALL_ADDIS_NEIGHBORHOODS.filter(
  (n) => !TOP_10_ADDIS_PRESETS.includes(n)
);
export const ALL_ADDIS_LOCATIONS: readonly string[] = ALL_ADDIS_NEIGHBORHOODS;

export const AREA_EXTRA_PAGE_SIZE = 12;

export const ADDIS_LOCATIONS_EXTRA_AZ: readonly string[] = ADDIS_LOCATIONS_PAGE_2
  .slice()
  .sort((a, b) => a.localeCompare(b, 'en'));

export function getTotalAreaPages(): number {
  return 1 + Math.ceil(ADDIS_LOCATIONS_EXTRA_AZ.length / AREA_EXTRA_PAGE_SIZE);
}

export function clampAreaPage(page: unknown): number {
  const parsed = typeof page === 'number' ? page : parseInt(String(page ?? '0'), 10);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) return 0;
  return Math.max(0, Math.min(getTotalAreaPages() - 1, Math.trunc(parsed)));
}

export function getAreaPageItems(page: unknown): {
  page: number;
  totalPages: number;
  items: readonly string[];
  isTopPresetsPage: boolean;
} {
  const safePage = clampAreaPage(page);
  const totalPages = getTotalAreaPages();
  if (safePage === 0) {
    return { page: 0, totalPages, items: TOP_10_ADDIS_PRESETS, isTopPresetsPage: true };
  }
  const start = (safePage - 1) * AREA_EXTRA_PAGE_SIZE;
  return {
    page: safePage,
    totalPages,
    items: ADDIS_LOCATIONS_EXTRA_AZ.slice(start, start + AREA_EXTRA_PAGE_SIZE),
    isTopPresetsPage: false,
  };
}

export function isCatalogLocation(area: string): boolean {
  return ALL_ADDIS_NEIGHBORHOODS.includes(area);
}

export function parseLocationPageCallback(callbackData: string): number {
  const raw = String(callbackData || '').split(':').pop();
  return clampAreaPage(raw);
}

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export function buildLocationGridRows(params: {
  selectedList: string[];
  page?: number;
  togglePrefix?: string;
  singleSelectCallbackPrefix?: string;
  pagePrefix: string;
  otherCallback: string;
  selectAllCallback?: string;
  selectAllText?: string;
  clearCustomCallback?: string;
}): TelegramInlineButton[][] {
  const { page, totalPages, items, isTopPresetsPage } = getAreaPageItems(params.page);
  const isAllSelected =
    TOP_10_ADDIS_PRESETS.length > 0 &&
    TOP_10_ADDIS_PRESETS.every((s) => params.selectedList.includes(s));
  const customSelected = params.selectedList.filter((s) => !isCatalogLocation(s));

  const gridRows: TelegramInlineButton[][] = [];
  if (params.selectAllCallback) {
    gridRows.push([
      {
        text: isAllSelected
          ? '✅ All Selected / ሁሉም ተመርጠዋል'
          : (params.selectAllText || 'Select All Areas / ሁሉንም ምረጥ'),
        callback_data: params.selectAllCallback,
      },
    ]);
  }

  for (let i = 0; i < items.length; i += 2) {
    const row: TelegramInlineButton[] = [];
    const item1 = items[i];
    const isSel1 = params.selectedList.includes(item1);
    row.push({
      text: `${isSel1 ? '✅ ' : ''}${item1}`,
      callback_data: params.singleSelectCallbackPrefix
        ? `${params.singleSelectCallbackPrefix}:${item1}`
        : `${params.togglePrefix}:${item1}`,
    });

    if (i + 1 < items.length) {
      const item2 = items[i + 1];
      const isSel2 = params.selectedList.includes(item2);
      row.push({
        text: `${isSel2 ? '✅ ' : ''}${item2}`,
        callback_data: params.singleSelectCallbackPrefix
          ? `${params.singleSelectCallbackPrefix}:${item2}`
          : `${params.togglePrefix}:${item2}`,
      });
    }
    gridRows.push(row);
  }

  // Dedicated Prev / Page / Next row directly under the area grid
  if (totalPages > 1) {
    if (isTopPresetsPage) {
      gridRows.push([
        { text: `1 / ${totalPages} · Top 10`, callback_data: 'loc_page_noop' },
        { text: `Next (All ${ALL_ADDIS_NEIGHBORHOODS.length}) ➡️`, callback_data: `${params.pagePrefix}:1` },
      ]);
    } else if (page < totalPages - 1) {
      gridRows.push([
        { text: '⬅️ Prev', callback_data: `${params.pagePrefix}:${page - 1}` },
        { text: `${page + 1} / ${totalPages} · A–Z`, callback_data: 'loc_page_noop' },
        { text: 'Next ➡️', callback_data: `${params.pagePrefix}:${page + 1}` },
      ]);
    } else {
      gridRows.push([
        { text: '⬅️ Prev', callback_data: `${params.pagePrefix}:${page - 1}` },
        { text: `${page + 1} / ${totalPages} · A–Z`, callback_data: 'loc_page_noop' },
        { text: 'Top 10 ↩️', callback_data: `${params.pagePrefix}:0` },
      ]);
    }
  }

  const customRow: TelegramInlineButton[] = [
    {
      text: `🔍 Search / Type Place (${ALL_ADDIS_NEIGHBORHOODS.length}+ Areas) · ቦታ ይጻፉ`,
      callback_data: params.otherCallback,
    },
  ];
  if (customSelected.length > 0 && params.clearCustomCallback) {
    customRow.push({
      text: `Clear Custom (${customSelected.length})`,
      callback_data: params.clearCustomCallback,
    });
  }
  gridRows.push(customRow);

  return gridRows;
}

export const MINI_APP_QUICK_LOCATIONS: readonly string[] = [
  'All',
  ...TOP_10_ADDIS_PRESETS,
];

export const LOCATION_AMHARIC_MAP: Record<string, string> = {
  'ቦሌ': 'Bole',
  'ቦሌ መድኃኒዓለም': 'Bole Medhanialem',
  'ቦሌ አትላስ': 'Bole Atlas',
  'ቦሌ ሩዋንዳ': 'Bole Rwanda',
  'ቦሌ ጃፓን': 'Bole Japan',
  'ቦሌ ቡልቡላ': 'Bole Bulbula',
  'ቦሌ ሚካኤል': 'Bole Michael',
  'ወሎ ሰፈር': 'Wollo Sefer',
  'ካዛንቺስ': 'Kazanchis',
  'መስቀል አደባባይ': 'Meskel Square',
  'ኦሎምፒያ': 'Olympia',
  'ደምበል': 'Dembel',
  'ሜክሲኮ': 'Mexico',
  'ልደታ': 'Lideta',
  'ስታዲየም': 'Stadium',
  'ለገሃር': 'Legehar',
  'ብሄራዊ': 'Beherawi',
  'ፒያሳ': 'Piazza',
  'አራት ኪሎ': 'Arat Kilo',
  '4 ኪሎ': 'Arat Kilo',
  'ስድስት ኪሎ': 'Sidist Kilo',
  '6 ኪሎ': 'Sidist Kilo',
  'አምስት ኪሎ': 'Amist Kilo',
  '5 ኪሎ': 'Amist Kilo',
  'ሽሮ ሜዳ': 'Shiro Meda',
  'እንጦጦ': 'Entoto',
  'ቀጨኔ': 'Kechene',
  'ጉለሌ': 'Gullele',
  'አዲሱ ገበያ': 'Addisu Gebeya',
  'መርካቶ': 'Merkato',
  'አውቶቡስ ተራ': 'Autobus Tera',
  'ተክለሃይማኖት': 'Teklehaimanot',
  'አብነት': 'Abnet',
  'ጦር ኃይሎች': 'Tor Hailoch',
  'ቤተል': 'Bethel',
  'አየር ጤና': 'Ayer Tena',
  'ዘነበወርቅ': 'Zenebework',
  'አለርት': 'Alert',
  'ኮልፌ': 'Kolfe',
  'አስኮ': 'Asko',
  'ዊንጌት': 'Wingate',
  'ቡራዩ': 'Burayu',
  'ኦልድ ኤርፖርት': 'Old Airport',
  'ብስራተ ገብርኤል': 'Bisrate Gebriel',
  'ሳርቤት': 'Sarbet',
  'ቄራ': 'Kera',
  'ጎፋ': 'Gofa',
  'ጎተራ': 'Gotera',
  'መካኒሳ': 'Mekanisa',
  'ለቡ': 'Lebu',
  'ጀሞ': 'Jemo',
  'ላፍቶ': 'Lafto',
  'ሃና ማርያም': 'Hana Mariam',
  'ሳሪስ': 'Saris',
  'ቃሊቲ': 'Kality',
  'አቃቂ': 'Akaki',
  'ገላን': 'Gelan',
  'ቱሉ ዲምቱ': 'Tulu Dimtu',
  'ኮዬ ፈጬ': 'Koye Feche',
  'ገርጂ': 'Gerji',
  'ጃክሮስ': 'Jackros',
  'ጎሮ': 'Goro',
  'መገናኛ': 'Megenagna',
  'ጉርድ ሾላ': 'Gurd Shola',
  'ሀያ ሁለት': '22 (Haya Hulet)',
  '22': '22 (Haya Hulet)',
  'ሀያ ሁለት ማዞሪያ': 'Hayahulet Mazoria',
  'ኡራኤል': 'Urael',
  'ባምቢስ': 'Bambis',
  'ሲግናል': 'Signal',
  'ሾላ': 'Shola',
  'ቀበና': 'Kebena',
  'ፈረንሳይ ለጋሲዮን': 'Ferensay Legasion',
  'ጃንሜዳ': 'Jan Meda',
  'ቤላ': 'Bella',
  'ኮተቤ': 'Kotebe',
  'ካራ': 'Kara',
  'የካ አባዶ': 'Yeka Abado',
  'ሲኤምሲ': 'CMC',
  'ሰሚት': 'Summit',
  'አያት': 'Ayat',
  'ጣፎ': 'Tafo',
  'ለሚ ኩራ': 'Lemi Kura',
  'ፊጋ': 'Figa',
  'አዲስ አበባ': 'Addis Ababa',
};

/**
 * Explicit exact spelling/legacy/Amharic synonym map -> canonical 79 neighborhood name.
 */
const CANONICAL_SYNONYM_MAP: Record<string, string> = {
  piassa: 'Piazza',
  piazza: 'Piazza',
  '4 kilo': 'Arat Kilo',
  '4kilo': 'Arat Kilo',
  'arat kilo': 'Arat Kilo',
  aratkilo: 'Arat Kilo',
  '6 kilo': 'Sidist Kilo',
  '6kilo': 'Sidist Kilo',
  'sidist kilo': 'Sidist Kilo',
  sidistkilo: 'Sidist Kilo',
  '5 kilo': 'Amist Kilo',
  '5kilo': 'Amist Kilo',
  'amist kilo': 'Amist Kilo',
  '22': '22 (Haya Hulet)',
  hayahulet: '22 (Haya Hulet)',
  'haya hulet': '22 (Haya Hulet)',
  '22 (hayahulet)': '22 (Haya Hulet)',
  '22 (haya hulet)': '22 (Haya Hulet)',
  'bisrate gabriel': 'Bisrate Gebriel',
  'bisrate gebriel': 'Bisrate Gebriel',
  mexiko: 'Mexico',
  semit: 'Summit',
  medhanialem: 'Bole Medhanialem',
  atlas: 'Bole Atlas',
  rwanda: 'Bole Rwanda',
  ruwanda: 'Bole Rwanda',
  bulbula: 'Bole Bulbula',
  ferensay: 'Ferensay Legasion',
  'ferensay legasion': 'Ferensay Legasion',
  addisu: 'Addisu Gebeya',
  'tor hailoch': 'Tor Hailoch',
  'torhayloch': 'Tor Hailoch',
  kaliti: 'Kality',
  koye: 'Koye Feche',
  tulu: 'Tulu Dimtu',
  hana: 'Hana Mariam',
};

/**
 * Bidirectional neighborhood/sub-city/legacy alias clusters used during Matchmaker & Mini App filtering.
 * Note: Specific Bole sub-hubs (e.g. Bole Bulbula vs Bole Medhanialem) stay distinct from each other
 * so searching "Bole Bulbula" doesn't cross-match "Bole Medhanialem", while searching broad "Bole" matches both via substring.
 */
export const LOCATION_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['22', '22 (haya hulet)', '22 (hayahulet)', 'hayahulet', 'haya hulet', 'hayahulet mazoria', 'ሀያ ሁለት', 'ሀያ ሁለት ማዞሪያ'],
  ['piazza', 'piassa', 'ፒያሳ'],
  ['arat kilo', '4 kilo', '4kilo', 'aratkilo', 'አራት ኪሎ', '4 ኪሎ'],
  ['sidist kilo', '6 kilo', '6kilo', 'sidistkilo', 'ስድስት ኪሎ', '6 ኪሎ'],
  ['amist kilo', '5 kilo', '5kilo', 'አምስት ኪሎ', '5 ኪሎ'],
  ['bisrate gebriel', 'bisrate gabriel', 'ብስራተ ገብርኤል'],
  ['mexico', 'mexiko', 'ሜክሲኮ'],
  ['bole atlas', 'atlas', 'ቦሌ አትላስ'],
  ['bole rwanda', 'rwanda', 'ruwanda', 'ቦሌ ሩዋንዳ'],
  ['bole medhanialem', 'medhanialem', 'ቦሌ መድኃኒዓለም'],
  ['bole bulbula', 'bulbula', 'ቦሌ ቡልቡላ'],
  ['bole japan', 'ቦሌ ጃፓን'],
  ['bole michael', 'ቦሌ ሚካኤል'],
  ['wollo sefer', 'wolo sefer', 'ወሎ ሰፈር'],
  ['summit', 'semit', 'ሰሚት', 'figa', 'ፊጋ'],
  ['lemi kura', 'ለሚ ኩራ', 'ayat', 'አያት', 'cmc', 'ሲኤምሲ', 'summit', 'ሰሚት', 'tafo', 'ጣፎ', 'yeka abado', 'የካ አባዶ'],
  ['kolfe', 'kolfe keraniyo', 'ኮልፌ', 'ኮልፌ ቀራኒዮ'],
  ['akaki', 'kality', 'kaliti', 'akaki kality', 'አቃቂ', 'አቃቂ ቃሊቲ', 'ቃሊቲ'],
  ['nifas silk', 'ንፋስ ስልክ', 'jemo', 'ጀሞ', 'lebu', 'ለቡ', 'lafto', 'ላፍቶ', 'hana mariam', 'ሃና ማርያም'],
  ['yeka', 'የካ', 'kotebe', 'ኮተቤ', 'kara', 'ካራ', 'megenagna', 'መገናኛ', 'gurd shola', 'ጉርድ ሾላ', 'shola', 'ሾላ'],
  ['arada', 'አራዳ', 'piazza', 'piassa', 'arat kilo', '4 kilo', 'amist kilo', '5 kilo', 'jan meda', 'ጃንሜዳ'],
  ['kirkos', 'ቂርቆስ', 'kazanchis', 'ካዛንቺስ', 'olympia', 'dembel', 'bambis', 'urael', 'meskel square', 'kera', 'gotera'],
  ['gullele', 'ጉለሌ', 'shiro meda', 'ሽሮ ሜዳ', 'entoto', 'እንጦጦ', 'kechene', 'ቀጨኔ', 'addisu gebeya', 'አዲሱ ገበያ', 'wingate', 'ዊንጌት'],
  ['lideta', 'ልደታ', 'abnet', 'አብነት', 'mexico', 'ሜክሲኮ', 'stadium', 'legehar', 'beherawi'],
  ['merkato', 'መርካቶ', 'autobus tera', 'አውቶቡስ ተራ', 'teklehaimanot', 'ተክለሃይማኖት'],
  ['tor hailoch', 'torhayloch', 'ጦር ኃይሎች', 'bethel', 'ቤተል', 'ayer tena', 'አየር ጤና', 'zenebework', 'alert', 'asko', 'burayu'],
  ['sarbet', 'ሳርቤት', 'old airport', 'ኦልድ ኤርፖርት', 'bisrate gebriel', 'bisrate gabriel', 'mekanisa', 'gofa'],
  ['gerji', 'ገርጂ', 'jackros', 'ጃክሮስ', 'goro', 'ጎሮ'],
  ['saris', 'ሳሪስ', 'gelan', 'ገላን', 'tulu dimtu', 'ቱሉ ዲምቱ', 'koye feche', 'ኮዬ ፈጬ'],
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

  const parenMatch = base.match(/^(.+?)\s*\((.+?)\)$/);
  if (parenMatch) {
    tokens.add(cleanLocToken(parenMatch[1]));
    tokens.add(cleanLocToken(parenMatch[2]));
  }

  for (const [amh, eng] of Object.entries(LOCATION_AMHARIC_MAP)) {
    const cleanAmh = cleanLocToken(amh);
    if (base === cleanAmh || base.includes(cleanAmh)) {
      tokens.add(cleanLocToken(eng));
    }
  }

  const snapshot = Array.from(tokens);
  for (const tok of snapshot) {
    for (const group of LOCATION_ALIAS_GROUPS) {
      if (group.some((alias) => alias === tok)) {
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

export type NeighborhoodSearchResult =
  | { kind: 'exact'; match: string }
  | { kind: 'unique'; match: string }
  | { kind: 'ambiguous'; matches: string[] }
  | { kind: 'none' };

/**
 * Searches the canonical 79 Addis Ababa neighborhoods using exact, Amharic,
 * legacy-synonym, prefix, and substring matching.
 */
export function resolveNeighborhoodSearch(query: string): NeighborhoodSearchResult {
  const trimmed = String(query || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return { kind: 'none' };

  const clean = cleanLocToken(trimmed);

  // 1. Direct Amharic map lookup
  const amhExact = LOCATION_AMHARIC_MAP[trimmed];
  if (amhExact && ALL_ADDIS_NEIGHBORHOODS.includes(amhExact)) {
    return { kind: 'exact', match: amhExact };
  }

  // 2. Exact match in 79 canonical names
  const exactHit = ALL_ADDIS_NEIGHBORHOODS.find((n) => cleanLocToken(n) === clean);
  if (exactHit) return { kind: 'exact', match: exactHit };

  // 3. Exact legacy/short synonym lookup (e.g. "Piassa" -> "Piazza", "4 Kilo" -> "Arat Kilo", "22" -> "22 (Haya Hulet)")
  const synHit = CANONICAL_SYNONYM_MAP[clean];
  if (synHit && ALL_ADDIS_NEIGHBORHOODS.includes(synHit)) {
    return { kind: 'exact', match: synHit };
  }

  // 4. Prefix & substring match across all 79 neighborhoods
  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];
  for (const area of ALL_ADDIS_NEIGHBORHOODS) {
    const areaLower = cleanLocToken(area);
    if (areaLower.startsWith(clean)) {
      prefixMatches.push(area);
    } else if (areaLower.includes(clean) || (clean.length >= 4 && clean.includes(areaLower))) {
      substringMatches.push(area);
    }
  }

  const combined = [...prefixMatches, ...substringMatches];
  if (combined.length === 1) {
    return { kind: 'unique', match: combined[0] };
  }
  if (combined.length > 1) {
    return { kind: 'ambiguous', matches: combined.slice(0, 10) };
  }

  return { kind: 'none' };
}

function toDisplayLocationLabel(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  const searchRes = resolveNeighborhoodSearch(trimmed);
  if (searchRes.kind === 'exact' || searchRes.kind === 'unique') {
    return searchRes.match;
  }

  const amhMapped = LOCATION_AMHARIC_MAP[trimmed];
  if (amhMapped) return amhMapped;

  if (/[^\x00-\x7F]/.test(trimmed)) return trimmed;
  return trimmed
    .split(' ')
    .map((w) => (w.length <= 3 && w === w.toUpperCase() && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

function validateLocationToken(part: string): string | null {
  if (/https?:\/\/|www\.|t\.me\//i.test(part) || part.includes('@')) {
    return 'Links and usernames are not allowed as area names. / ማስፈንጠሪያዎች ወይም @username አይፈቀዱም።';
  }

  const digitsOnly = part.replace(/[\s+()-]/g, '');
  if (/^\d{5,}$/.test(digitsOnly) || /^(?:09|07|\+?251)\d{6,}$/.test(digitsOnly)) {
    return 'Please enter an area name, not a phone number. / እባክዎ ስልክ ቁጥር ሳይሆን የአካባቢ ስም ያስገቡ።';
  }

  if (part.length < 2 || part.length > 40) {
    return 'Each area name must be between 2 and 40 characters. / እያንዳንዱ የአካባቢ ስም ከ2 እስከ 40 ፊደላት መሆን አለበት።';
  }

  if (!/[a-zA-Z\u1200-\u137F]/.test(part)) {
    return 'Please enter a real neighborhood name in English or Amharic. / እባክዎ ትክክለኛ የአካባቢ ስም በእንግሊዝኛ ወይም በአማርኛ ያስገቡ።';
  }

  return null;
}

export interface ParsedCustomLocationsResult {
  added: string[];
  merged: string[];
  error?: string;
}

export interface ResolvedTypedLocationResult {
  status: 'added' | 'disambiguate' | 'error';
  added: string[];
  merged: string[];
  query?: string;
  matches?: string[];
  error?: string;
}

/**
 * Resolves user-typed area input against the 79-neighborhood catalog:
 * - Single-query ambiguous match (e.g. "Bole" or "Kilo") -> returns `disambiguate` with matching chips.
 * - Exact/unique match or custom valid neighborhood -> returns `added` with merged list.
 */
export function resolveTypedLocationInput(
  rawText: string,
  existing: string[] = [],
  options: { maxPerInput?: number; maxTotal?: number; forceCustom?: boolean } = {}
): ResolvedTypedLocationResult {
  const maxPerInput = options.maxPerInput ?? 3;
  const maxTotal = options.maxTotal ?? 15;
  const trimmedAll = String(rawText || '').trim();

  if (!trimmedAll) {
    return {
      status: 'error',
      added: [],
      merged: [...existing],
      error: 'Please enter a valid neighborhood or area name (e.g. Ayat, Koye Feche, Piazza). / እባክዎ ትክክለኛ የአካባቢ ስም ያስገቡ።',
    };
  }

  if (trimmedAll.startsWith('/')) {
    return {
      status: 'error',
      added: [],
      merged: [...existing],
      error: 'Please type an area name, not a command. / እባክዎ ትክክለኛ የአካባቢ ስም ይጻፉ።',
    };
  }

  if (/https?:\/\/|www\.|t\.me\//i.test(trimmedAll) || trimmedAll.includes('@')) {
    return {
      status: 'error',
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
      status: 'error',
      added: [],
      merged: [...existing],
      error: 'Please type at least one neighborhood name (e.g. Gerji, Goro). / እባክዎ ቢያንስ 1 የአካባቢ ስም ያስገቡ።',
    };
  }

  // Single-token disambiguation check against 79 neighborhoods (unless forced custom)
  if (parts.length === 1 && !options.forceCustom) {
    const partErr = validateLocationToken(parts[0]);
    if (partErr) {
      return { status: 'error', added: [], merged: [...existing], error: partErr };
    }
    const cleanSingle = cleanLocToken(parts[0]);
    const prefixSubAreas =
      cleanSingle.length >= 3
        ? ALL_ADDIS_NEIGHBORHOODS.filter(
            (a) => cleanLocToken(a) === cleanSingle || cleanLocToken(a).startsWith(`${cleanSingle} `)
          )
        : [];
    if (prefixSubAreas.length > 1) {
      return {
        status: 'disambiguate',
        added: [],
        merged: [...existing],
        query: parts[0],
        matches: prefixSubAreas.slice(0, 10),
      };
    }
    const search = resolveNeighborhoodSearch(parts[0]);
    if (search.kind === 'ambiguous') {
      return {
        status: 'disambiguate',
        added: [],
        merged: [...existing],
        query: parts[0],
        matches: search.matches,
      };
    }
  }

  const parsed = parseCustomLocationsInput(rawText, existing, { maxPerInput, maxTotal });
  if (parsed.error) {
    return { status: 'error', added: [], merged: [...existing], error: parsed.error };
  }
  return {
    status: 'added',
    added: parsed.added,
    merged: parsed.merged,
  };
}

/**
 * Validates and parses comma/newline/ampersand-separated locations typed by a user.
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
    const partErr = validateLocationToken(part);
    if (partErr) {
      return {
        added: [],
        merged: [...existing],
        error: partErr,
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
