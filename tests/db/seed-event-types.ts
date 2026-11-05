import { withUserContext } from "../../src/server/db/tenant.ts";

export async function seedEventTypesForTest(userId: string) {
  await withUserContext(userId, tx => tx.request().input("userId", userId).query(`
    INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
    INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
    VALUES (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),
      (@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
      (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),
      (@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),
      (@userId,N'Khác',N'Khác','OTHER');
  `));
}
