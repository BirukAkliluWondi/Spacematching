import { validateVerhoeffChecksum, validateLuhnChecksum, validateFaydaStructure, generateVerhoeffCheckDigit } from '../src/lib/fayda-verification';
import { parseBudgetRangeInput } from '../src/lib/telegram';
import {
  ALL_ADDIS_NEIGHBORHOODS,
  TOP_10_ADDIS_PRESETS,
  parseCustomLocationsInput,
  resolveTypedLocationInput,
  resolveNeighborhoodSearch,
  locationsOverlap,
  normalizeLocationForHashtag,
} from '../src/lib/locations';
import {
  OCCUPATION_PRESETS,
  TYPE_CUSTOM_JOB_BUTTON_LABEL,
  validateCustomJobInput,
} from '../src/lib/occupation';

console.log('--- Testing Verhoeff Checksum & Generation ---');
// Generate a valid Verhoeff 16-digit number
const base15 = '482910472819384';
const checkDigit = generateVerhoeffCheckDigit(base15);
const validVerhoeff16 = base15 + checkDigit.toString();
console.log(`Generated Verhoeff FAN: ${validVerhoeff16}`);
console.log(`Verhoeff check: ${validateVerhoeffChecksum(validVerhoeff16)} (expected true)`);
if (!validateVerhoeffChecksum(validVerhoeff16)) throw new Error('Verhoeff check failed on generated number!');

// Corrupted single-digit test
const corrupted = validVerhoeff16.slice(0, 15) + ((checkDigit + 1) % 10).toString();
console.log(`Corrupted Verhoeff check: ${validateVerhoeffChecksum(corrupted)} (expected false)`);
if (validateVerhoeffChecksum(corrupted)) throw new Error('Corrupted Verhoeff check should have failed!');

console.log('\n--- Testing Anti-Spoofing & Heuristics ---');
// 1. Repeating digits
const repeating = '1111111111111111';
const repRes = validateFaydaStructure(repeating);
console.log(`Repeating check: valid=${repRes.valid}, error=${repRes.error}`);
if (repRes.valid) throw new Error('Repeating digits should be rejected!');

// 2. Sequential digits
const sequential = '1234567890123456';
const seqRes = validateFaydaStructure(sequential);
console.log(`Sequential check: valid=${seqRes.valid}, error=${seqRes.error}`);
if (seqRes.valid) throw new Error('Sequential digits should be rejected!');

// 3. Leading zero
const leadingZero = '0123456789012345';
const lzRes = validateFaydaStructure(leadingZero);
console.log(`Leading zero check: valid=${lzRes.valid}, error=${lzRes.error}`);
if (lzRes.valid) throw new Error('Leading zero should be rejected!');

// 4. Invalid length
const badLen = '12345678';
const lenRes = validateFaydaStructure(badLen);
console.log(`Short length check: valid=${lenRes.valid}, error=${lenRes.error}`);
if (lenRes.valid) throw new Error('Short length should be rejected!');

console.log('\n--- Testing Budget Range Parsing ---');
const testCases = [
  { input: '8000 - 15000', expected: { min: 8000, max: 15000 } },
  { input: '8k - 15k', expected: { min: 8000, max: 15000 } },
  { input: '8000 to 15000', expected: { min: 8000, max: 15000 } },
  { input: '8000-15000', expected: { min: 8000, max: 15000 } },
  { input: '12000', expected: { min: 8400, max: 12000 } },
  { input: '12k', expected: { min: 8400, max: 12000 } },
  { input: '20000 - 8000', expected: { min: 8000, max: 20000 } },
  { input: 'invalid text', expected: null },
  { input: '-500', expected: null },
];

for (const tc of testCases) {
  const result = parseBudgetRangeInput(tc.input);
  console.log(`Input: "${tc.input}" => Result:`, result);
  if (tc.expected === null) {
    if (result !== null) throw new Error(`Expected null for "${tc.input}", got ${JSON.stringify(result)}`);
  } else {
    if (!result || result.min !== tc.expected.min || result.max !== tc.expected.max) {
      throw new Error(`Mismatch for "${tc.input}": expected ${JSON.stringify(tc.expected)}, got ${JSON.stringify(result)}`);
    }
  }
}

console.log('\n--- Testing 79 Addis Neighborhoods Catalog, Search & Alias Matching ---');
if (ALL_ADDIS_NEIGHBORHOODS.length !== 79) {
  throw new Error(`Expected 79 neighborhoods, got ${ALL_ADDIS_NEIGHBORHOODS.length}`);
}
const uniqueNeighborhoods = new Set(ALL_ADDIS_NEIGHBORHOODS.map((n) => n.toLowerCase()));
if (uniqueNeighborhoods.size !== 79) {
  throw new Error(`Expected 79 unique neighborhoods, got ${uniqueNeighborhoods.size}`);
}
if (TOP_10_ADDIS_PRESETS.length !== 10) {
  throw new Error(`Expected 10 Top presets, got ${TOP_10_ADDIS_PRESETS.length}`);
}
for (const area of ALL_ADDIS_NEIGHBORHOODS) {
  const cbBytes = Buffer.byteLength(`admin_post_sub_toggle:${area}`, 'utf8');
  if (cbBytes > 64) {
    throw new Error(`Callback payload exceeds 64 bytes for "${area}": ${cbBytes}`);
  }
}

const customOk = parseCustomLocationsInput('figa, old airport, አያት', ['Bole']);
if (customOk.error || customOk.added.length !== 3 || customOk.merged[1] !== 'Figa' || customOk.merged[3] !== 'Ayat') {
  throw new Error(`Custom location parse failed: ${JSON.stringify(customOk)}`);
}

const koyeRes = resolveTypedLocationInput('koye', []);
if (koyeRes.status !== 'added' || koyeRes.added[0] !== 'Koye Feche') {
  throw new Error(`Expected "koye" to resolve cleanly to Koye Feche, got: ${JSON.stringify(koyeRes)}`);
}

const boleRes = resolveTypedLocationInput('bole', []);
if (
  boleRes.status !== 'disambiguate' ||
  !boleRes.matches?.includes('Bole Medhanialem') ||
  !boleRes.matches?.includes('Bole Bulbula')
) {
  throw new Error(`Expected "bole" to disambiguate Bole hubs, got: ${JSON.stringify(boleRes)}`);
}

const legacyPiassa = resolveTypedLocationInput('Piassa', []);
if (legacyPiassa.status !== 'added' || legacyPiassa.added[0] !== 'Piazza') {
  throw new Error(`Expected legacy "Piassa" -> "Piazza", got: ${JSON.stringify(legacyPiassa)}`);
}

const legacy4Kilo = resolveTypedLocationInput('4 Kilo', []);
if (legacy4Kilo.status !== 'added' || legacy4Kilo.added[0] !== 'Arat Kilo') {
  throw new Error(`Expected legacy "4 Kilo" -> "Arat Kilo", got: ${JSON.stringify(legacy4Kilo)}`);
}

const legacy6Kilo = resolveTypedLocationInput('6 Kilo', []);
if (legacy6Kilo.status !== 'added' || legacy6Kilo.added[0] !== 'Sidist Kilo') {
  throw new Error(`Expected legacy "6 Kilo" -> "Sidist Kilo", got: ${JSON.stringify(legacy6Kilo)}`);
}

const customFallback = resolveTypedLocationInput('Wosen', []);
if (customFallback.status !== 'added' || customFallback.added[0] !== 'Wosen') {
  throw new Error(`Expected unknown neighborhood "Wosen" custom fallback, got: ${JSON.stringify(customFallback)}`);
}

const kiloSearch = resolveNeighborhoodSearch('Kilo');
if (kiloSearch.kind !== 'ambiguous' || kiloSearch.matches.length !== 3) {
  throw new Error(`Expected "Kilo" search to match 3 kilo hubs, got: ${JSON.stringify(kiloSearch)}`);
}

const phoneReject = resolveTypedLocationInput('0912345678', []);
if (phoneReject.status !== 'error') throw new Error('Expected phone number rejection in resolveTypedLocationInput!');

const urlReject = resolveTypedLocationInput('https://t.me/spam', []);
if (urlReject.status !== 'error') throw new Error('Expected URL rejection in resolveTypedLocationInput!');

if (!locationsOverlap(['22'], ['22 (Haya Hulet)'])) throw new Error('Expected 22 <-> 22 (Haya Hulet) overlap!');
if (!locationsOverlap(['አያት'], ['Lemi Kura'])) throw new Error('Expected Amharic Ayat <-> Lemi Kura overlap!');
if (!locationsOverlap(['Gerji'], ['Jackros'])) throw new Error('Expected Gerji <-> Jackros overlap!');
if (!locationsOverlap(['Bole'], ['Bole Bulbula'])) throw new Error('Expected broad Bole <-> Bole Bulbula overlap!');
if (locationsOverlap(['Bole Bulbula'], ['Bole Medhanialem'])) throw new Error('Expected Bole Bulbula != Bole Medhanialem!');
if (locationsOverlap(['Bethel'], ['Bole'])) throw new Error('Expected Bethel != Bole!');
if (normalizeLocationForHashtag('22 (Haya Hulet)') !== 'HayaHulet') throw new Error('Expected hashtag HayaHulet!');
if (normalizeLocationForHashtag('Bole Medhanialem') !== 'BoleMedhanialem') throw new Error('Expected hashtag BoleMedhanialem!');
if (normalizeLocationForHashtag('አያት') !== 'Ayat') throw new Error('Expected hashtag Ayat!');
console.log('79-neighborhood catalog, smart search & alias checks passed! ✅');

console.log('\n--- Testing Occupation Presets & Custom Job Input Validator ---');
if (OCCUPATION_PRESETS.length !== 3) {
  throw new Error(`Expected 3 occupation presets, got ${OCCUPATION_PRESETS.length}`);
}
for (const preset of OCCUPATION_PRESETS) {
  if (preset.label.length > 32) {
    throw new Error(`Occupation preset label exceeds 32 chars: ${preset.label}`);
  }
}
if (TYPE_CUSTOM_JOB_BUTTON_LABEL.length > 32) {
  throw new Error(`Custom job button label exceeds 32 chars: ${TYPE_CUSTOM_JOB_BUTTON_LABEL}`);
}
const jobEng = validateCustomJobInput('Software Engineer');
if (!jobEng.valid || jobEng.value !== 'Software Engineer') {
  throw new Error(`Expected Software Engineer valid, got ${JSON.stringify(jobEng)}`);
}
const jobAmh = validateCustomJobInput('አካውንታንት');
if (!jobAmh.valid || jobAmh.value !== 'አካውንታንት') {
  throw new Error(`Expected Amharic occupation valid, got ${JSON.stringify(jobAmh)}`);
}
const jobPipe = validateCustomJobInput('Frontend | Backend Developer');
if (!jobPipe.valid || jobPipe.value !== 'Frontend / Backend Developer') {
  throw new Error(`Expected pipe sanitization to "/", got ${JSON.stringify(jobPipe)}`);
}
for (const badJob of ['/start', 'https://t.me/spam', '@myhandle', '0912345678', '12345', 'a', 'X'.repeat(61)]) {
  const badRes = validateCustomJobInput(badJob);
  if (badRes.valid) {
    throw new Error(`Expected "${badJob}" to be rejected, got ${JSON.stringify(badRes)}`);
  }
}
console.log('Occupation preset & custom text validation checks passed! ✅');

console.log('\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! ✅');
