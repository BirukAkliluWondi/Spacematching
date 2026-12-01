import { validateVerhoeffChecksum, validateLuhnChecksum, validateFaydaStructure, generateVerhoeffCheckDigit } from '../src/lib/fayda-verification';
import { formatRoommatePost, formatSpacePost, parseBudgetRangeInput } from '../src/lib/telegram';
import {
  ALL_ADDIS_NEIGHBORHOODS,
  TOP_10_ADDIS_PRESETS,
  buildLocationGridRows,
  clampAreaPage,
  getAreaPageItems,
  getTotalAreaPages,
  parseCustomLocationsInput,
  parseLocationPageCallback,
  resolveTypedLocationInput,
  resolveNeighborhoodSearch,
  locationsOverlap,
  normalizeLocationForHashtag,
} from '../src/lib/locations';
import {
  OCCUPATION_PRESETS,
  TYPE_CUSTOM_JOB_BUTTON_LABEL,
  validateCustomJobInput,
  toggleJobSelection,
  addCustomJobsToList,
  parseJobSelections,
  formatJobSelections,
} from '../src/lib/occupation';
import { summarizeOrdersFinancials, extractNormalizedLongNumbers } from '../src/lib/admin-ai';
import { isPermanentListingCode, makeTempSubmissionKey } from '../src/lib/bot-session-store';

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
  if (`✅ ${preset.label}`.length > 32) {
    throw new Error(`Toggled occupation preset label exceeds 32 chars: ✅ ${preset.label}`);
  }
}
if (TYPE_CUSTOM_JOB_BUTTON_LABEL.length > 32) {
  throw new Error(`Custom job button label exceeds 32 chars: ${TYPE_CUSTOM_JOB_BUTTON_LABEL}`);
}
const toggledBoth = toggleJobSelection(toggleJobSelection([], 'Student'), 'Employed');
if (formatJobSelections(toggledBoth) !== 'Student, Employed') {
  throw new Error(`Expected Student, Employed, got ${JSON.stringify(toggledBoth)}`);
}
const toggledUntoggle = toggleJobSelection(toggledBoth, 'student');
if (toggledUntoggle.length !== 1 || toggledUntoggle[0] !== 'Employed') {
  throw new Error(`Expected case-insensitive untoggle leaving Employed, got ${JSON.stringify(toggledUntoggle)}`);
}
const mergedJobs = addCustomJobsToList('Software Engineer, Accountant', ['Student']);
if (!mergedJobs.valid || formatJobSelections(mergedJobs.merged) !== 'Student, Software Engineer, Accountant') {
  throw new Error(`Expected Student + custom jobs merge, got ${JSON.stringify(mergedJobs)}`);
}
const reparsed = parseJobSelections(undefined, 'Student, Employed, Software Engineer');
if (reparsed.length !== 3 || reparsed[0] !== 'Student' || reparsed[1] !== 'Employed') {
  throw new Error(`Expected parseJobSelections round-trip, got ${JSON.stringify(reparsed)}`);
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

console.log('\n--- Testing Admin AI Financial Summary Aggregation ---');
const nowIso = new Date().toISOString();
const fortyDaysAgoIso = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
const hundredDaysAgoIso = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString();
const finSummary = summarizeOrdersFinancials([
  { buyer_telegram_id: 1111111, amount: 100, payment_status: 'completed', order_type: 'membership_pass', transaction_reference: 'DKT8STKR7C', verified_at: nowIso, created_at: nowIso },
  { buyer_telegram_id: 1111111, amount: 100, payment_status: 'completed', order_type: 'membership_pass', transaction_reference: 'FT260123ABC', verified_at: fortyDaysAgoIso, created_at: fortyDaysAgoIso },
  { buyer_telegram_id: 2222222, amount: 100, payment_status: 'completed', order_type: 'membership_pass', transaction_reference: 'TX998877', verified_at: hundredDaysAgoIso, created_at: hundredDaysAgoIso },
  { buyer_telegram_id: 3333333, amount: 100, payment_status: 'pending', order_type: 'membership_pass', transaction_reference: 'DTS112233', created_at: nowIso },
]);
if (
  finSummary.total_revenue_etb !== 300 ||
  finSummary.revenue_today_eat_etb !== 100 ||
  finSummary.revenue_last_30_days_etb !== 100 ||
  finSummary.unique_paid_users_count !== 2 ||
  finSummary.active_3month_passes_count !== 1 ||
  finSummary.completed_orders_count !== 3 ||
  finSummary.pending_orders_count !== 1 ||
  finSummary.pending_amount_etb !== 100 ||
  finSummary.by_payment_method['Telebirr']?.orders !== 1 ||
  finSummary.by_payment_method['CBE']?.orders !== 1 ||
  finSummary.by_payment_method['Bank of Abyssinia']?.orders !== 1
) {
  throw new Error(`Financial aggregation mismatch: ${JSON.stringify(finSummary)}`);
}
const extractedNums = extractNormalizedLongNumbers('Paid on 2026-11-29 05:03:15 UTC by ID 6793765570 (0914711307)');
if (extractedNums.includes('2026112905') || extractedNums.length !== 2 || !extractedNums.includes('6793765570') || !extractedNums.includes('0914711307')) {
  throw new Error(`extractNormalizedLongNumbers timestamp strip mismatch: ${JSON.stringify(extractedNums)}`);
}
console.log('Admin AI financial summary aggregation checks passed! ✅');

console.log('\n--- Testing Display Code Rules & Temp Draft Keys ---');
if (!isPermanentListingCode('SPMARBR1') || !isPermanentListingCode('#SPMARWR2')) {
  throw new Error('Expected SPMARBR1 and #SPMARWR2 to be recognized as permanent listing codes');
}
for (const tmp of ['TMPR_123_AB', 'TMPW_999_XY', 'MEM_6530485694', 'RM101', 'PENDING', '']) {
  if (isPermanentListingCode(tmp)) {
    throw new Error(`Did not expect "${tmp}" to be treated as permanent listing code`);
  }
}
const tmpKeySeeker = makeTempSubmissionKey(6793765570, 'seeker');
const tmpKeySpace = makeTempSubmissionKey(6793765570, 'space_available');
if (
  !tmpKeySeeker.startsWith('TMPR_') ||
  !tmpKeySpace.startsWith('TMPW_') ||
  Buffer.byteLength(`admin_approve_profile:${tmpKeySeeker}`, 'utf8') > 64 ||
  Buffer.byteLength(`admin_approve_profile:${tmpKeySpace}`, 'utf8') > 64
) {
  throw new Error(`Temp submission key invalid or >64B callback: ${tmpKeySeeker} / ${tmpKeySpace}`);
}
console.log('Display code rules & temp submission key checks passed! ✅');

console.log('\n--- Testing 79-Area Pagination & Inline Keyboard Grid ---');
const totalAreaPages = getTotalAreaPages();
if (totalAreaPages !== 7) {
  throw new Error(`Expected 7 total area pages, got ${totalAreaPages}`);
}
if (
  clampAreaPage(-5) !== 0 ||
  clampAreaPage('not-a-num') !== 0 ||
  clampAreaPage(3) !== 3 ||
  clampAreaPage(99) !== 6 ||
  parseLocationPageCallback('match_sub_page:4') !== 4 ||
  parseLocationPageCallback('seeker_sub_page:99') !== 6
) {
  throw new Error('clampAreaPage / parseLocationPageCallback bounds check failed');
}

const page0Info = getAreaPageItems(0);
if (!page0Info.isTopPresetsPage || page0Info.items.length !== 10 || page0Info.items[0] !== 'Bole') {
  throw new Error(`Page 0 expected Top-10 presets, got: ${JSON.stringify(page0Info)}`);
}

const allPagedAreas: string[] = [...page0Info.items];
const extraAzCollected: string[] = [];
for (let p = 1; p < totalAreaPages; p++) {
  const info = getAreaPageItems(p);
  if (info.isTopPresetsPage || info.items.length === 0 || info.items.length > 12) {
    throw new Error(`Invalid extra page ${p}: ${JSON.stringify(info)}`);
  }
  allPagedAreas.push(...info.items);
  extraAzCollected.push(...info.items);
}
if (allPagedAreas.length !== 79 || new Set(allPagedAreas).size !== 79) {
  throw new Error(`Paged areas must cover all 79 unique neighborhoods, got ${allPagedAreas.length} (${new Set(allPagedAreas).size} unique)`);
}
for (let i = 1; i < extraAzCollected.length; i++) {
  if (extraAzCollected[i - 1].localeCompare(extraAzCollected[i], 'en') > 0) {
    throw new Error(`Expected A-Z sort on pages 2-7, found "${extraAzCollected[i - 1]}" before "${extraAzCollected[i]}"`);
  }
}

const gridPage0 = buildLocationGridRows({
  selectedList: ['Gerji'],
  page: 0,
  togglePrefix: 'match_toggle_sub',
  pagePrefix: 'match_sub_page',
  otherCallback: 'match_sub_other',
  selectAllCallback: 'match_select_all_subs',
  clearCustomCallback: 'match_sub_clear_custom',
});
const flatPage0 = gridPage0.flat();
if (
  !flatPage0.some((b) => b.text === 'Next (All 79) ➡️' && b.callback_data === 'match_sub_page:1') ||
  !flatPage0.some((b) => b.callback_data === 'match_sub_other') ||
  flatPage0.some((b) => b.callback_data === 'match_sub_clear_custom')
) {
  throw new Error(`Page 0 grid missing Next or Search buttons: ${JSON.stringify(flatPage0)}`);
}

const gridPage3 = buildLocationGridRows({
  selectedList: ['Koye Feche'],
  page: 2,
  togglePrefix: 'match_toggle_sub',
  pagePrefix: 'match_sub_page',
  otherCallback: 'match_sub_other',
  clearCustomCallback: 'match_sub_clear_custom',
});
const flatPage3 = gridPage3.flat();
if (
  !flatPage3.some((b) => b.text === '⬅️ Prev' && b.callback_data === 'match_sub_page:1') ||
  !flatPage3.some((b) => b.text === 'Next ➡️' && b.callback_data === 'match_sub_page:3') ||
  flatPage3.some((b) => b.callback_data === 'match_sub_clear_custom')
) {
  throw new Error(`Page 3 grid pagination / catalog-area check failed: ${JSON.stringify(flatPage3)}`);
}

const gridLast = buildLocationGridRows({
  selectedList: ['Koye Feche', 'My Custom Area'],
  page: totalAreaPages - 1,
  togglePrefix: 'admin_post_sub_toggle',
  pagePrefix: 'admin_post_sub_page',
  otherCallback: 'admin_post_sub_other',
  clearCustomCallback: 'admin_post_sub_clear_custom',
});
const flatLast = gridLast.flat();
if (
  !flatLast.some((b) => b.text === '⬅️ Prev' && b.callback_data === 'admin_post_sub_page:5') ||
  !flatLast.some((b) => b.text === 'Top 10 ↩️' && b.callback_data === 'admin_post_sub_page:0') ||
  !flatLast.some((b) => b.text === 'Clear Custom (1)' && b.callback_data === 'admin_post_sub_clear_custom')
) {
  throw new Error(`Last page grid check failed: ${JSON.stringify(flatLast)}`);
}

for (let p = 0; p < totalAreaPages; p++) {
  const buttons = buildLocationGridRows({
    selectedList: [],
    page: p,
    togglePrefix: 'admin_post_sub_toggle',
    pagePrefix: 'admin_post_sub_page',
    otherCallback: 'admin_post_sub_other',
    selectAllCallback: 'admin_post_sub_all',
    clearCustomCallback: 'admin_post_sub_clear_custom',
  }).flat();
  for (const btn of buttons) {
    if (Buffer.byteLength(btn.callback_data, 'utf8') > 64) {
      throw new Error(`Callback payload > 64 bytes on page ${p}: ${btn.callback_data}`);
    }
  }
}
console.log('79-area pagination & inline keyboard grid checks passed! ✅');

console.log('\n--- Testing Full About Me Preservation in Channel Posts ---');
const longBioText =
  'I am busy Monday through Friday and for half a day on Saturday. In my free time, I need personal space, and I prefer to keep my daily necessities clean every day. I am a quiet person and do not talk for long periods. I am Protestant, but I drink a small amount of alcohol once a week. I work around Bole. I am 28 years old and weigh 85 kg. I speak Amharic, Oromo at A1 level, and English and Chinese at C3 level.';
const longRoommatePost = formatRoommatePost({
  display_code: 'SPMARBR2',
  locations: ['Gerji', 'Goro'],
  budget_min: 10000,
  budget_max: 15000,
  gender: 'Male',
  preferred_gender: 'Female',
  job: 'Employed',
  roommate_traits: `Prefers: Female Only | Rules: Clean, quiet & respectful | ${longBioText}`,
});
if (!longRoommatePost.includes(longBioText) || longRoommatePost.includes('I work aro…')) {
  throw new Error(`Expected full 459-char About Me in roommate channel post, got: ${longRoommatePost}`);
}
const expectedRoommateHeader =
  '<b>#SPMARBR2</b> · <b>SpaceMatch Addis</b>\n\n<b>ROOMMATE BEFORE ROOM</b>\n<b>LOOKING FOR A ROOM · Gerji, Goro</b>\nBudget: 10,000–15,000 ETB / month · Move in: Within 1 month / በ1 ወር ውስጥ\n\n<b>WHAT I\'M LOOKING FOR / የምፈልገው</b>';
if (!longRoommatePost.startsWith(expectedRoommateHeader) || longRoommatePost.includes('ስፔስማች አዲስ')) {
  throw new Error(`Expected updated header spacing without Amharic brand text, got:\n${longRoommatePost.slice(0, 300)}`);
}
const veryLongBio = 'Detailed habit sentence for roommate matching. '.repeat(25).trim();
const veryLongRoommatePost = formatRoommatePost({
  display_code: 'SPMARBR99',
  locations: ['Bole'],
  budget_min: 8000,
  budget_max: 12000,
  gender: 'Female',
  preferred_gender: 'Any',
  roommate_traits: veryLongBio,
});
if (!veryLongRoommatePost.includes(veryLongBio) || veryLongRoommatePost.length > 4096) {
  throw new Error('Expected >1000-char About Me preserved without exceeding Telegram 4096 limit');
}
const longTextSpacePost = formatSpacePost({
  display_code: 'SPMARWR1',
  locations: ['Bole'],
  space_rent: 12000,
  gender: 'Male',
  preferred_gender: 'Any',
  lifestyle_bio: veryLongBio.slice(0, 700),
});
if (!longTextSpacePost.includes(veryLongBio.slice(0, 700)) || !longTextSpacePost.startsWith('<b>#SPMARWR1</b> · <b>SpaceMatch Addis</b>\n\n<b>ROOMMATE BEFORE ROOM</b>')) {
  throw new Error('Expected text-only Space Available post to preserve full About Me and new header spacing');
}
const longPhotoSpacePost = formatSpacePost({
  display_code: 'SPMARWR2',
  locations: ['Bole'],
  space_rent: 12000,
  gender: 'Male',
  preferred_gender: 'Any',
  lifestyle_bio: veryLongBio,
  space_photos: ['AgACAgQAAxkBAAIB'],
});
if (longPhotoSpacePost.length > 1000) {
  throw new Error(`Expected photo Space post caption <= 1000 chars, got ${longPhotoSpacePost.length}`);
}
console.log('Full About Me preservation checks passed! ✅');

console.log('\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! ✅');
