import sql from "mssql";
import { getReminderStatus } from "../reminders/planner.ts";
import { exportTables, type ExportTable } from "./export-types.ts";

export interface ExportProfile { id: string; name: string; email: string; image: string | null; createdAt: Date; }
export { exportTables } from "./export-types.ts";
export type { ExportTable } from "./export-types.ts";

const maxRows = 10_000;
const encoder = new TextEncoder();
const queries: Partial<Record<ExportTable, string>> = {
  settings: "SELECT TOP (10001) service_reminders_enabled,affiliate_personalization_enabled,affiliate_email_enabled,onboarding_tour_status,onboarding_tour_updated_at,updated_at FROM dbo.UserSettings WHERE user_id=@userId ORDER BY user_id",
  consents: "SELECT TOP (10001) purpose,policy_version,status,captured_at,withdrawn_at,evidence_minimal FROM dbo.ConsentRecords WHERE user_id=@userId ORDER BY captured_at,consent_id",
  relationshipGroups: "SELECT TOP (10001) group_id,name,system_code,created_at,updated_at FROM dbo.RelationshipGroups WHERE user_id=@userId ORDER BY created_at,group_id",
  relatives: "SELECT TOP (10001) relative_id,full_name,nickname,relationship_group,private_note,introduced_by_note,birthday_calendar,solar_year,solar_month,solar_day,lunar_day,lunar_month,lunar_is_leap_month,last_contact_at,is_hidden,deleted_at,closeness_score,sender_pronoun,receiver_pronoun,preferences_summary,quiz_age_group,quiz_lifestyle,quiz_budget_range,quiz_nearest_occasion,quiz_completed_at,created_at,updated_at FROM dbo.Relatives WHERE user_id=@userId ORDER BY created_at,relative_id",
  relativeTags: "SELECT TOP (10001) tag_id,relative_id,tag_type,tag_text,normalized_tag,created_at FROM dbo.RelativeTags WHERE user_id=@userId ORDER BY created_at,tag_id",
  interactions: "SELECT TOP (10001) interaction_id,relative_id,event_id,interaction_type,occurred_at_utc,note,place_source_kind,place_source_id,place_name_snapshot,place_address_snapshot,place_city_snapshot,place_snapshot_at,created_at FROM dbo.InteractionNotes WHERE user_id=@userId ORDER BY occurred_at_utc,interaction_id",
  eventTypes: "SELECT TOP (10001) event_type_id,display_name,seed_code,created_at,updated_at FROM dbo.UserEventTypes WHERE user_id=@userId ORDER BY created_at,event_type_id",
  events: "SELECT TOP (10001) event_id,title,event_type,recurrence_type,event_date_solar,solar_month,solar_day,lunar_month,lunar_day,lunar_is_leap_month,location,place_source_kind,place_source_id,place_name_snapshot,place_address_snapshot,place_city_snapshot,place_snapshot_at,is_active,created_at,updated_at FROM dbo.SchedulesEvents WHERE user_id=@userId ORDER BY created_at,event_id",
  eventParticipants: "SELECT TOP (10001) event_id,relative_id,created_at FROM dbo.EventParticipants WHERE user_id=@userId ORDER BY created_at,event_id,relative_id",
  eventCompletions: "SELECT TOP (10001) completion_id,event_id,occurrence_date,completed_at_utc FROM dbo.EventCompletions WHERE user_id=@userId ORDER BY completed_at_utc,completion_id",
  gifts: "SELECT TOP (10001) gift_id,relative_id,event_id,catalog_item_id,gift_name_snapshot,gift_status,target_occasion,direct_product_url,given_at,reaction_note,created_at,updated_at FROM dbo.UserGifts WHERE user_id=@userId ORDER BY created_at,gift_id",
  giftItems: "SELECT TOP (10001) gift_id,catalog_item_id,gift_name_snapshot,direct_product_url,target_occasion,notes,category_snapshot,is_archived,archived_at,created_at,updated_at FROM dbo.GiftItems WHERE user_id=@userId ORDER BY created_at,gift_id",
  giftDeliveries: "SELECT TOP (10001) delivery_id,gift_id,relative_id,recipient_name_snapshot,status,given_at,reaction,reaction_note,legacy_import,is_archived,archived_at,created_at,updated_at FROM dbo.GiftDeliveries WHERE user_id=@userId ORDER BY created_at,delivery_id",
  giftDeliveryEvents: "SELECT TOP (10001) delivery_id,relative_id,event_id,created_at FROM dbo.GiftDeliveryEvents WHERE user_id=@userId ORDER BY delivery_id,event_id",
  giftFollowups: "SELECT TOP (10001) delivery_id,event_id,occurrence_date,snooze_until,resolved_at,created_at,updated_at FROM dbo.GiftFollowups WHERE user_id=@userId ORDER BY created_at,followup_id",
  dateJourneys: "SELECT TOP (10001) journey_id,title,journey_date,status,star_theme,takeaway_notes,canvas_x,canvas_y,created_at,updated_at FROM dbo.DateJourneys WHERE user_id=@userId ORDER BY created_at,journey_id",
  journeyStops: "SELECT TOP (10001) stop_id,journey_id,order_index,time_slot,specific_time,location_name,location_address,expense_amount,expense_currency,paid_by_type,paid_by_relative_id,paid_by_name_snapshot,payer_label,expense_note,stop_notes,created_at,updated_at FROM dbo.JourneyStops WHERE user_id=@userId ORDER BY created_at,stop_id",
  journeyStopParticipants: "SELECT TOP (10001) participant_id,stop_id,relative_id,relative_name_snapshot,participant_role,created_at FROM dbo.JourneyStopParticipants WHERE user_id=@userId ORDER BY created_at,participant_id",
  journeyStopGifts: "SELECT TOP (10001) gift_link_id,stop_id,delivery_id,created_at FROM dbo.JourneyStopGifts WHERE user_id=@userId ORDER BY created_at,gift_link_id",
  journeyStopMedia: "SELECT TOP (10001) media_id,stop_id,media_kind,mime_type,file_name,thumbnail_file_name,size_bytes,duration_seconds,caption,sort_order,state,staged_expires_at,created_at,updated_at FROM dbo.JourneyStopMedia WHERE user_id=@userId ORDER BY created_at,media_id",
  relativeWishlistLinks: "SELECT TOP (10001) wishlist_id,relative_id,sender_display_name,recipient_display_name,occasion_label,candidate_item_ids_json,selected_item_ids_json,guest_note,status,expires_at,responded_at,guest_consent_at,guest_consent_policy_version,created_at,updated_at FROM dbo.RelativeWishlistLinks WHERE user_id=@userId ORDER BY created_at,wishlist_id",
  reminderStageLogs: "SELECT TOP (10001) stage_log_id,relative_id,event_id,occasion_key,cycle_year,stage_code,delivery_state,payload_snapshot_json,created_at,updated_at FROM dbo.ReminderStageLogs WHERE user_id=@userId ORDER BY created_at,stage_log_id",
  userPlaces: "SELECT TOP (10001) user_place_id,title,category,city,district,address,price_band,avg_price_vnd,favorite_dishes,vibe_tags,taboo_tags,private_notes,public_story_markdown,author_alias,image_url,map_url,share_status,published_catalog_place_id,third_party_consent_attested,review_reason,reviewed_at,created_at,updated_at FROM dbo.UserPlaces WHERE user_id=@userId ORDER BY created_at,user_place_id",
  eventOccurrencePlaces: "SELECT TOP (10001) event_id,occurrence_date,place_source_kind,place_source_id,place_name_snapshot,place_address_snapshot,place_city_snapshot,place_snapshot_at,created_at,updated_at FROM dbo.EventOccurrencePlaces WHERE user_id=@userId ORDER BY created_at,event_id,occurrence_date",
};

export async function exportProfile(pool: sql.ConnectionPool, userId: string): Promise<ExportProfile | null> {
  const result = await pool.request().input("userId", userId).query<ExportProfile>(
    "SELECT id,name,email,image,createdAt FROM dbo.[user] WHERE id=@userId AND account_status='ACTIVE'",
  );
  return result.recordset[0] ?? null;
}

async function rowsFor(tx: sql.Transaction, userId: string, table: ExportTable): Promise<Record<string, unknown>[]> {
  let rows: Record<string, unknown>[];
  if (table === "reminders") {
    const events = await tx.request().input("userId", userId).query<{ event_id: string }>("SELECT TOP (10001) event_id FROM dbo.SchedulesEvents WHERE user_id=@userId ORDER BY event_id");
    if (events.recordset.length > maxRows) throw new Error("Dữ liệu xuất vượt giới hạn 10.000 dòng mỗi bảng.");
    rows = [];
    for (const event of events.recordset) {
      const statuses = await getReminderStatus(tx, userId, event.event_id) as unknown as Record<string, unknown>[];
      if (rows.length + statuses.length > maxRows) throw new Error("Dữ liệu xuất vượt giới hạn 10.000 dòng mỗi bảng.");
      rows.push(...statuses);
    }
  } else {
    const query = queries[table];
    if (!query) throw new Error("Bảng xuất không được hỗ trợ.");
    rows = (await tx.request().input("userId", userId).query(query)).recordset;
  }
  if (rows.length > maxRows) throw new Error("Dữ liệu xuất vượt giới hạn 10.000 dòng mỗi bảng.");
  return rows;
}

export async function* exportAccount(
  tx: sql.Transaction, userId: string, profile: ExportProfile,
): AsyncIterable<Uint8Array> {
  yield encoder.encode(`{"profile":${JSON.stringify(profile)}`);
  for (const table of exportTables) {
    yield encoder.encode(`,"${table}":${JSON.stringify(await rowsFor(tx, userId, table))}`);
  }
  yield encoder.encode("}");
}

function cell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function* exportCsv(tx: sql.Transaction, userId: string, table: ExportTable): AsyncIterable<Uint8Array> {
  if (!exportTables.includes(table)) throw new Error("Bảng xuất không được hỗ trợ.");
  yield encoder.encode("\uFEFF");
  const rows = await rowsFor(tx, userId, table);
  if (rows.length) yield encoder.encode(`${Object.keys(rows[0]).map(cell).join(",")}\r\n`);
  for (const row of rows) yield encoder.encode(`${Object.values(row).map(cell).join(",")}\r\n`);
}
