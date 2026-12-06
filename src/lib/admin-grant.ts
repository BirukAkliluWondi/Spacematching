import { supabaseAdmin } from '@/lib/supabase-server';
import {
  activateUserMembership,
  commitSpmarbrCode,
  findRedeemedOrderByCanonicalRef,
  getAllRoommateDrafts,
  getManagedChannels,
  getUserMembershipStatus,
  isPermanentListingCode,
  makeTempSubmissionKey,
  MembershipStatus,
  peekNextSpmarbrCode,
  preloadSession,
  resetPaymentVerifyAttempts,
  RoommateProfileDraft,
  saveRoommateDraft,
  saveSession,
} from '@/lib/bot-session-store';
import {
  invalidateMatchmakerPoolCache,
  invalidatePublicFeedsCache,
} from '@/lib/cache';
import {
  escapeHtml,
  extractHouseRulesFromTraits,
  extractUserDescription,
} from '@/lib/telegram';
import { broadcastRoommateProfileToChannel } from '@/lib/telegram-broadcast';
import { normalizeCanonicalTransactionRef } from '@/lib/verify-et';

export interface SavedDraftInspection {
  hasAlreadyPublished: boolean;
  publishedCode: string | null;
  channelMessageId: number | null;
  hasSavedDraft: boolean;
  draftCategory: 'seeker' | 'space_available';
}

export interface AdminGrantOptions {
  targetTelegramId: number;
  adminTelegramId?: number;
  txRef?: string;
  autoPost?: boolean;
  notifyUser?: boolean;
}

export interface AdminGrantResult {
  success: boolean;
  error?: string;
  alreadyHadActivePass: boolean;
  orderId?: string;
  txRef?: string;
  membership: MembershipStatus;
  postStatus: 'published' | 'already_published' | 'no_draft_data' | 'skipped' | 'broadcast_failed';
  postError?: string;
  displayCode?: string;
  channelMessageId?: number | null;
}

async function resolveChannelPostLink(channelMessageId?: number | null): Promise<string | null> {
  if (!channelMessageId) return null;
  try {
    const channels = await getManagedChannels();
    const active = channels.find((c) => c.is_active) || channels[0];
    const uname = active?.channel_username?.replace(/^@/, '');
    if (uname) return `https://t.me/${uname}/${channelMessageId}`;
    const rawId = String(active?.channel_id || process.env.TELEGRAM_CHANNEL_ID || '');
    if (rawId.startsWith('-100')) {
      return `https://t.me/c/${rawId.slice(4)}/${channelMessageId}`;
    }
  } catch {}
  return null;
}

async function sendTelegramNotification(
  chatId: number,
  text: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data?: string; url?: string }>>
): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken || !chatId || chatId <= 0) return;
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        ...(inlineKeyboard ? { reply_markup: { inline_keyboard: inlineKeyboard } } : {}),
      }),
    });
  } catch (err) {
    console.warn('[admin-grant] failed to send Telegram DM notification:', err);
  }
}

export async function inspectUserSavedDraftStatus(
  targetTelegramId: number
): Promise<SavedDraftInspection> {
  const [profRes, allDrafts, session] = await Promise.all([
    supabaseAdmin
      .from('profiles')
      .select('display_code, channel_message_id, status, onboarding_step, gender, locations, roommate_traits')
      .eq('telegram_id', targetTelegramId)
      .maybeSingle(),
    getAllRoommateDrafts(),
    preloadSession(targetTelegramId),
  ]);

  const prof = profRes?.data;
  const hasAlreadyPublished = Boolean(
    prof?.display_code && isPermanentListingCode(prof.display_code) && prof?.channel_message_id
  );

  const userDrafts = Object.values(allDrafts || {}).filter(
    (d) => Number(d.user_telegram_id) === targetTelegramId && d.status !== 'matched'
  );
  userDrafts.sort(
    (a, b) =>
      new Date(b.updated_at || b.created_at || 0).getTime() -
      new Date(a.updated_at || a.created_at || 0).getTime()
  );
  const latestDraft = userDrafts[0];
  const sessMeta = session?.draft_data?.membership_metadata;
  const hasSessionPostMeta =
    session?.draft_data?.membership_purpose === 'post_channel' && Boolean(sessMeta);
  const hasProfileListingData = Boolean(
    prof &&
      (prof.onboarding_step === 'pending_approval' ||
        (prof.gender &&
          ((Array.isArray(prof.locations) && prof.locations.length > 0) || prof.roommate_traits)))
  );

  const isSpace = Boolean(
    sessMeta?.category === 'space_available' ||
      sessMeta?.isSpace ||
      latestDraft?.listing_category === 'space_available' ||
      latestDraft?.space_rent ||
      (prof?.display_code && /^TMPW_|^SPMARWR/i.test(String(prof.display_code)))
  );

  return {
    hasAlreadyPublished,
    publishedCode: hasAlreadyPublished ? String(prof!.display_code).replace(/^#/, '') : null,
    channelMessageId: prof?.channel_message_id ? Number(prof.channel_message_id) : null,
    hasSavedDraft: !hasAlreadyPublished && (hasSessionPostMeta || Boolean(latestDraft) || hasProfileListingData),
    draftCategory: isSpace ? 'space_available' : 'seeker',
  };
}

export async function grantUserPassAndAutoPost(
  options: AdminGrantOptions
): Promise<AdminGrantResult> {
  const {
    targetTelegramId,
    txRef,
    autoPost = true,
    notifyUser = true,
  } = options;

  if (!targetTelegramId || !Number.isFinite(targetTelegramId) || targetTelegramId <= 0) {
    return {
      success: false,
      error: 'Valid positive targetTelegramId is required.',
      alreadyHadActivePass: false,
      membership: { isActive: false, expiresAt: null, daysRemaining: 0 },
      postStatus: 'skipped',
    };
  }

  // 1. Verify or record 100 ETB 3-Month Pass order
  const existingMem = await getUserMembershipStatus(targetTelegramId);
  let alreadyHadActivePass = existingMem.isActive;
  let orderId = existingMem.orderId;
  let finalTxRef = existingMem.lastPaymentRef || '';

  const customTxNorm = txRef ? normalizeCanonicalTransactionRef(txRef) : '';
  if (customTxNorm) {
    const existingOrder = await findRedeemedOrderByCanonicalRef(customTxNorm);
    if (existingOrder?.redeemed && Number(existingOrder.buyerTelegramId) !== targetTelegramId) {
      return {
        success: false,
        error: `Transaction reference ${customTxNorm} is already redeemed by another user.`,
        alreadyHadActivePass,
        membership: existingMem,
        postStatus: 'skipped',
      };
    }
  }

  if (!existingMem.isActive) {
    finalTxRef = customTxNorm || `ADMIN_MANUAL_${targetTelegramId}_${Date.now()}`;
    const { data: newOrder, error: orderErr } = await supabaseAdmin
      .from('orders')
      .insert({
        buyer_telegram_id: targetTelegramId,
        renter_telegram_id: targetTelegramId,
        payment_status: 'completed',
        amount: 100,
        transaction_reference: finalTxRef,
        verified_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (orderErr || !newOrder?.id) {
      return {
        success: false,
        error: orderErr?.message || 'Could not record manual payment order in database.',
        alreadyHadActivePass: false,
        membership: existingMem,
        postStatus: 'skipped',
      };
    }
    orderId = newOrder.id;
  }

  await resetPaymentVerifyAttempts(targetTelegramId);
  const membership = await activateUserMembership(targetTelegramId, orderId, finalTxRef);

  // 2. Load saved session / draft / profile data to auto-publish without manual admin re-entry
  const [session, allDrafts, profRes, rmRes, userRes] = await Promise.all([
    preloadSession(targetTelegramId),
    getAllRoommateDrafts(),
    supabaseAdmin.from('profiles').select('*').eq('telegram_id', targetTelegramId).maybeSingle(),
    supabaseAdmin
      .from('roommate_profiles')
      .select('*')
      .eq('user_telegram_id', targetTelegramId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin.from('users').select('*').eq('telegram_id', targetTelegramId).maybeSingle(),
  ]);

  const prof = profRes?.data;
  const rmRow = rmRes?.data;
  const dbUser = userRes?.data;

  // Clear awaiting-payment session step so the user is no longer stuck on a payment prompt
  if (
    session?.step &&
    (session.step.startsWith('awaiting_payment_for_membership:') ||
      session.step === 'payment_input_ref' ||
      session.step.startsWith('awaiting_payment_for_unlock:'))
  ) {
    const cleanedDraft = { ...(session.draft_data || {}) };
    delete cleanedDraft.membership_purpose;
    delete cleanedDraft.membership_metadata;
    await saveSession(
      {
        telegram_id: targetTelegramId,
        step: 'idle',
        draft_data: cleanedDraft,
        updated_at: new Date().toISOString(),
      },
      true
    );
  }

  let postStatus: AdminGrantResult['postStatus'] = autoPost ? 'no_draft_data' : 'skipped';
  let postError: string | undefined;
  let liveCode: string | undefined;
  let channelMessageId: number | null = null;

  if (autoPost) {
    if (prof?.display_code && isPermanentListingCode(prof.display_code) && prof?.channel_message_id) {
      postStatus = 'already_published';
      liveCode = String(prof.display_code).replace(/^#/, '');
      channelMessageId = Number(prof.channel_message_id);
    } else {
      const userDrafts = Object.values(allDrafts || {}).filter(
        (d) => Number(d.user_telegram_id) === targetTelegramId && d.status !== 'matched'
      );
      userDrafts.sort(
        (a, b) =>
          new Date(b.updated_at || b.created_at || 0).getTime() -
          new Date(a.updated_at || a.created_at || 0).getTime()
      );
      const existingDraft = userDrafts[0];
      const sessDraft = session?.draft_data || {};
      const meta = sessDraft?.membership_purpose === 'post_channel' ? sessDraft?.membership_metadata : null;

      const hasProfileData = Boolean(
        prof &&
          (prof.onboarding_step === 'pending_approval' ||
            (prof.gender &&
              ((Array.isArray(prof.locations) && prof.locations.length > 0) || prof.roommate_traits)))
      );

      if (meta || existingDraft || hasProfileData) {
        const isSpaceCategory = Boolean(
          meta?.category === 'space_available' ||
            meta?.isSpace ||
            existingDraft?.listing_category === 'space_available' ||
            existingDraft?.space_rent ||
            (prof?.display_code && /^TMPW_|^SPMARWR/i.test(String(prof.display_code)))
        );
        const category: 'seeker' | 'space_available' = isSpaceCategory ? 'space_available' : 'seeker';

        const subcities =
          meta?.subcities ||
          (meta?.subcity ? [meta.subcity] : null) ||
          (Array.isArray(existingDraft?.preferred_subcity) && existingDraft.preferred_subcity.length > 0
            ? existingDraft.preferred_subcity
            : null) ||
          (Array.isArray(prof?.locations) && prof.locations.length > 0 ? prof.locations : null) ||
          (Array.isArray(rmRow?.preferred_subcity) && rmRow.preferred_subcity.length > 0
            ? rmRow.preferred_subcity
            : ['Addis Ababa']);

        const myGender =
          meta?.genderStr ||
          meta?.ownerGender ||
          existingDraft?.my_gender ||
          prof?.gender ||
          rmRow?.my_gender ||
          dbUser?.gender ||
          'Member';

        const prefGender =
          meta?.prefGenderStr ||
          meta?.prefGender ||
          existingDraft?.preferred_gender ||
          prof?.preferred_gender ||
          rmRow?.preferred_gender ||
          'Any';

        const budgetMin = Number(
          meta?.budgetMin ?? meta?.shareNum ?? existingDraft?.budget_min ?? prof?.budget_min ?? rmRow?.budget_min ?? 0
        );
        const budgetMax = Number(
          meta?.budgetNum ?? meta?.rentNum ?? existingDraft?.budget_max ?? prof?.budget_max ?? rmRow?.budget_max ?? 10000
        );

        const rawTraits =
          meta?.bioStr ||
          meta?.desc ||
          existingDraft?.lifestyle_bio ||
          prof?.roommate_traits ||
          rmRow?.lifestyle_bio ||
          '';
        const cleanBio =
          extractUserDescription(rawTraits) ||
          rawTraits ||
          (isSpaceCategory
            ? 'Roommate available with a room in Addis Ababa.'
            : `Seeking roommate in ${Array.isArray(subcities) ? subcities.join(', ') : subcities}.`);
        const houseRules =
          meta?.houseRules ||
          existingDraft?.house_rules ||
          extractHouseRulesFromTraits(rawTraits) ||
          'Clean, quiet & respectful';

        const userName =
          meta?.full_name ||
          existingDraft?.user_name ||
          prof?.full_name ||
          [dbUser?.first_name, dbUser?.last_name].filter(Boolean).join(' ') ||
          'Roommate Seeker';
        const username =
          existingDraft?.username || prof?.telegram_username || dbUser?.username || null;
        const phone =
          existingDraft?.contact_phone ||
          existingDraft?.phone_number ||
          prof?.phone_number ||
          dbUser?.phone_number ||
          undefined;
        const age = Number(meta?.userAge || meta?.age || existingDraft?.age || prof?.age || 24);
        const job = meta?.job || existingDraft?.job || prof?.job || undefined;
        const religion = meta?.religion || existingDraft?.religion || undefined;

        const draftKey =
          existingDraft?.id ||
          (meta?.displayCode || meta?.cleanCode) ||
          (prof?.display_code && /^TMPR_|^TMPW_/i.test(String(prof.display_code))
            ? String(prof.display_code).replace(/^#/, '')
            : makeTempSubmissionKey(targetTelegramId, category));

        const normalizedDraft: RoommateProfileDraft = {
          id: draftKey,
          display_code: draftKey,
          user_telegram_id: targetTelegramId,
          user_name: userName,
          username,
          ...(phone ? { contact_phone: phone, phone_number: phone } : {}),
          age,
          ...(job ? { job } : {}),
          ...(religion ? { religion } : {}),
          preferred_subcity: Array.isArray(subcities) ? subcities : [String(subcities)],
          my_gender: myGender,
          preferred_gender: prefGender,
          budget_min: budgetMin,
          budget_max: budgetMax,
          lifestyle_bio: cleanBio,
          house_rules: houseRules,
          fayda_status: 'verified',
          unlock_fee: 100,
          status: 'pending_approval',
          ...(isSpaceCategory
            ? {
                listing_category: 'space_available',
                space_type: meta?.spaceType || existingDraft?.space_type || 'Private Bedroom in Shared Flat',
                space_rent: Number(meta?.rentNum ?? existingDraft?.space_rent ?? budgetMax),
                space_share: Number(meta?.shareNum ?? existingDraft?.space_share ?? budgetMin),
                space_amenities: meta?.amenities || existingDraft?.space_amenities || [],
                space_photos: meta?.photos || existingDraft?.space_photos || [],
              }
            : {}),
          created_at: existingDraft?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        await saveRoommateDraft(normalizedDraft);

        const assignedCode = await peekNextSpmarbrCode(category);
        const broadcastRes = await broadcastRoommateProfileToChannel(draftKey, undefined, assignedCode);

        if (!broadcastRes.success) {
          postStatus = 'broadcast_failed';
          postError = broadcastRes.message;
        } else {
          liveCode = (broadcastRes.assignedCode || assignedCode).replace(/^#/, '');
          channelMessageId = broadcastRes.telegramMessageId || null;
          await commitSpmarbrCode(liveCode, category);

          const prefGenderLabel =
            prefGender === 'Female' ? 'Female Only' : prefGender === 'Male' ? 'Male Only' : 'Any Gender';
          const formattedTraits = isSpaceCategory
            ? `Age ${age} · Prefers: ${prefGender} · ${cleanBio}`
            : `Prefers: ${prefGenderLabel} | Rules: ${houseRules} | ${cleanBio}`;

          await supabaseAdmin.from('profiles').upsert(
            {
              telegram_id: targetTelegramId,
              display_code: liveCode,
              gender: myGender,
              locations: normalizedDraft.preferred_subcity,
              budget_min: budgetMin,
              budget_max: budgetMax,
              roommate_traits: formattedTraits,
              full_name: userName,
              telegram_username: username,
              ...(phone ? { phone_number: phone } : {}),
              kyc_status: 'verified',
              status: 'active',
              onboarding_step: 'completed',
              ...(channelMessageId ? { channel_message_id: channelMessageId } : {}),
            },
            { onConflict: 'telegram_id' }
          );

          try {
            if (rmRow?.id) {
              await supabaseAdmin
                .from('roommate_profiles')
                .update({
                  status: 'approved',
                  ...(channelMessageId ? { channel_message_id: channelMessageId } : {}),
                })
                .eq('id', rmRow.id);
            } else if (!isSpaceCategory) {
              await supabaseAdmin.from('roommate_profiles').insert({
                user_telegram_id: targetTelegramId,
                my_gender: myGender,
                preferred_gender: prefGender,
                preferred_subcity: normalizedDraft.preferred_subcity,
                budget_min: budgetMin,
                budget_max: budgetMax,
                lifestyle_bio: cleanBio,
                status: 'approved',
                ...(channelMessageId ? { channel_message_id: channelMessageId } : {}),
              });
            }
          } catch (rmErr) {
            console.warn('[admin-grant] roommate_profiles sync warning:', rmErr);
          }

          await saveRoommateDraft({
            ...normalizedDraft,
            display_code: liveCode,
            status: 'approved',
            ...(channelMessageId ? { channel_message_id: channelMessageId } : {}),
            updated_at: new Date().toISOString(),
          });

          invalidatePublicFeedsCache();
          invalidateMatchmakerPoolCache();
          postStatus = 'published';
        }
      }
    }
  }

  // 3. Notify user in Telegram with 3-Month Pass + post status
  if (notifyUser) {
    const postLink = await resolveChannelPostLink(channelMessageId);
    const passHeadline = alreadyHadActivePass
      ? `✅ <b>3-Month Pass Active / የ3 ወር አባልነት ፓስዎ ንቁ ነው</b>`
      : `✅ <b>Admin Verified Your Payment! / ክፍያዎ በአድሚን ተረጋግጧል!</b>`;

    let detailsBlock = `🎉 <b>Your 3-Month All-Access Pass is Active (90 Days)!</b>\n<blockquote>You now have unlimited channel posting and unlimited connect requests across SpaceMatch Addis!\nአሁን ማስታወቂያዎችን መለጠፍ እና ያለምንም ተጨማሪ ክፍያ የግንኙነት ጥያቄ መላክ ይችላሉ!</blockquote>`;
    const dmButtons: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [];

    if (postStatus === 'published' && liveCode) {
      detailsBlock += `\n\n📢 <b>Your Profile Is Now Live in the Channel! / ማስታወቂያዎ በቻናሉ ላይ ተለጥፏል!</b>\n<blockquote>• <b>Listing Code:</b> <code>#${escapeHtml(liveCode)}</code></blockquote>`;
      if (postLink) {
        dmButtons.push([{ text: `View Post #${liveCode} ↗`, url: postLink }]);
      }
      dmButtons.push([{ text: 'Search / የቤት አጋር ፈልግልኝ >', callback_data: 'search_roommate_start' }]);
    } else if (postStatus === 'already_published' && liveCode) {
      detailsBlock += `\n\n📢 <b>Your Listing <code>#${escapeHtml(liveCode)}</code> is Active!</b>`;
      dmButtons.push([{ text: 'Search / የቤት አጋር ፈልግልኝ >', callback_data: 'search_roommate_start' }]);
    } else {
      dmButtons.push([{ text: 'Post My Profile / ማስታወቂያ ለጥፍ >', callback_data: 'post_roommate_start' }]);
      dmButtons.push([{ text: 'Search / የቤት አጋር ፈልግልኝ >', callback_data: 'search_roommate_start' }]);
    }
    dmButtons.push([{ text: 'Main Menu / ዋና ማውጫ', callback_data: 'nav_start' }]);

    await sendTelegramNotification(targetTelegramId, `${passHeadline}\n\n${detailsBlock}`, dmButtons);
  }

  return {
    success: true,
    alreadyHadActivePass,
    orderId,
    txRef: finalTxRef,
    membership,
    postStatus,
    postError,
    displayCode: liveCode,
    channelMessageId,
  };
}
