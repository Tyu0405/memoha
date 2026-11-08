import { createHash, randomUUID } from "node:crypto";
import sql from "mssql";
import { createCrmPool } from "../../server/db/pools.ts";
import { getAuthDatabase } from "../../server/auth/auth.ts";
import {
  PublicQuizInput,
  PublicQuizResponse,
  QuizClaimInput,
  QuizClaimResponse,
  QuizRecommendationItem,
} from "./types.ts";
import { TrafficSource, platformPriority, buildBrowserHandoff } from "../traffic/traffic-source.ts";
import { sealDraft, unsealDraft } from "./draft-codec.ts";
import { getPlaceRecommendations, canonicalizeTag } from "../places/recommendations.ts";
import { readSignupAttestation } from "../../server/auth/age-attestation.ts";
import { isAllowedAffiliateUrl } from "../catalog/validate-url.ts";

export class PublicQuizError extends Error {
  constructor(public code: string, message: string, public status: number = 400) {
    super(message);
    this.name = "PublicQuizError";
  }
}

const LIFESTYLE_KEYWORDS: Record<string, string[]> = {
  TECH_MODERN: ["cong_nghe", "phu_kien_so", "do_dien_tu", "tien_ich", "tai_nghe", "sac", "loa"],
  WELLNESS_ORGANIC: ["cham_soc_suc_khoe", "tra", "thao_moc", "thu_gian", "nen_thom", "tinh_dau", "organic"],
  FASHION_BEAUTY: ["my_pham", "nuoc_hoa", "thoi_trang", "phu_kien", "trang_suc", "cham_soc_da", "son"],
  HOME_DECOR: ["gia_dung", "trang_tri_nha_cua", "nau_an", "gom_su", "nen_thom", "den"],
  BOOK_ART: ["sach", "van_phong_pham", "nghe_thuat", "thu_cong", "so_tay", "but"],
  MINIMAL_PRACTICAL: ["thiet_thuc", "gia_dung", "binh_giu_nhiet", "phu_kien", "vi"],
  ACTIVE_SPORT: ["the_thao", "van_dong", "suc_khoe", "binh_giu_nhiet", "balo", "dong_ho"],
};

/**
 * Rate limit public quiz request (20/min/IP).
 */
export async function limitPublicQuizRate(ip: string): Promise<void> {
  const dayStr = new Date().toISOString().slice(0, 10);
  const ipHmac = createHash("sha256").update(`${dayStr}:${ip}`).digest("hex").slice(0, 32);
  const key = `publicquiz:${ipHmac}`;
  const now = Date.now();

  try {
    const authDb = getAuthDatabase() as any;
    await authDb.transaction().execute(async (tx: any) => {
      const q = await authDb
        .selectFrom("rateLimit")
        .select(["count", "lastRequest"])
        .where("key", "=", key)
        .execute();

      const row = q[0] as { count: number; lastRequest: string | number } | undefined;
      const next = row && now - Number(row.lastRequest) < 60000 ? row.count + 1 : 1;

      if (row) {
        await authDb
          .updateTable("rateLimit")
          .set({ count: next, lastRequest: next === 1 ? now : Number(row.lastRequest) })
          .where("key", "=", key)
          .execute();
      } else {
        await authDb
          .insertInto("rateLimit")
          .values({
            id: randomUUID(),
            key,
            count: 1,
            lastRequest: now,
          })
          .execute();
      }

      if (next > 20) {
        throw new PublicQuizError("TOO_MANY_REQUESTS", "Quá nhiều yêu cầu. Vui lòng thử lại sau một phút.", 429);
      }
    });
  } catch (err: any) {
    if (err instanceof PublicQuizError) throw err;
    // Don't block users if rate limit table check encounters a transient glitch
  }
}

/**
 * Rate limit quiz claim (10/min/user).
 */
export async function limitQuizClaimRate(userId: string): Promise<void> {
  const key = `quizclaim:${userId}`;
  const now = Date.now();

  try {
    const authDb = getAuthDatabase() as any;
    await authDb.transaction().execute(async (tx: any) => {
      const q = await authDb
        .selectFrom("rateLimit")
        .select(["count", "lastRequest"])
        .where("key", "=", key)
        .execute();

      const row = q[0] as { count: number; lastRequest: string | number } | undefined;
      const next = row && now - Number(row.lastRequest) < 60000 ? row.count + 1 : 1;

      if (row) {
        await authDb
          .updateTable("rateLimit")
          .set({ count: next, lastRequest: next === 1 ? now : Number(row.lastRequest) })
          .where("key", "=", key)
          .execute();
      } else {
        await authDb
          .insertInto("rateLimit")
          .values({
            id: randomUUID(),
            key,
            count: 1,
            lastRequest: now,
          })
          .execute();
      }

      if (next > 10) {
        throw new PublicQuizError("TOO_MANY_REQUESTS", "Quá nhiều yêu cầu nhận hồ sơ. Vui lòng thử lại sau ít phút.", 429);
      }
    });
  } catch (err: any) {
    if (err instanceof PublicQuizError) throw err;
  }
}

/**
 * Evaluates public 5-touch quiz, matching Top 3 Gifts and Top 3 Places.
 */
export async function evaluatePublicQuiz(
  input: PublicQuizInput,
  trafficSource: TrafficSource,
  userAgent: string,
  appHost?: string
): Promise<PublicQuizResponse> {
  if (input.processingConsentAccepted !== true || input.isAtLeast16 !== true) {
    throw new PublicQuizError(
      "CONSENT_REQUIRED",
      "Vui lòng xác nhận đủ 16 tuổi và đồng ý xử lý dữ liệu trước khi tiếp tục.",
      400
    );
  }

  if (input.policyVersion !== "2026-11-v1") {
    throw new PublicQuizError("INVALID_POLICY_VERSION", "Phiên bản chính sách không hợp lệ.", 400);
  }

  const userTaboos = new Set((input.tabooTags || []).map(canonicalizeTag));
  const lifestyleKeywords = LIFESTYLE_KEYWORDS[input.lifestyle] || [];

  const pool = createCrmPool(); await pool.connect();

  // 1. Fetch active gifts from dbo.CatalogGifts
  const giftsReq = pool.request();
  const giftsRes = await giftsReq.query(`
    SELECT catalog_item_id, title, description, image_url, platform, provider,
           price_estimate_vnd, price_range, occasion_tag, click_count, affiliate_url
    FROM dbo.CatalogGifts
    WHERE is_active = 1
      AND link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN');
  `);

  // Fetch gift tags
  const tagsRes = await pool.request().query(`
    SELECT catalog_item_id, normalized_tag, tag_text, tag_type
    FROM dbo.CatalogGiftTags;
  `);

  const tagsByGift = new Map<string, string[]>();
  for (const r of tagsRes.recordset || []) {
    const id = String(r.catalog_item_id).toLowerCase();
    if (!tagsByGift.has(id)) tagsByGift.set(id, []);
    if (r.normalized_tag) tagsByGift.get(id)!.push(canonicalizeTag(r.normalized_tag));
    if (r.tag_text) tagsByGift.get(id)!.push(canonicalizeTag(r.tag_text));
  }

  // Rank gifts
  const eligibleGifts: { item: QuizRecommendationItem; tier: number; score: number }[] = [];

  for (const row of giftsRes.recordset || []) {
    const id = String(row.catalog_item_id).toLowerCase();
    const giftTags = tagsByGift.get(id) || [];

    // 100% TABOO exclusion check
    const hasTaboo = giftTags.some((t) => userTaboos.has(t));
    if (hasTaboo) continue;

    // Check title/desc for taboo keywords
    const textCorpus = `${row.title} ${row.description || ""}`.toLowerCase();
    const hasTextTaboo = Array.from(userTaboos).some((t) => textCorpus.includes(t));
    if (hasTextTaboo) continue;

    let score = 0;
    const reasons: string[] = [];

    // Lifestyle match (0..60)
    const matchedKeywords = giftTags.filter((t) => lifestyleKeywords.includes(t));
    if (matchedKeywords.length > 0) {
      score += Math.min(60, matchedKeywords.length * 20);
      reasons.push("Phù hợp sở thích phong cách sống");
    }

    // Occasion match (0..25)
    if (row.occasion_tag && row.occasion_tag === input.nearestOccasion) {
      score += 25;
      reasons.push("Phù hợp dịp đặc biệt");
    }

    // Budget match (0..15)
    if (row.price_range === input.budgetRange) {
      score += 15;
      reasons.push("Mức giá vừa vặn ngân sách");
    }

    const tier = platformPriority(trafficSource, row.platform);

    const rawAffiliate = row.affiliate_url ? String(row.affiliate_url).trim() : null;
    const safeAffiliateUrl = rawAffiliate && isAllowedAffiliateUrl(rawAffiliate) ? rawAffiliate : null;
    const outboundUrl = `/go/gift/${row.catalog_item_id}`;

    eligibleGifts.push({
      item: {
        catalogItemId: row.catalog_item_id,
        title: row.title,
        description: row.description,
        imageUrl: row.image_url,
        platform: row.platform,
        provider: row.provider,
        priceEstimateVnd: row.price_estimate_vnd,
        priceRange: row.price_range,
        matchScore: score,
        matchReason: reasons.length > 0 ? reasons.join(" • ") : "Quà tặng được gợi ý phù hợp",
        affiliateUrl: safeAffiliateUrl,
        outboundUrl: safeAffiliateUrl || outboundUrl,
      },
      tier,
      score,
    });
  }

  // Sort gifts: tier ASC, score DESC, catalogItemId ASC
  eligibleGifts.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (b.score !== a.score) return b.score - a.score;
    return a.item.catalogItemId.localeCompare(b.item.catalogItemId);
  });

  const top3Gifts = eligibleGifts.slice(0, 3).map((g) => g.item);

  // 2. Fetch place recommendations
  const placeRecs = await getPlaceRecommendations(null, {
    city: input.city,
    lifestyle: input.lifestyle,
    budgetRange: input.budgetRange,
    tabooTags: input.tabooTags,
  });

  // 3. Seal draft envelope
  const { encodedDraft, expiresAt } = sealDraft(input, trafficSource);

  // 4. Construct Browser Handoff
  const continuationUrl = `/cuu-bo?d=${encodedDraft}`;
  const browserHandoff = buildBrowserHandoff(trafficSource, userAgent, continuationUrl, appHost);

  return {
    gifts: top3Gifts,
    places: placeRecs.items,
    encodedDraft,
    expiresAt,
    trafficSource,
    warnings: placeRecs.warnings,
    browserHandoff,
  };
}

/**
 * Claims public quiz into user account in a single atomic transaction.
 * Calls dbo.ActivatePublicQuizClaim to activate user if PENDING_CONSENT.
 */
export async function claimPublicQuiz(
  userId: string,
  input: QuizClaimInput
): Promise<QuizClaimResponse> {
  const sealed = unsealDraft(input.draft);

  if (input.consents.serviceReminders !== true) {
    throw new PublicQuizError("CONSENT_REQUIRED", "Bạn cần đồng ý nhận email nhắc lịch để lưu hồ sơ.", 400);
  }

  const pool = createCrmPool(); await pool.connect();

  // Verify user exists and eligible
  const userCheckReq = pool.request();
  userCheckReq.input("userId", sql.VarChar(36), userId);
  const userCheckRes = await userCheckReq.query(`
    SELECT id, email, emailVerified, app_role, account_status
    FROM dbo.[user]
    WHERE id = @userId;
  `);

  const user = userCheckRes.recordset[0];
  if (!user || user.app_role !== "USER" || !user.emailVerified) {
    throw new PublicQuizError("ELIGIBILITY_FAILED", "Yêu cầu tài khoản người dùng hợp lệ và đã xác thực email.", 403);
  }

  if (user.account_status !== "ACTIVE" && user.account_status !== "PENDING_CONSENT") {
    throw new PublicQuizError("INVALID_ACCOUNT_STATUS", "Trạng thái tài khoản không hợp lệ để nhận hồ sơ.", 403);
  }

  // Consent verification for PENDING_CONSENT
  if (user.account_status === "PENDING_CONSENT") {
    if (input.ageAttestation) {
      const attestation = readSignupAttestation(input.ageAttestation);
      if (!attestation) {
        throw new PublicQuizError("INVALID_ATTESTATION", "Chứng chỉ độ tuổi/đồng ý không hợp lệ hoặc đã hết hạn.", 400);
      }
    } else {
      if (
        input.consents.termsAccepted !== true ||
        input.consents.privacyAccepted !== true ||
        input.consents.isAtLeast16 !== true
      ) {
        throw new PublicQuizError("MANDATORY_CONSENT_REQUIRED", "Cần đồng ý điều khoản, chính sách bảo vệ dữ liệu và đủ 16 tuổi.", 400);
      }
    }
  }

  // Idempotency check: see if receipt already exists in ConsentRecords
  const claimReceiptKey = `public_quiz_claim:${sealed.draftId}`;
  const receiptCheck = await pool.request()
    .input("userId", sql.VarChar(36), userId)
    .input("receiptKey", sql.NVarChar(1000), `%${claimReceiptKey}%`)
    .query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId; SELECT TOP 1 evidence_minimal FROM dbo.ConsentRecords
      WHERE user_id = @userId AND evidence_minimal LIKE @receiptKey;
    `);

  if (receiptCheck.recordset && receiptCheck.recordset.length > 0) {
    try {
      const existingData = JSON.parse(receiptCheck.recordset[0].evidence_minimal);
      return {
        relativeId: existingData.relativeId,
        eventIds: existingData.eventIds || [],
        accountStatus: "ACTIVE",
        idempotent: true,
        appliedChoices: existingData.appliedChoices || {
          serviceReminders: true,
          affiliateEmail: Boolean(input.consents.affiliateEmail),
          affiliatePersonalization: Boolean(input.consents.affiliatePersonalization),
        },
        reminderDeliveryStatus: "ACTIVE",
        nextPath: "/home",
      };
    } catch {}
  }

  // Execute single transaction
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const policyVersion = "2026-11-v1";
    const now = new Date();

    // 1. Set session context for tenant RLS
    await tx.request().input("userId", sql.VarChar(36), userId).query(`
      EXEC sys.sp_set_session_context @key=N'user_id', @value=@userId;
    `);

    // 2. Insert mandatory ConsentRecords
    const insertConsent = async (purpose: string, status: "GRANTED" | "WITHDRAWN", evidence?: string) => {
      const creq = tx.request();
      creq.input("userId", sql.VarChar(36), userId);
      creq.input("purpose", sql.VarChar(64), purpose);
      creq.input("policyVersion", sql.VarChar(64), policyVersion);
      creq.input("status", sql.VarChar(16), status);
      creq.input("evidence", sql.NVarChar(1000), evidence || null);
      await creq.query(`
        INSERT dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at, evidence_minimal)
        VALUES (@userId, @purpose, @policyVersion, @status, SYSUTCDATETIME(), @evidence);
      `);
    };

    await insertConsent("TERMS_OF_SERVICE", "GRANTED");
    await insertConsent("PERSONAL_DATA_PROCESSING", "GRANTED");
    await insertConsent("SERVICE_REMINDERS", "GRANTED");

    const affPers = Boolean(input.consents.affiliatePersonalization);
    const affMail = Boolean(input.consents.affiliateEmail);
    await insertConsent("AFFILIATE_PERSONALIZATION", affPers ? "GRANTED" : "WITHDRAWN");
    await insertConsent("AFFILIATE_EMAIL", affMail ? "GRANTED" : "WITHDRAWN");

    // 3. Upsert UserSettings
    const settingsReq = tx.request();
    settingsReq.input("userId", sql.VarChar(36), userId);
    settingsReq.input("serviceReminders", sql.Bit, 1);
    settingsReq.input("affPersonalization", sql.Bit, affPers ? 1 : 0);
    settingsReq.input("affEmail", sql.Bit, affMail ? 1 : 0);
    await settingsReq.query(`
      IF EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id = @userId)
      BEGIN
        UPDATE dbo.UserSettings
        SET service_reminders_enabled = @serviceReminders,
            affiliate_personalization_enabled = @affPersonalization,
            affiliate_email_enabled = @affEmail,
            updated_at = SYSUTCDATETIME()
        WHERE user_id = @userId;
      END
      ELSE
      BEGIN
        INSERT dbo.UserSettings (user_id, service_reminders_enabled, affiliate_personalization_enabled, affiliate_email_enabled, updated_at)
        VALUES (@userId, @serviceReminders, @affPersonalization, @affEmail, SYSUTCDATETIME());
      END;
    `);

    // 4. Create Relative
    const recipientDisplayName = (
      input.recipient?.displayName ||
      sealed.answers.recipient?.displayName ||
      "Người thương"
    ).trim();

    const relBirthday = input.recipient?.birthday || sealed.answers.recipient?.birthday;

    const relReq = tx.request();
    relReq.input("userId", sql.VarChar(36), userId);
    relReq.input("fullName", sql.NVarChar(255), recipientDisplayName);
    relReq.input("group", sql.NVarChar(64), "Người thương");

    if (relBirthday && relBirthday.calendar === "SOLAR") {
      relReq.input("bCal", sql.VarChar(16), "SOLAR");
      relReq.input("sMonth", sql.TinyInt, relBirthday.month);
      relReq.input("sDay", sql.TinyInt, relBirthday.day);
      relReq.input("lMonth", sql.TinyInt, null);
      relReq.input("lDay", sql.TinyInt, null);
      relReq.input("lLeap", sql.Bit, null);
    } else if (relBirthday && relBirthday.calendar === "LUNAR") {
      relReq.input("bCal", sql.VarChar(16), "LUNAR");
      relReq.input("sMonth", sql.TinyInt, null);
      relReq.input("sDay", sql.TinyInt, null);
      relReq.input("lMonth", sql.TinyInt, relBirthday.month);
      relReq.input("lDay", sql.TinyInt, relBirthday.day);
      relReq.input("lLeap", sql.Bit, 0);
    } else {
      relReq.input("bCal", sql.VarChar(16), null);
      relReq.input("sMonth", sql.TinyInt, null);
      relReq.input("sDay", sql.TinyInt, null);
      relReq.input("lMonth", sql.TinyInt, null);
      relReq.input("lDay", sql.TinyInt, null);
      relReq.input("lLeap", sql.Bit, null);
    }

    const relRes = await relReq.query(`
      INSERT dbo.Relatives (user_id, full_name, relationship_group, birthday_calendar, solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month)
      OUTPUT INSERTED.relative_id
      VALUES (@userId, @fullName, @group, @bCal, @sMonth, @sDay, @lMonth, @lDay, @lLeap);
    `);

    const relativeId = relRes.recordset[0].relative_id;

    // 5. Add Tags to Relative (Lifestyle + Taboos)
    const lifestyle = sealed.answers.lifestyle;
    if (lifestyle) {
      const tagReq = tx.request();
      tagReq.input("userId", sql.VarChar(36), userId);
      tagReq.input("relativeId", sql.UniqueIdentifier, relativeId);
      tagReq.input("tagText", sql.NVarChar(128), `#${lifestyle.toLowerCase()}`);
      tagReq.input("normTag", sql.NVarChar(128), lifestyle.toLowerCase());
      await tagReq.query(`
        INSERT dbo.RelativeTags (user_id, relative_id, tag_type, tag_text, normalized_tag)
        VALUES (@userId, @relativeId, 'LIKE', @tagText, @normTag);
      `);
    }

    for (const taboo of sealed.answers.tabooTags || []) {
      const cleanTaboo = canonicalizeTag(taboo);
      const tagReq = tx.request();
      tagReq.input("userId", sql.VarChar(36), userId);
      tagReq.input("relativeId", sql.UniqueIdentifier, relativeId);
      tagReq.input("tagText", sql.NVarChar(128), `#${cleanTaboo}`);
      tagReq.input("normTag", sql.NVarChar(128), cleanTaboo);
      await tagReq.query(`
        INSERT dbo.RelativeTags (user_id, relative_id, tag_type, tag_text, normalized_tag)
        VALUES (@userId, @relativeId, 'TABOO', @tagText, @normTag);
      `);
    }

    // 6. Create Events if birthday or anniversary provided
    const createdEventIds: string[] = [];

    if (relBirthday && relBirthday.calendar === "SOLAR") {
      const bdayEvtReq = tx.request();
      bdayEvtReq.input("userId", sql.VarChar(36), userId);
      bdayEvtReq.input("title", sql.NVarChar(255), `Sinh nhật ${recipientDisplayName}`);
      bdayEvtReq.input("sMonth", sql.TinyInt, relBirthday.month);
      bdayEvtReq.input("sDay", sql.TinyInt, relBirthday.day);
      const bdayRes = await bdayEvtReq.query(`
        INSERT dbo.SchedulesEvents (user_id, title, event_type, recurrence_type, solar_month, solar_day, is_active)
        OUTPUT INSERTED.event_id
        VALUES (@userId, @title, 'BIRTHDAY', 'SOLAR_ANNUAL', @sMonth, @sDay, 1);
      `);
      const bdayEventId = bdayRes.recordset[0].event_id;
      createdEventIds.push(bdayEventId);

      await tx.request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, bdayEventId)
        .input("relativeId", sql.UniqueIdentifier, relativeId)
        .query(`
          INSERT dbo.EventParticipants (event_id, user_id, relative_id)
          VALUES (@eventId, @userId, @relativeId);
        `);
    }

    const anniversary = input.anniversary || sealed.answers.anniversary;
    if (anniversary && anniversary.calendar === "SOLAR") {
      const annEvtReq = tx.request();
      annEvtReq.input("userId", sql.VarChar(36), userId);
      annEvtReq.input("title", sql.NVarChar(255), `Kỷ niệm ngày yêu cùng ${recipientDisplayName}`);
      annEvtReq.input("sMonth", sql.TinyInt, anniversary.month);
      annEvtReq.input("sDay", sql.TinyInt, anniversary.day);
      const annRes = await annEvtReq.query(`
        INSERT dbo.SchedulesEvents (user_id, title, event_type, recurrence_type, solar_month, solar_day, is_active)
        OUTPUT INSERTED.event_id
        VALUES (@userId, @title, 'ANNIVERSARY', 'SOLAR_ANNUAL', @sMonth, @sDay, 1);
      `);
      const annEventId = annRes.recordset[0].event_id;
      createdEventIds.push(annEventId);

      await tx.request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, annEventId)
        .input("relativeId", sql.UniqueIdentifier, relativeId)
        .query(`
          INSERT dbo.EventParticipants (event_id, user_id, relative_id)
          VALUES (@eventId, @userId, @relativeId);
        `);
    }

    // 7. Execute dbo.ActivatePublicQuizClaim to activate user if PENDING_CONSENT
    const actReq = tx.request();
    actReq.input("user_id", sql.VarChar(36), userId);
    actReq.input("policy_version", sql.VarChar(64), policyVersion);
    await actReq.query(`
      EXEC dbo.ActivatePublicQuizClaim @user_id=@user_id, @policy_version=@policy_version;
    `);

    // 8. Record claim receipt for idempotency
    const receiptEvidence = JSON.stringify({
      receiptKey: claimReceiptKey,
      relativeId,
      eventIds: createdEventIds,
      appliedChoices: {
        serviceReminders: true,
        affiliateEmail: affMail,
        affiliatePersonalization: affPers,
      },
    });

    await tx.request()
      .input("userId", sql.VarChar(36), userId)
      .input("purpose", sql.VarChar(64), "PUBLIC_QUIZ_CLAIM_RECEIPT")
      .input("policyVersion", sql.VarChar(64), policyVersion)
      .input("evidence", sql.NVarChar(1000), receiptEvidence)
      .query(`
        INSERT dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at, evidence_minimal)
        VALUES (@userId, @purpose, @policyVersion, 'GRANTED', SYSUTCDATETIME(), @evidence);
      `);

    // Reset session context
    await tx.request().query("EXEC sys.sp_set_session_context @key=N'user_id', @value=NULL;");

    await tx.commit();

    return {
      relativeId,
      eventIds: createdEventIds,
      accountStatus: "ACTIVE",
      idempotent: false,
      appliedChoices: {
        serviceReminders: true,
        affiliateEmail: affMail,
        affiliatePersonalization: affPers,
      },
      reminderDeliveryStatus: "ACTIVE",
      nextPath: "/home",
    };
  } catch (err: any) {
    await tx.rollback().catch(() => undefined);
    throw err;
  }
}
