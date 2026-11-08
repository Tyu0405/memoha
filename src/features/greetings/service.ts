import { randomUUID } from "node:crypto";
import sql from "mssql";
import { withUserContext } from "../../server/db/tenant.ts";
import {
  buildContextChips,
  generateDeterministicGreetings,
  inferPronouns,
  isValidGreetingTone,
} from "./generator.ts";
import type {
  GenerateGreetingRequest,
  GenerateGreetingResponse,
  GreetingTone,
} from "./types.ts";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class GreetingError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "GreetingError";
    this.statusCode = statusCode;
  }
}

export async function generateGreetingAssistant(
  userId: string,
  input: GenerateGreetingRequest
): Promise<GenerateGreetingResponse> {
  const relativeId = input.relativeId?.trim();
  if (!relativeId || !UUID_REGEX.test(relativeId)) {
    throw new GreetingError("relativeId không hợp lệ (yêu cầu định dạng UUID)", 400);
  }

  if (input.eventId && !UUID_REGEX.test(input.eventId.trim())) {
    throw new GreetingError("eventId không hợp lệ (yêu cầu định dạng UUID)", 400);
  }

  if (input.tone && !isValidGreetingTone(input.tone)) {
    throw new GreetingError("tone không hợp lệ (hỗ trợ WARM, FORMAL, HUMOROUS)", 400);
  }

  if (input.customContext && input.customContext.trim().length > 200) {
    throw new GreetingError("customContext không được vượt quá 200 ký tự", 400);
  }

  return withUserContext(userId, async (tx) => {
    // 1. Fetch relative profile
    const relRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .query(`
        SELECT TOP 1
          relative_id,
          full_name,
          nickname,
          relationship_group,
          closeness_score,
          sender_pronoun,
          receiver_pronoun,
          preferences_summary,
          private_note,
          is_hidden
        FROM dbo.Relatives WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @userId AND relative_id = @relativeId
      `);

    const relRow = relRes.recordset[0];
    if (!relRow || relRow.is_hidden) {
      throw new GreetingError("Người thân không tồn tại hoặc đã bị ẩn", 404);
    }

    // 2. Fetch tags (LIKE)
    const tagRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .query(`
        SELECT tag_text, normalized_tag
        FROM dbo.RelativeTags
        WHERE user_id = @userId AND relative_id = @relativeId AND tag_type = 'LIKE'
        ORDER BY created_at ASC
      `);
    const hobbies = tagRes.recordset
      .map((r: { tag_text?: string; normalized_tag?: string }) => (r.tag_text || r.normalized_tag || "").replace(/^#/, "").trim())
      .filter(Boolean);

    // 3. Fetch up to 3 recent interactions
    const interRes = await tx
      .request()
      .input("userId", sql.VarChar(36), userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .query(`
        SELECT TOP 3
          n.interaction_id,
          n.note,
          n.interaction_type,
          n.occurred_at_utc
        FROM dbo.InteractionNotes n
        JOIN dbo.InteractionParticipants p
          ON p.user_id = n.user_id AND p.interaction_id = n.interaction_id
        WHERE n.user_id = @userId AND p.relative_id = @relativeId
        ORDER BY n.occurred_at_utc DESC
      `);
    const interactions = interRes.recordset;
    const latestInteraction = interactions[0];

    // 4. Fetch event if provided
    let eventTitle: string | null = null;
    let eventType: string | null = null;
    if (input.eventId) {
      const eventRes = await tx
        .request()
        .input("userId", sql.VarChar(36), userId)
        .input("eventId", sql.UniqueIdentifier, input.eventId.trim())
        .query(`
          SELECT title, event_type
          FROM dbo.SchedulesEvents
          WHERE user_id = @userId AND event_id = @eventId
        `);
      if (eventRes.recordset[0]) {
        eventTitle = eventRes.recordset[0].title;
        eventType = eventRes.recordset[0].event_type;
      }
    }

    const occasion =
      input.occasion?.trim() ||
      eventTitle?.trim() ||
      eventType?.trim() ||
      "Dịp kỷ niệm đặc biệt";

    // 5. Infer Pronouns
    const inferred = inferPronouns({
      fullName: relRow.full_name,
      nickname: relRow.nickname,
      relationshipGroup: relRow.relationship_group,
      senderPronoun: relRow.sender_pronoun,
      receiverPronoun: relRow.receiver_pronoun,
      customPronouns: input.customPronouns,
    });

    const targetTone: GreetingTone =
      input.tone && isValidGreetingTone(input.tone)
        ? input.tone
        : inferred.defaultTone;

    // 6. Build Context Chips
    const contextChips = buildContextChips({
      senderPronoun: inferred.senderPronoun,
      receiverPronoun: inferred.receiverPronoun,
      closenessScore: relRow.closeness_score ?? 3,
      latestInteractionNote: latestInteraction ? latestInteraction.note : null,
      latestInteractionId: latestInteraction ? latestInteraction.interaction_id : null,
      hobbies,
      disabledTypes: input.disabledChipTypes,
    });

    // 7. Generate 3 Variants (Deterministic Curated Fallback Engine)
    const variants = generateDeterministicGreetings({
      fullName: relRow.full_name,
      nickname: relRow.nickname,
      relationshipGroup: relRow.relationship_group,
      senderPronoun: inferred.senderPronoun,
      receiverPronoun: inferred.receiverPronoun,
      closenessScore: relRow.closeness_score ?? 3,
      occasion,
      tone: targetTone,
      customContext: input.customContext,
      latestInteractionNote: latestInteraction ? latestInteraction.note : null,
      hobbies,
      disabledChipTypes: input.disabledChipTypes,
    });

    // 8. Handle saveAsInteraction (Idempotency 60s EC-1.3)
    let savedInteraction: GenerateGreetingResponse["savedInteraction"] = null;
    if (input.saveAsInteraction) {
      const contentToSave = (
        input.selectedContentToSave?.trim() ||
        variants[0]?.content ||
        ""
      ).trim();

      if (contentToSave.length >= 2) {
        // Check duplicate within 60s
        const dupRes = await tx
          .request()
          .input("userId", sql.VarChar(36), userId)
          .input("relativeId", sql.UniqueIdentifier, relativeId)
          .input("note", sql.NVarChar(2000), contentToSave)
          .query(`
            SELECT TOP 1
              n.interaction_id,
              n.event_id,
              n.interaction_type,
              n.note,
              n.occurred_at_utc
            FROM dbo.InteractionNotes n
            WHERE n.user_id = @userId
              AND n.relative_id = @relativeId
              AND n.note = @note
              AND n.occurred_at_utc >= DATEADD(second, -60, SYSUTCDATETIME())
            ORDER BY n.occurred_at_utc DESC
          `);

        if (dupRes.recordset[0]) {
          const dup = dupRes.recordset[0];
          savedInteraction = {
            interactionId: dup.interaction_id,
            relativeId,
            eventId: dup.event_id || null,
            interactionType: dup.interaction_type || "Lời chúc",
            note: dup.note,
            occurredAtUtc: new Date(dup.occurred_at_utc).toISOString(),
            deduplicated: true,
          };
        } else {
          const newInteractionId = randomUUID();
          await tx
            .request()
            .input("interactionId", sql.UniqueIdentifier, newInteractionId)
            .input("userId", sql.VarChar(36), userId)
            .input("relativeId", sql.UniqueIdentifier, relativeId)
            .input("eventId", sql.UniqueIdentifier, input.eventId ? input.eventId.trim() : null)
            .input("note", sql.NVarChar(2000), contentToSave)
            .query(`
              INSERT INTO dbo.InteractionNotes (
                interaction_id,
                user_id,
                relative_id,
                event_id,
                interaction_type,
                occurred_at_utc,
                note,
                created_at
              ) VALUES (
                @interactionId,
                @userId,
                @relativeId,
                @eventId,
                N'Lời chúc',
                SYSUTCDATETIME(),
                @note,
                SYSUTCDATETIME()
              );

              INSERT INTO dbo.InteractionParticipants (
                user_id,
                interaction_id,
                relative_id,
                created_at
              ) VALUES (
                @userId,
                @interactionId,
                @relativeId,
                SYSUTCDATETIME()
              );
            `);

          savedInteraction = {
            interactionId: newInteractionId,
            relativeId,
            eventId: input.eventId ? input.eventId.trim() : null,
            interactionType: "Lời chúc",
            note: contentToSave,
            occurredAtUtc: new Date().toISOString(),
            deduplicated: false,
          };
        }
      }
    }

    return {
      relative: {
        relativeId: relRow.relative_id,
        fullName: relRow.full_name,
        nickname: relRow.nickname,
        relationshipGroup: relRow.relationship_group,
        closenessScore: relRow.closeness_score ?? 3,
        senderPronoun: inferred.senderPronoun,
        receiverPronoun: inferred.receiverPronoun,
      },
      occasion,
      tone: targetTone,
      contextChips,
      variants,
      savedInteraction,
    };
  });
}
