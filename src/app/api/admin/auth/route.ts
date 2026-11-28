import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  signAdminToken,
  verifyAdminPasscode,
  verifyAdminRequest,
  verifyAdminToken,
} from '@/lib/admin-auth';
import { validateTelegramInitData } from '@/lib/telegram-auth';
import { getAdminTelegramIds } from '@/lib/bot-session-store';
import { supabaseAdmin } from '@/lib/supabase-server';

const PASSCODE_LOCKOUT_SENTINEL_PREFIX = -8100000000;
const MAX_PASSCODE_FAILURES = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

function getPasscodeAttemptKey(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  const fwd = request.headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  const ip = realIp || fwd || 'unknown';
  const digest = crypto.createHash('sha256').update(ip).digest().readUInt32BE(0);
  return String(PASSCODE_LOCKOUT_SENTINEL_PREFIX - (digest % 500000000));
}

async function checkPasscodeLockout(sentinelId: string): Promise<boolean> {
  try {
    const { data } = await supabaseAdmin
      .from('bot_sessions')
      .select('step, draft_data')
      .eq('telegram_id', sentinelId)
      .maybeSingle();
    if (!data || data.step !== 'admin_passcode_attempts') return false;
    const count = Number(data.draft_data?.failures || 0);
    const until = Number(data.draft_data?.locked_until || 0);
    return count >= MAX_PASSCODE_FAILURES && Date.now() < until;
  } catch {
    return false;
  }
}

async function recordPasscodeFailure(sentinelId: string): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from('bot_sessions')
      .select('draft_data')
      .eq('telegram_id', sentinelId)
      .maybeSingle();
    const prevUntil = Number(data?.draft_data?.locked_until || 0);
    const prevCount = Date.now() > prevUntil && prevUntil > 0 ? 0 : Number(data?.draft_data?.failures || 0);
    const nextCount = prevCount + 1;
    await supabaseAdmin.from('bot_sessions').upsert(
      {
        telegram_id: sentinelId,
        step: 'admin_passcode_attempts',
        draft_data: {
          failures: nextCount,
          locked_until: nextCount >= MAX_PASSCODE_FAILURES ? Date.now() + LOCKOUT_WINDOW_MS : 0,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'telegram_id' }
    );
  } catch {}
}

async function clearPasscodeFailures(sentinelId: string): Promise<void> {
  try {
    await supabaseAdmin.from('bot_sessions').delete().eq('telegram_id', sentinelId);
  } catch {}
}

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request);
  return NextResponse.json({
    authenticated: auth.authenticated,
    telegramId: auth.telegramId || null,
    passcodeEnabled: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { initData, auth_token, passcode } = body || {};

    let verifiedAdminId: number | null = null;

    if (typeof auth_token === 'string' && auth_token.trim()) {
      const check = await verifyAdminToken(auth_token.trim());
      if (check.valid && check.telegramId) {
        verifiedAdminId = check.telegramId;
      }
    } else if (typeof initData === 'string' && initData.trim()) {
      try {
        const validated = validateTelegramInitData(initData);
        const adminIds = await getAdminTelegramIds();
        if (adminIds.includes(validated.user.id)) {
          verifiedAdminId = validated.user.id;
        }
      } catch {
        verifiedAdminId = null;
      }
    } else if (typeof passcode === 'string' && passcode.trim()) {
      const sentinelId = getPasscodeAttemptKey(request);
      if (await checkPasscodeLockout(sentinelId)) {
        return NextResponse.json(
          { success: false, error: 'Too many failed passcode attempts. Please wait 15 minutes or sign in via Telegram.' },
          { status: 429 }
        );
      }
      if (verifyAdminPasscode(passcode)) {
        await clearPasscodeFailures(sentinelId);
        const adminIds = await getAdminTelegramIds();
        verifiedAdminId = adminIds[0] || 800701176;
      } else {
        await recordPasscodeFailure(sentinelId);
      }
    }

    if (!verifiedAdminId) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unauthorized admin credentials.' },
        { status: 401 }
      );
    }

    const sessionToken = signAdminToken(verifiedAdminId, 24 * 60 * 60);
    const response = NextResponse.json({ success: true, authenticated: true, telegramId: verifiedAdminId });
    const isProd = process.env.NODE_ENV === 'production';
    response.cookies.set(ADMIN_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });
    return response;
  } catch {
    return NextResponse.json({ success: false, error: 'Authentication error' }, { status: 400 });
  }
}

export async function DELETE() {
  const isProd = process.env.NODE_ENV === 'production';
  const response = NextResponse.json({ success: true, authenticated: false });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
