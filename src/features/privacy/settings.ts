import type sql from "mssql";
import { isServiceRemindersEnabled, setServiceReminders } from "../reminders/planner.ts";

export type PrivacyChoice = "affiliate_personalization" | "affiliate_email" | "service_reminders";
export interface PrivacySettings {
  affiliatePersonalizationEnabled: boolean;
  affiliateEmailEnabled: boolean;
  serviceRemindersEnabled: boolean;
}

const columns: Record<Exclude<PrivacyChoice, "service_reminders">, { column: string; purpose: string }> = {
  affiliate_personalization: { column: "affiliate_personalization_enabled", purpose: "AFFILIATE_PERSONALIZATION" },
  affiliate_email: { column: "affiliate_email_enabled", purpose: "AFFILIATE_EMAIL" },
};

export async function getPrivacySettings(tx: sql.Transaction, userId: string): Promise<PrivacySettings> {
  const result = await tx.request().input("userId", userId).query<{
    affiliate_personalization_enabled: boolean; affiliate_email_enabled: boolean;
  }>("SELECT affiliate_personalization_enabled,affiliate_email_enabled FROM dbo.UserSettings WHERE user_id=@userId");
  return {
    affiliatePersonalizationEnabled: Boolean(result.recordset[0]?.affiliate_personalization_enabled),
    affiliateEmailEnabled: Boolean(result.recordset[0]?.affiliate_email_enabled),
    serviceRemindersEnabled: await isServiceRemindersEnabled(tx, userId),
  };
}

export async function setPrivacyChoice(
  tx: sql.Transaction, userId: string, choice: PrivacyChoice, enabled: boolean, policyVersion: string,
): Promise<PrivacySettings> {
  if (typeof enabled !== "boolean" || !policyVersion?.trim() || policyVersion.length > 64) throw new Error("Lựa chọn quyền riêng tư không hợp lệ.");
  let purpose: string;
  if (choice === "service_reminders") {
    purpose = "SERVICE_REMINDERS";
    await setServiceReminders(tx, userId, enabled);
  } else {
    const setting = columns[choice];
    if (!setting) throw new Error("Lựa chọn quyền riêng tư không hợp lệ.");
    purpose = setting.purpose;
    await tx.request().input("userId", userId).input("enabled", enabled ? 1 : 0).query(`
      IF EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id=@userId)
        UPDATE dbo.UserSettings SET ${setting.column}=@enabled,updated_at=SYSUTCDATETIME() WHERE user_id=@userId;
      ELSE
        INSERT dbo.UserSettings(user_id,${setting.column}) VALUES(@userId,@enabled);
    `);
  }
  await tx.request().input("userId", userId).input("purpose", purpose).input("policyVersion", policyVersion.trim())
    .input("status", enabled ? "GRANTED" : "WITHDRAWN")
    .query(`INSERT dbo.ConsentRecords(user_id,purpose,policy_version,status,captured_at,withdrawn_at)
      VALUES(@userId,@purpose,@policyVersion,@status,SYSUTCDATETIME(),CASE WHEN @status='WITHDRAWN' THEN SYSUTCDATETIME() ELSE NULL END)`);
  return getPrivacySettings(tx, userId);
}
