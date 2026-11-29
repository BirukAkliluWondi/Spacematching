export interface OccupationPreset {
  readonly label: string;
  readonly value: string;
}

export const OCCUPATION_PRESETS: readonly OccupationPreset[] = [
  { label: 'Student / ተማሪ', value: 'Student' },
  { label: 'Employed / ተቀጣሪ', value: 'Employed' },
  { label: 'Self-Employed / የግል ስራ', value: 'Self-Employed' },
] as const;

export const TYPE_CUSTOM_JOB_BUTTON_LABEL = '✏️ Type My Job / ሙያዬን ልጻፍ';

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
