import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';
import { roommatesFeedCache } from '@/lib/cache';
import { locationsOverlap } from '@/lib/locations';
import { getActivePaidTelegramIds, getAdminTelegramIdSet, isPaidOrAdminCandidate } from '@/lib/bot-session-store';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const subcity = (searchParams.get('subcity') || '').trim().toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const rawLimit = parseInt(searchParams.get('limit') || '50', 10) || 50;
    const limit = Math.min(50, Math.max(1, rawLimit));

    const { value: cachedPool, status: cacheStatus } = await roommatesFeedCache.getOrFetchWithMeta(
      'roommates:approved_pool',
      async () => {
        const [{ data: dbSeekers, error: rmErr }, paidIds, adminIds] = await Promise.all([
          supabaseAdmin
            .from('roommate_profiles')
            .select('*')
            .eq('status', 'approved')
            .order('created_at', { ascending: false })
            .limit(200),
          getActivePaidTelegramIds(),
          getAdminTelegramIdSet(),
        ]);

        if (rmErr) {
          throw new Error(rmErr.message);
        }

        // Only surface active 3-Month Pass non-admin seekers and synthetic client concierge listings (< 0)
        const rawRows = (dbSeekers || []).filter((r: any) =>
          isPaidOrAdminCandidate(r.user_telegram_id, paidIds, adminIds)
        );
        const tgIds = Array.from(
          new Set(rawRows.map((r: any) => Number(r.user_telegram_id)).filter((n) => Number.isFinite(n) && n !== 0))
        );

        const codeByTgId = new Map<number, string>();
        if (tgIds.length > 0) {
          const { data: profRows } = await supabaseAdmin
            .from('profiles')
            .select('telegram_id, display_code')
            .in('telegram_id', tgIds);
          for (const p of profRows || []) {
            if (p.telegram_id && p.display_code) {
              codeByTgId.set(Number(p.telegram_id), String(p.display_code).replace(/^#/, ''));
            }
          }
        }

        const seekers = rawRows.map((s: any) => {
          const resolvedCode =
            codeByTgId.get(Number(s.user_telegram_id)) || `RM${String(s.id).slice(0, 4).toUpperCase()}`;
          return {
            id: s.id,
            display_code: resolvedCode,
            first_name: `Roommate #${resolvedCode}`,
            display_name: `Roommate #${resolvedCode}`,
            preferred_subcity: Array.isArray(s.preferred_subcity) ? s.preferred_subcity : [],
            my_gender: s.my_gender,
            preferred_gender: s.preferred_gender,
            budget_max: Number(s.budget_max || 0),
            lifestyle_bio: s.lifestyle_bio || '',
            unlock_fee: 100,
            created_at: s.created_at,
          };
        });

        return { seekers };
      }
    );

    let seekers = cachedPool.seekers;
    if (subcity && subcity !== 'all') {
      seekers = seekers.filter((s) => locationsOverlap([subcity], s.preferred_subcity));
    }

    const offset = (page - 1) * limit;
    const pagedSeekers = seekers.slice(offset, offset + limit);

    return NextResponse.json(
      {
        success: true,
        count: pagedSeekers.length,
        seekers: pagedSeekers,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
          'X-Cache': cacheStatus,
        },
      }
    );
  } catch (err: any) {
    console.error('API Roommates Route exception:', err?.message || err);
    return NextResponse.json(
      { success: false, error: 'Failed to load roommates.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
