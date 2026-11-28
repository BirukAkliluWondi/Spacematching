/**
 * In-memory Groq Vision fallback for Ethiopian payment receipt screenshots.
 * Uses qwen/qwen3.8-27b strictly as an extraction helper when QR + Tesseract OCR fail or misread.
 * Zero files are written to disk, and AI output NEVER approves a payment without bank verification.
 */
import sharp from 'sharp';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL?.trim() || 'qwen/qwen3.8-27b';

export type VisionBankHint = 'telebirr' | 'cbe' | 'boa' | 'dashen';

export interface VisionReceiptExtraction {
  isReceipt: boolean;
  rawReference?: string;
  bankHint?: VisionBankHint;
}

function normalizeVisionBank(raw: unknown): VisionBankHint | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (s.includes('telebirr') || s.includes('ethio')) return 'telebirr';
  if (s.includes('cbe') || s.includes('commercial')) return 'cbe';
  if (s.includes('abyssinia') || s === 'boa') return 'boa';
  if (s.includes('dashen') || s.includes('amole')) return 'dashen';
  return undefined;
}

export async function extractReceiptViaGroqVision(
  imageBuffer: Buffer
): Promise<VisionReceiptExtraction> {
  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey || !imageBuffer || imageBuffer.length < 256) {
    return { isReceipt: false };
  }

  let base64Url = '';
  try {
    const jpegBuf = await sharp(imageBuffer)
      .rotate()
      .resize({ width: 1000, withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    if (jpegBuf.length === 0) return { isReceipt: false };
    base64Url = `data:image/jpeg;base64,${jpegBuf.toString('base64')}`;
  } catch {
    return { isReceipt: false };
  }

  const instruction = [
    'Inspect this image strictly for an Ethiopian bank or mobile money payment receipt screenshot (Telebirr, CBE, Bank of Abyssinia / BoA, or Dashen Bank).',
    'If the image is a Fayda National ID card, selfie, or NOT a payment receipt, return {"is_ethiopian_payment_receipt":false,"bank":null,"transaction_reference":null}.',
    'If it IS a payment receipt, read every character of the Transaction Reference / Reference No / FT... / TX... / DTS... / Telebirr ID (e.g. DKM7J1EXAP, FT260920042) or receipt URL carefully — do not confuse 0 vs O or 1 vs I.',
    'Do NOT return a phone number (09... / +251...) as the transaction_reference.',
    'Reply ONLY with raw JSON: {"is_ethiopian_payment_receipt":boolean,"bank":"telebirr"|"cbe"|"boa"|"dashen"|null,"transaction_reference":string|null}',
  ].join(' ');

  try {
    const res = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: instruction },
              { type: 'image_url', image_url: { url: base64Url } },
            ],
          },
        ],
        temperature: 0,
        max_tokens: 650,
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      return { isReceipt: false };
    }

    const data: any = await res.json();
    const rawContent = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!rawContent) return { isReceipt: false };

    const stripped = rawContent
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```(?:json)?/gi, '')
      .replace(/```/g, '')
      .trim();
    const jsonMatch = stripped.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { isReceipt: false };

    const parsed = JSON.parse(jsonMatch[0]);
    if (parsed?.is_ethiopian_payment_receipt !== true) {
      return { isReceipt: false };
    }

    const rawRef =
      typeof parsed?.transaction_reference === 'string'
        ? parsed.transaction_reference.trim()
        : '';
    if (!rawRef || rawRef.length < 6) {
      return { isReceipt: true, bankHint: normalizeVisionBank(parsed?.bank) };
    }
    if (/^(?:\+?251|0)?[79]\d{8}$/.test(rawRef.replace(/[\s-]/g, ''))) {
      return { isReceipt: true, bankHint: normalizeVisionBank(parsed?.bank) };
    }

    return {
      isReceipt: true,
      rawReference: rawRef,
      bankHint: normalizeVisionBank(parsed?.bank),
    };
  } catch (err) {
    console.warn('[receipt-vision] Groq Vision extraction skipped/failed:', err);
    return { isReceipt: false };
  }
}
