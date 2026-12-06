import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/admin-auth';
import { grantUserPassAndAutoPost } from '@/lib/admin-grant';

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const targetTelegramId = Number(body?.telegram_id);
    const txRef = typeof body?.tx_ref === 'string' ? body.tx_ref.trim() : undefined;
    const autoPost = body?.auto_post !== false;

    if (!targetTelegramId || !Number.isFinite(targetTelegramId) || targetTelegramId <= 0) {
      return NextResponse.json(
        { success: false, error: 'Valid positive telegram_id is required.' },
        { status: 400 }
      );
    }

    const result = await grantUserPassAndAutoPost({
      targetTelegramId,
      adminTelegramId: auth.telegramId ? Number(auth.telegramId) : undefined,
      txRef,
      autoPost,
      notifyUser: true,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to grant 3-month pass.' },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[admin/users/grant-pass] error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
