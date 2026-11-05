import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

// QA NHA-15 DB verification. Aggregates only; no secret values.
const pool = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
const q = async (label: string, statement: string) => {
  try { console.log(label, JSON.stringify((await pool.request().query(statement)).recordset)); }
  catch (error: any) { console.log(label, "ERR", error.number, String(error.message).split("\n")[0]); }
};
const off = async () => pool.request().batch("ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = OFF);").catch(() => {});
const on = async () => pool.request().batch("ALTER SECURITY POLICY dbo.TenantPolicy WITH (STATE = ON);").catch(() => {});

await off();
try {
  await q("migrations", "SELECT COUNT(1) n, MAX(version) maxv FROM dbo.schema_migrations");
  await q("legacyByStatus", "SELECT gift_status, COUNT(1) n FROM dbo.UserGifts GROUP BY gift_status");
  await q("legacyWithEvent", "SELECT COUNT(1) n FROM dbo.UserGifts WHERE event_id IS NOT NULL");
  await q("canonical", `SELECT (SELECT COUNT(1) FROM dbo.GiftItems) items,
    (SELECT COUNT(1) FROM dbo.GiftDeliveries) deliveries,
    (SELECT COUNT(1) FROM dbo.GiftDeliveryEvents) links,
    (SELECT COUNT(1) FROM dbo.GiftFollowups) followups`);
  await q("mapping", `SELECT d.status, d.legacy_import, COUNT(1) n, SUM(CASE WHEN d.reaction IS NULL THEN 1 ELSE 0 END) nullReaction
    FROM dbo.GiftDeliveries d GROUP BY d.status, d.legacy_import ORDER BY d.status`);
  await q("mappingMismatch", `SELECT COUNT(1) bad FROM dbo.UserGifts ug
    LEFT JOIN dbo.GiftDeliveries d ON d.user_id=ug.user_id AND d.delivery_id=ug.gift_id
    WHERE d.delivery_id IS NULL OR d.gift_id<>ug.gift_id OR d.relative_id<>ug.relative_id
      OR d.status<>CASE ug.gift_status WHEN 'READY' THEN 'PREPARING' WHEN 'GIVEN' THEN 'GIFTED' ELSE ug.gift_status END
      OR d.legacy_import<>1 OR d.reaction IS NOT NULL OR ISNULL(d.given_at,'1900-01-01')<>ISNULL(ug.given_at,'1900-01-01')
      OR ISNULL(d.reaction_note,'')<>ISNULL(ug.reaction_note,'')`);
  await q("eventLinkMismatch", `SELECT COUNT(1) bad FROM dbo.UserGifts ug
    WHERE (ug.event_id IS NULL AND EXISTS (SELECT 1 FROM dbo.GiftDeliveryEvents l WHERE l.user_id=ug.user_id AND l.delivery_id=ug.gift_id))
       OR (ug.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.GiftDeliveryEvents l WHERE l.user_id=ug.user_id AND l.delivery_id=ug.gift_id AND l.event_id=ug.event_id))`);
  await q("orphanItems", "SELECT COUNT(1) n FROM dbo.GiftDeliveries d WHERE NOT EXISTS (SELECT 1 FROM dbo.GiftItems i WHERE i.user_id=d.user_id AND i.gift_id=d.gift_id)");
  await q("itemFields", `SELECT COUNT(1) items, SUM(CASE WHEN i.direct_product_url IS NOT NULL THEN 1 ELSE 0 END) withUrl,
    SUM(CASE WHEN i.gift_name_snapshot IS NULL OR LEN(LTRIM(i.gift_name_snapshot))=0 THEN 1 ELSE 0 END) blankName,
    SUM(CASE WHEN i.catalog_item_id<>ISNULL(ug.catalog_item_id,i.catalog_item_id) THEN 1 ELSE 0 END) catalogBad
    FROM dbo.GiftItems i JOIN dbo.UserGifts ug ON ug.user_id=i.user_id AND ug.gift_id=i.gift_id`);
  await q("rlsPredicates", `SELECT o.name, COUNT(1) n FROM sys.security_predicates p JOIN sys.objects o ON o.object_id=p.target_object_id
    WHERE o.name IN ('GiftItems','GiftDeliveries','GiftDeliveryEvents','GiftFollowups') GROUP BY o.name ORDER BY o.name`);
  await q("runtimePermissions", `SELECT OBJECT_NAME(p.major_id) obj, p.permission_name, p.state_desc
    FROM sys.database_permissions p JOIN sys.database_principals pr ON pr.principal_id=p.grantee_id
    WHERE pr.name='memoha_runtime' AND OBJECT_NAME(p.major_id) IN ('UserGifts','GiftItems','GiftDeliveries','GiftDeliveryEvents','GiftFollowups') ORDER BY obj, p.permission_name`);
  await q("procs", `SELECT name, CASE WHEN OBJECT_DEFINITION(object_id) LIKE '%GiftDeliveries%' THEN 1 ELSE 0 END touchesGiftDeliveries,
    CASE WHEN OBJECT_DEFINITION(object_id) LIKE '%UserGifts%' THEN 1 ELSE 0 END touchesUserGifts
    FROM sys.procedures WHERE name IN ('DeleteRelative','RequestAndDeleteAccount','AdminDeleteAccount','DeleteEvent','UnlinkLegacyEventGift') ORDER BY name`);
  await q("relativesHidden", "SELECT COL_LENGTH('dbo.Relatives','is_hidden') isHiddenCol, (SELECT COUNT(1) FROM dbo.Relatives WHERE is_hidden=1) hidden");
  await q("catalogAudit", "SELECT COL_LENGTH('dbo.CatalogGifts','created_by') createdBy, COL_LENGTH('dbo.CatalogGifts','updated_by') updatedBy");
} finally { await on(); }
await pool.close();
