/**
 * Shared in-memory Telegram image extraction & download helpers (Zero-Storage Policy).
 * Used for in-RAM payment receipt OCR/vision processing without writing files to disk.
 */

export interface MediaFileInfo {
  fileId: string;
  fileSize?: number;
  isDocument: boolean;
  mimeType?: string;
}

export interface MediaExtractionError {
  error: 'FILE_TOO_LARGE' | 'INVALID_FORMAT';
  messageEn: string;
  messageAm: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB limit

export function extractMediaFileFromMessage(
  message: any
): MediaFileInfo | MediaExtractionError | null {
  if (!message) return null;

  if (Array.isArray(message.photo) && message.photo.length > 0) {
    const largestPhoto = message.photo.reduce((prev: any, current: any) =>
      (current.file_size || 0) > (prev.file_size || 0) ? current : prev
    );

    if (largestPhoto.file_size && largestPhoto.file_size > MAX_FILE_SIZE) {
      return {
        error: 'FILE_TOO_LARGE',
        messageEn:
          '<b>File Too Large</b>\n\n<blockquote>The uploaded file exceeds the 10MB limit. Please upload a compressed photo or smaller image.</blockquote>',
        messageAm:
          '<b>ፋይሉ በጣም ትልቅ ነው</b>\n\n<blockquote>የተላከው ፋይል ከተፈቀደው 10 ሜጋባይት መጠን በላይ ነው። እባክዎ መጠኑ ያነሰ ፎቶ ይላኩ።</blockquote>',
      };
    }

    return {
      fileId: largestPhoto.file_id,
      fileSize: largestPhoto.file_size,
      isDocument: false,
      mimeType: 'image/jpeg',
    };
  }

  if (message.document) {
    const doc = message.document;
    const mime = (doc.mime_type || '').toLowerCase();
    const fileName = (doc.file_name || '').toLowerCase();

    const isImageMime =
      mime === 'image/jpeg' ||
      mime === 'image/jpg' ||
      mime === 'image/png' ||
      mime === 'image/webp';

    const isImageExt =
      fileName.endsWith('.jpg') ||
      fileName.endsWith('.jpeg') ||
      fileName.endsWith('.png') ||
      fileName.endsWith('.webp');

    if (!isImageMime && !isImageExt) {
      return {
        error: 'INVALID_FORMAT',
        messageEn:
          '<b>Invalid Document Format</b>\n\n<blockquote>Please upload a clear screenshot or image file (JPEG, PNG, or WebP).</blockquote>',
        messageAm:
          '<b>የተሳሳተ የሰነድ አይነት</b>\n\n<blockquote>እባክዎ ግልጽ ፎቶ ወይም ስክሪንሾት (JPEG, PNG, ወይም WebP) ይላኩ።</blockquote>',
      };
    }

    if (doc.file_size && doc.file_size > MAX_FILE_SIZE) {
      return {
        error: 'FILE_TOO_LARGE',
        messageEn:
          '<b>File Too Large</b>\n\n<blockquote>The uploaded file exceeds the 10MB limit. Please upload a compressed photo or smaller image.</blockquote>',
        messageAm:
          '<b>ፋይሉ በጣም ትልቅ ነው</b>\n\n<blockquote>የተላከው ፋይል ከተፈቀደው 10 ሜጋባይት መጠን በላይ ነው። እባክዎ መጠኑ ያነሰ ፎቶ ይላኩ።</blockquote>',
      };
    }

    return {
      fileId: doc.file_id,
      fileSize: doc.file_size,
      isDocument: true,
      mimeType: mime,
    };
  }

  return null;
}

/**
 * Downloads a Telegram media file directly into volatile process RAM.
 */
export async function downloadTelegramFile(fileId: string): Promise<Buffer> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || 'mock_bot_token';

  const metaRes = await fetch(
    `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
    { signal: AbortSignal.timeout(15000) }
  );
  const metaJson = await metaRes.json().catch(() => null);

  if (!metaJson?.ok || !metaJson?.result?.file_path) {
    throw new Error(`Could not resolve file_id "${fileId}" from Telegram API.`);
  }

  const filePath = metaJson.result.file_path;
  const cdnRes = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`, {
    signal: AbortSignal.timeout(20000),
  });

  if (!cdnRes.ok) {
    throw new Error(`Failed to download media file from Telegram CDN (HTTP ${cdnRes.status}).`);
  }

  const arrayBuffer = await cdnRes.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength > MAX_FILE_SIZE) {
    throw new Error('FILE_TOO_LARGE');
  }

  return buffer;
}
