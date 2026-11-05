import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
try {
  const stale = await db.request().query("SELECT id FROM dbo.[user] WHERE email LIKE 'evt7-diag-%@example.test'");
  for (const row of stale.recordset) {
    const id = String(row.id);
    await withUserContext(id, tx => tx.request().input("userId", id).query(`
      DELETE FROM dbo.ConsentRecords WHERE user_id = @userId;
      DELETE FROM dbo.EventCompletions WHERE user_id = @userId;
      DELETE FROM dbo.InteractionNotes WHERE user_id = @userId;
      DELETE FROM dbo.UserGifts WHERE user_id = @userId;
      DELETE FROM dbo.EventParticipants WHERE user_id = @userId;
      DELETE FROM dbo.SchedulesEvents WHERE user_id = @userId;
      DELETE FROM dbo.UserEventTypes WHERE user_id = @userId;
      DELETE FROM dbo.UserReminderOffsets WHERE user_id = @userId;
      DELETE FROM dbo.RelativeTags WHERE user_id = @userId;
      DELETE FROM dbo.Relatives WHERE user_id = @userId;
      DELETE FROM dbo.UserSettings WHERE user_id = @userId;
    `));
    await db.request().input("id", id).query(`
      DELETE dbo.account WHERE userId=@id;
      DELETE dbo.[user] WHERE id=@id;
    `);
    console.log(`cleaned ${id}`);
  }
} finally {
  await db.close();
}
