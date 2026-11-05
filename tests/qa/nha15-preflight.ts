import sql from "mssql";

// QA NHA-15 preflight: prints aggregate counts only, no secrets.
const url = process.env.MIGRATION_DATABASE_URL!;
const u = new URL(url);
const pool = await new sql.ConnectionPool({
  server: u.hostname, port: Number(u.port || 1433),
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  options: { encrypt: true, trustServerCertificate: u.searchParams.get("trustServerCertificate") === "true" },
}).connect();

const q = async (label: string, statement: string) => {
  try { console.log(label, JSON.stringify((await pool.request().query(statement)).recordset)); }
  catch (error: any) { console.log(label, "ERR", error.number, error.message.split("\n")[0]); }
};

await q("migrations", "SELECT COUNT(1) n, MAX(version) maxv FROM dbo.schema_migrations");
await q("userGifts", "SELECT COUNT(1) n, SUM(CASE WHEN event_id IS NULL THEN 1 ELSE 0 END) noEvent, SUM(CASE WHEN gift_status='GIVEN' THEN 1 ELSE 0 END) given FROM dbo.UserGifts");
await q("userGiftsByStatus", "SELECT gift_status, COUNT(1) n FROM dbo.UserGifts GROUP BY gift_status");
await q("canonicalTables", "SELECT OBJECT_ID('dbo.GiftItems') gi, OBJECT_ID('dbo.GiftDeliveries') gd, OBJECT_ID('dbo.GiftDeliveryEvents') gde, OBJECT_ID('dbo.GiftFollowups') gf");
await q("relativeHiddenColumn", "SELECT COL_LENGTH('dbo.Relatives','is_hidden') isHiddenCol, COL_LENGTH('dbo.Relatives','deleted_at') deletedAtCol");
await q("giftProcs", "SELECT name, modify_date FROM sys.procedures WHERE name IN ('DeleteRelative','RequestAndDeleteAccount','AdminDeleteAccount','DeleteEvent','UnlinkLegacyEventGift') ORDER BY name");
await q("rlsPredicates", "SELECT COUNT(1) n FROM sys.security_predicates p JOIN sys.objects o ON o.object_id=p.target_object_id WHERE o.name IN ('GiftItems','GiftDeliveries','GiftDeliveryEvents','GiftFollowups')");
await q("userGiftsGrants", "SELECT COUNT(1) n FROM sys.database_permissions WHERE major_id=OBJECT_ID('dbo.UserGifts') AND grantee_id=DATABASE_PRINCIPAL_ID('memoha_runtime')");
await pool.close();
