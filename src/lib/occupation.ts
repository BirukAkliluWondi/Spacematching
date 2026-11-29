export interface OccupationPreset {
  readonly label: string;
  readonly value: string;
}

export const OCCUPATION_PRESETS: readonly OccupationPreset[] = [
  { label: 'Student / ተማሪ', value: 'Student' },
  { label: 'Employed / ተቀጣሪ', value: 'Employed' },
  { label: 'Self-Employed / የግል ስራ', value: 'Self-Employed' },
] as const;

export const TYPE_CUSTOM_JOB_BUTTON_LABEL = '✏️ Add Custom Job / ሌላ ሙያ ጨምር';

export type ValidatedJobResult =
  | { valid: true; value: string }
  | { valid: false; error: string };

/**
 * Validates and sanitizes a user-typed occupation/job title without altering
 * English casing or Amharic script. Strips pipe (`|`) separators so
 * downstream `Job: ... | Prefers: ...` trait serialization never breaks, and
 * rejects URLs, `@usernames`, `/commands`, phone numbers, and non-letter noise.
 */
export function validateCustomJobInput(rawText: string): ValidatedJobResult {
  const sanitized = String(rawText || '')
    .replace(/\|+/g, ' / ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sanitized) {
    return {
      valid: false,
      error:
        'Please enter your job or occupation (e.g. Software Engineer, Nurse, Accountant) / እባክዎ ሙያዎን ወይም የስራ ሁኔታዎን ይጻፉ (ምሳሌ: አካውንታንት):',
    };
  }

  if (sanitized.startsWith('/')) {
    return {
      valid: false,
      error:
        'Please type your occupation name, not a command / እባክዎ የስራ መጠሪያዎን ይጻፉ (ትእዛዝ አይጻፉ):',
    };
  }

  if (/https?:\/\/|www\.|t\.me\//i.test(sanitized) || sanitized.includes('@')) {
    return {
      valid: false,
      error:
        'Links and @usernames are not allowed here. Please type your job title / ማስፈንጠሪያዎች ወይም @username አይፈቀዱም፤ እባክዎ ሙያዎን ይጻፉ:',
    };
  }

  const digitsOnly = sanitized.replace(/[\s+()-]/g, '');
  if (/^\d{5,}$/.test(digitsOnly) || /^(?:09|07|\+?251)\d{6,}$/.test(digitsOnly)) {
    return {
      valid: false,
      error:
        'Please enter your job title, not a phone number / እባክዎ ስልክ ቁጥር ሳይሆን ሙያዎን ይጻፉ:',
    };
  }

  if (sanitized.length < 2 || sanitized.length > 60) {
    return {
      valid: false,
      error:
        'Occupation must be between 2 and 60 characters (e.g. Accountant, Engineer) / የስራ መጠሪያዎ ከ2 እስከ 60 ፊደላት መሆን አለበት:',
    };
  }

  if (!/[a-zA-Z\u1200-\u137F]/.test(sanitized)) {
    return {
      valid: false,
      error:
        'Please enter a real job title in English or Amharic / እባክዎ ትክክለኛ የስራ መጠሪያ በእንግሊዝኛ ወይም በአማርኛ ይጻፉ:',
    };
  }

  return { valid: true, value: sanitized };
}

/**
 * Parses previously saved `draft.jobs` (array) or `draft.job` (comma-separated string)
 * into a deduplicated list of occupations.
 */
export function parseJobSelections(rawJobs: unknown, fallbackJob?: unknown): string[] {
  const candidates: string[] = [];
  if (Array.isArray(rawJobs)) {
    for (const item of rawJobs) {
      if (typeof item === 'string' && item.trim()) candidates.push(item.trim());
    }
  } else if (typeof rawJobs === 'string' && rawJobs.trim()) {
    for (const part of rawJobs.split(/[,;\n]+/)) {
      if (part.trim()) candidates.push(part.trim());
    }
  }
  if (candidates.length === 0 && typeof fallbackJob === 'string' && fallbackJob.trim()) {
    for (const part of fallbackJob.split(/[,;\n]+/)) {
      if (part.trim()) candidates.push(part.trim());
    }
  }

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of candidates) {
    const clean = item.replace(/\|+/g, ' / ').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
  }
  return unique.slice(0, 5);
}

/**
 * Toggles a preset or custom occupation in/out of the selected list (max 5).
 */
export function toggleJobSelection(existing: string[], value: string, maxItems = 5): string[] {
  const clean = String(value || '').trim();
  if (!clean) return [...existing];
  const targetKey = clean.toLowerCase();
  const idx = existing.findIndex((item) => item.trim().toLowerCase() === targetKey);
  if (idx >= 0) {
    return existing.filter((_, i) => i !== idx);
  }
  if (existing.length >= maxItems) {
    return [...existing.slice(0, maxItems - 1), clean];
  }
  return [...existing, clean];
}

/**
 * Parses comma- or newline-separated user text into validated occupation items and merges into `existing`.
 */
export function addCustomJobsToList(
  rawText: string,
  existing: string[] = [],
  maxItems = 5
): { valid: true; added: string[]; merged: string[] } | { valid: false; error: string } {
  const parts = String(rawText || '')
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return validateCustomJobInput(rawText) as { valid: false; error: string };
  }

  const validatedParts: string[] = [];
  for (const part of parts) {
    const check = validateCustomJobInput(part);
    if (!check.valid) return check;
    validatedParts.push(check.value);
  }

  const seen = new Set(existing.map((e) => e.trim().toLowerCase()));
  const merged = [...existing];
  const added: string[] = [];
  for (const val of validatedParts) {
    if (merged.length >= maxItems) break;
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(val);
      added.push(val);
    }
  }
  return { valid: true, added, merged };
}

/**
 * Formats selected occupations for downstream display & DB storage (`profiles.job`, `Job: ...` traits).
 */
export function formatJobSelections(jobs: string[]): string {
  return jobs
    .map((j) => j.replace(/\|+/g, ' / ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(', ');
}
