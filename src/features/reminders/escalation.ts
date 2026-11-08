import sql from "mssql";
import { withUserContext } from "../../server/db/tenant.ts";
import { nextOccurrence, toVnDateString } from "../calendar/occurrence.ts";
import type { EventDate } from "../calendar/types.ts";
import { buildQuickGreetingSnippet } from "../greetings/generator.ts";
import type {
  EscalationBannerEvent,
  EscalationCandidateGift,
  EscalationGiftStatus,
  EscalationIdeaGift,
  EscalationResponse,
  EscalationStage,
  EscalationStageCode,
} from "./escalation-types.ts";

function parseVnDateToUtc(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00+07:00`).getTime();
}

function calculateDaysDifference(targetDateStr: string, baseDateStr: string): number {
  const targetMs = parseVnDateToUtc(targetDateStr);
  const baseMs = parseVnDateToUtc(baseDateStr);
  return Math.round((targetMs - baseMs) / (24 * 60 * 60 * 1000));
}

const READY_GIFT_STATUSES = new Set([
  "ORDERED",
  "PREPARING",
  "READY",
  "PURCHASED",
  "GIFTED",
  "GIVEN",
  "DELIVERED",
]);

export async function getEscalationReminders(
  userId: string,
  options?: { maxDays?: number; includeReadyAt7d?: boolean }
): Promise<EscalationResponse> {
  const maxDays = Math.min(30, Math.max(1, Number(options?.maxDays) || 14));
  const includeReadyAt7d = Boolean(options?.includeReadyAt7d);

  return withUserContext(userId, async (tx) => {
    const now = new Date();
    const todayVn = toVnDateString(now);
    const cycleYear = Number.parseInt(todayVn.slice(0, 4), 10);

    // 1. Fetch active seasonal campaigns
    const campRes = await tx.request().query(`
      SELECT campaign_id, title, occasion_code, boost_score, boost_weight, gift_ids_json, target_groups_json
      FROM dbo.CatalogSeasonalCampaigns
      WHERE is_active = 1
    `);
    const campaigns = campRes.recordset.map((r: any) => {
      let giftIds: string[] = [];
      try {
        giftIds = Array.isArray(r.gift_ids_json) ? r.gift_ids_json : JSON.parse(r.gift_ids_json || "[]");
      } catch {
        giftIds = [];
      }
      return {
        campaignId: r.campaign_id,
        title: r.title,
        occasionCode: r.occasion_code,
        boostScore: r.boost_score,
        boostWeight: r.boost_weight,
        giftIds: new Set(giftIds.map((id) => String(id).toLowerCase())),
      };
    });

    // 2. Fetch scheduled events with participants
    const eventsRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .query(`
        SELECT
          e.event_id,
          e.title,
          e.event_type,
          e.recurrence_type,
          CONVERT(varchar(10), e.event_date_solar, 23) AS event_date_solar,
          e.solar_month,
          e.solar_day,
          e.lunar_month,
          e.lunar_day,
          e.lunar_is_leap_month,
          p.relative_id,
          r.full_name,
          r.nickname,
          r.relationship_group,
          r.closeness_score,
          r.sender_pronoun,
          r.receiver_pronoun
        FROM dbo.SchedulesEvents e
        LEFT JOIN dbo.EventParticipants p
          ON p.user_id = e.user_id AND p.event_id = e.event_id
        LEFT JOIN dbo.Relatives r
          ON r.user_id = p.user_id AND r.relative_id = p.relative_id AND r.is_hidden = 0
        WHERE e.user_id = @userId AND e.is_active = 1
      `);

    // 3. Fetch direct birthdays from Relatives
    const birthdaysRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .query(`
        SELECT
          r.relative_id,
          r.full_name,
          r.nickname,
          r.relationship_group,
          r.closeness_score,
          r.sender_pronoun,
          r.receiver_pronoun,
          r.birthday_calendar,
          r.solar_month,
          r.solar_day,
          r.lunar_month,
          r.lunar_day,
          r.lunar_is_leap_month
        FROM dbo.Relatives r
        WHERE r.user_id = @userId AND r.is_hidden = 0 AND r.birthday_calendar IS NOT NULL
      `);

    // Normalize candidates
    interface RawCandidate {
      eventId: string;
      title: string;
      occasion: string;
      eventDate: EventDate;
      relative: {
        relativeId: string;
        fullName: string;
        nickname: string | null;
        relationshipGroup: string;
        closenessScore: number;
        senderPronoun: string | null;
        receiverPronoun: string | null;
      };
      occasionKey: string;
    }

    const rawCandidates: RawCandidate[] = [];
    const seenEventKeys = new Set<string>();

    for (const row of eventsRes.recordset) {
      if (!row.relative_id) continue;
      let eventDate: EventDate | null = null;
      if (row.recurrence_type === "ONE_TIME" && row.event_date_solar) {
        eventDate = { recurrenceType: "ONE_TIME", solarDate: row.event_date_solar };
      } else if (row.recurrence_type === "SOLAR_ANNUAL" && row.solar_month && row.solar_day) {
        eventDate = {
          recurrenceType: "SOLAR_ANNUAL",
          solarMonth: row.solar_month,
          solarDay: row.solar_day,
        };
      } else if (row.recurrence_type === "LUNAR_ANNUAL" && row.lunar_month && row.lunar_day) {
        eventDate = {
          recurrenceType: "LUNAR_ANNUAL",
          lunarMonth: row.lunar_month,
          lunarDay: row.lunar_day,
          lunarIsLeapMonth: Boolean(row.lunar_is_leap_month),
        };
      }
      if (!eventDate) continue;

      const dedupeKey = `${row.relative_id}_${row.event_id}`;
      seenEventKeys.add(dedupeKey);

      rawCandidates.push({
        eventId: row.event_id,
        title: row.title || row.event_type || "Sự kiện",
        occasion: row.event_type || row.title || "Dịp kỷ niệm",
        eventDate,
        relative: {
          relativeId: row.relative_id,
          fullName: row.full_name || "Người thân",
          nickname: row.nickname,
          relationshipGroup: row.relationship_group || "Người thân",
          closenessScore: row.closeness_score ?? 3,
          senderPronoun: row.sender_pronoun,
          receiverPronoun: row.receiver_pronoun,
        },
        occasionKey: row.event_id,
      });
    }

    for (const row of birthdaysRes.recordset) {
      const birthdayKey = `BIRTHDAY_${row.relative_id}`;
      if (seenEventKeys.has(`${row.relative_id}_birthday`)) continue;

      let eventDate: EventDate | null = null;
      if (row.birthday_calendar === "SOLAR" && row.solar_month && row.solar_day) {
        eventDate = {
          recurrenceType: "SOLAR_ANNUAL",
          solarMonth: row.solar_month,
          solarDay: row.solar_day,
        };
      } else if (row.birthday_calendar === "LUNAR" && row.lunar_month && row.lunar_day) {
        eventDate = {
          recurrenceType: "LUNAR_ANNUAL",
          lunarMonth: row.lunar_month,
          lunarDay: row.lunar_day,
          lunarIsLeapMonth: Boolean(row.lunar_is_leap_month),
        };
      }
      if (!eventDate) continue;

      const name = row.nickname || row.full_name;
      rawCandidates.push({
        eventId: row.relative_id, // Virtual eventId
        title: `Sinh nhật ${name}`,
        occasion: "Sinh nhật",
        eventDate,
        relative: {
          relativeId: row.relative_id,
          fullName: row.full_name,
          nickname: row.nickname,
          relationshipGroup: row.relationship_group || "Người thân",
          closenessScore: row.closeness_score ?? 3,
          senderPronoun: row.sender_pronoun,
          receiverPronoun: row.receiver_pronoun,
        },
        occasionKey: birthdayKey,
      });
    }

    // 4. Evaluate occurrences and stage
    interface EvaluatedCandidate extends RawCandidate {
      occurrenceDateStr: string;
      daysUntil: number;
      stageCode: EscalationStageCode;
      stage: EscalationStage;
    }

    const evaluated: EvaluatedCandidate[] = [];

    for (const c of rawCandidates) {
      try {
        const occ = nextOccurrence(c.eventDate, now);
        if (!occ) continue;
        const days = calculateDaysDifference(occ.date, todayVn);
        if (days >= 0 && days <= maxDays) {
          let stageCode: EscalationStageCode = "STAGE_14D";
          let stage: EscalationStage = "EARLY_14_DAYS";
          if (days <= 1) {
            stageCode = "STAGE_1D";
            stage = "LAST_1_DAY";
          } else if (days <= 7) {
            stageCode = "STAGE_7D";
            stage = "MID_7_DAYS";
          } else {
            stageCode = "STAGE_14D";
            stage = "EARLY_14_DAYS";
          }
          evaluated.push({
            ...c,
            occurrenceDateStr: occ.date,
            daysUntil: days,
            stageCode,
            stage,
          });
        }
      } catch {
        // ignore recurrence evaluation errors
      }
    }

    // Sort evaluated items: nearest days first
    evaluated.sort((a, b) => a.daysUntil - b.daysUntil);

    const bannerItems: EscalationBannerEvent[] = [];

    for (const ev of evaluated) {
      const rel = ev.relative;
      const relGroup = rel.relationshipGroup || "Chung";

      // Query gift status for this relative
      const deliveriesRes = await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("relativeId", sql.UniqueIdentifier, rel.relativeId)
        .query(`
          SELECT TOP 10
            d.delivery_id,
            d.gift_id,
            d.status,
            i.gift_name_snapshot,
            i.notes
          FROM dbo.GiftDeliveries d
          JOIN dbo.GiftItems i
            ON i.user_id = d.user_id AND i.gift_id = d.gift_id
          WHERE d.user_id = @userId AND d.relative_id = @relativeId AND d.is_archived = 0
          ORDER BY d.created_at DESC
        `);

      const userGiftsRes = await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("relativeId", sql.UniqueIdentifier, rel.relativeId)
        .query(`
          SELECT TOP 10
            gift_id,
            gift_status,
            gift_name_snapshot
          FROM dbo.UserGifts
          WHERE user_id = @userId AND relative_id = @relativeId
          ORDER BY created_at DESC
        `);

      let hasPurchasedOrReady = false;
      let activeGiftTitle: string | null = null;
      const ideaGifts: EscalationIdeaGift[] = [];

      for (const row of deliveriesRes.recordset) {
        const st = (row.status || "").toUpperCase();
        if (READY_GIFT_STATUSES.has(st)) {
          hasPurchasedOrReady = true;
          activeGiftTitle = activeGiftTitle || row.gift_name_snapshot;
        } else if (st === "IDEA") {
          ideaGifts.push({
            giftId: row.gift_id,
            itemId: row.gift_id,
            title: row.gift_name_snapshot,
            status: "IDEA",
            source: "GiftDeliveries",
          });
        }
      }

      for (const row of userGiftsRes.recordset) {
        const st = (row.gift_status || "").toUpperCase();
        if (READY_GIFT_STATUSES.has(st)) {
          hasPurchasedOrReady = true;
          activeGiftTitle = activeGiftTitle || row.gift_name_snapshot;
        } else if (st === "IDEA") {
          ideaGifts.push({
            giftId: row.gift_id,
            itemId: row.gift_id,
            title: row.gift_name_snapshot,
            status: "IDEA",
            source: "UserGifts",
          });
        }
      }

      let giftStatus: EscalationGiftStatus = "NONE";
      if (hasPurchasedOrReady) {
        giftStatus = "PURCHASED";
      } else if (ideaGifts.length > 0) {
        giftStatus = "IDEA";
      }

      let deliveryState = "ACTIVE";
      let requiresAction = true;

      if (ev.stageCode === "STAGE_7D") {
        if (hasPurchasedOrReady) {
          requiresAction = false;
          deliveryState = "SKIPPED_GIFT_READY";
        } else {
          requiresAction = true;
          deliveryState = "ACTIVE";
        }
      }

      // Fetch Candidate Gifts if in STAGE_14D (or always provide for banner drawer)
      let candidateGifts: EscalationCandidateGift[] = [];
      if (ev.stageCode === "STAGE_14D" || giftStatus === "NONE") {
        const giftRes = await tx
          .request()
          .input("relGroup", sql.NVarChar(64), relGroup)
          .query(`
            SELECT TOP 6
              g.catalog_item_id,
              g.title,
              g.image_url,
              g.platform,
              g.provider,
              g.price_estimate_vnd,
              g.price_range,
              g.click_count,
              CASE
                WHEN grp.relationship_group = @relGroup THEN 30
                WHEN grp.relationship_group = N'Chung' THEN 18
                ELSE 10
              END AS group_score
            FROM dbo.CatalogGifts g
            LEFT JOIN dbo.CatalogGiftGroups grp
              ON grp.catalog_item_id = g.catalog_item_id
            WHERE g.is_active = 1
              AND g.link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
              AND (grp.relationship_group = @relGroup OR grp.relationship_group = N'Chung' OR grp.relationship_group IS NULL)
            ORDER BY group_score DESC, g.click_count DESC, g.created_at DESC
          `);

        let giftRows = giftRes.recordset;
        // Fallback to any active healthy if < 3
        if (giftRows.length < 3) {
          const fallbackRes = await tx.request().query(`
            SELECT TOP 3
              g.catalog_item_id,
              g.title,
              g.image_url,
              g.platform,
              g.provider,
              g.price_estimate_vnd,
              g.price_range
            FROM dbo.CatalogGifts g
            WHERE g.is_active = 1
              AND g.link_health_status NOT IN ('OUT_OF_STOCK', 'LINK_BROKEN')
            ORDER BY g.click_count DESC, g.created_at DESC
          `);
          const existingIds = new Set(giftRows.map((r: any) => r.catalog_item_id));
          for (const fb of fallbackRes.recordset) {
            if (!existingIds.has(fb.catalog_item_id) && giftRows.length < 3) {
              giftRows.push(fb);
            }
          }
        }

        candidateGifts = giftRows.slice(0, 3).map((g: any) => {
          const idLower = String(g.catalog_item_id).toLowerCase();
          const matchedCampaign = campaigns.find((c) => c.giftIds.has(idLower));
          return {
            id: g.catalog_item_id,
            catalogItemId: g.catalog_item_id,
            title: g.title,
            priceVnd: g.price_estimate_vnd ?? null,
            priceRange: g.price_range ?? null,
            imageUrl: g.image_url ?? null,
            affiliateUrl: `/go/${g.catalog_item_id}`,
            platform: g.platform || "SHOPEE",
            provider: g.provider || "Shopee Mall",
            isOfficial: true,
            campaignBadge: matchedCampaign
              ? {
                  campaignId: matchedCampaign.campaignId,
                  title: matchedCampaign.title,
                  occasionCode: matchedCampaign.occasionCode,
                  boostScore: matchedCampaign.boostScore,
                  boostWeight: matchedCampaign.boostWeight,
                }
              : null,
          };
        });
      }

      // Quick greeting snippet for STAGE_1D
      let quickGreetingSnippet: string | null = null;
      if (ev.stageCode === "STAGE_1D") {
        quickGreetingSnippet = buildQuickGreetingSnippet({
          fullName: rel.fullName,
          nickname: rel.nickname,
          relationshipGroup: rel.relationshipGroup,
          senderPronoun: rel.senderPronoun,
          receiverPronoun: rel.receiverPronoun,
          occasion: ev.occasion,
        });
      }

      // 5. Idempotent Upsert into dbo.ReminderStageLogs
      const stageLogRes = await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("relativeId", sql.UniqueIdentifier, rel.relativeId)
        .input("eventId", sql.UniqueIdentifier, ev.eventId && ev.eventId !== rel.relativeId ? ev.eventId : null)
        .input("occasionKey", sql.NVarChar(128), ev.occasionKey)
        .input("cycleYear", sql.SmallInt, cycleYear)
        .input("stageCode", sql.VarChar(16), ev.stageCode)
        .input("deliveryState", sql.VarChar(24), deliveryState)
        .query(`
          MERGE dbo.ReminderStageLogs WITH (HOLDLOCK) AS target
          USING (
            SELECT
              @userId AS user_id,
              @relativeId AS relative_id,
              @occasionKey AS occasion_key,
              @cycleYear AS cycle_year,
              @stageCode AS stage_code
          ) AS src
          ON target.user_id = src.user_id
             AND target.relative_id = src.relative_id
             AND target.occasion_key = src.occasion_key
             AND target.cycle_year = src.cycle_year
             AND target.stage_code = src.stage_code
          WHEN MATCHED THEN
            UPDATE SET delivery_state = @deliveryState, updated_at = SYSUTCDATETIME()
          WHEN NOT MATCHED THEN
            INSERT (
              user_id, relative_id, event_id, occasion_key,
              cycle_year, stage_code, delivery_state, created_at, updated_at
            )
            VALUES (
              src.user_id, src.relative_id, @eventId, src.occasion_key,
              src.cycle_year, src.stage_code, @deliveryState, SYSUTCDATETIME(), SYSUTCDATETIME()
            );

          SELECT stage_log_id
          FROM dbo.ReminderStageLogs
          WHERE user_id = @userId
            AND relative_id = @relativeId
            AND occasion_key = @occasionKey
            AND cycle_year = @cycleYear
            AND stage_code = @stageCode;
        `);

      const stageLogId = stageLogRes.recordset[0]?.stage_log_id;

      // Filter at STAGE_7D if gift ready and !includeReadyAt7d
      if (ev.stageCode === "STAGE_7D" && hasPurchasedOrReady && !includeReadyAt7d) {
        continue;
      }

      bannerItems.push({
        stageLogId,
        eventId: ev.eventId,
        title: ev.title,
        occasion: ev.occasion,
        eventDate: ev.occurrenceDateStr,
        daysUntil: ev.daysUntil,
        daysLeft: ev.daysUntil,
        stageCode: ev.stageCode,
        stage: ev.stage,
        requiresAction,
        relative: {
          id: rel.relativeId,
          relativeId: rel.relativeId,
          name: rel.nickname || rel.fullName,
          relationshipType: rel.relationshipGroup || "Người thân",
        },
        giftStatus,
        activeGiftTitle,
        ideaGifts,
        candidateGifts,
        quickGreetingSnippet,
      });
    }

    return {
      evaluatedAt: new Date().toISOString(),
      items: bannerItems,
    };
  });
}
