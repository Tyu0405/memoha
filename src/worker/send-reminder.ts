import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import type sql from "mssql";
import type { ReminderJob, SendResult } from "./types.ts";
import { buildReminderEmail, type PreparedEmail } from "./reminder-email.ts";
import { withEmailBrand } from "../server/mail/email-brand.ts";
import { isServiceRemindersEnabled } from "../features/reminders/planner.ts";
import { createWorkerPool } from "../server/db/pools.ts";
import { withUserContext } from "../server/db/tenant.ts";
import { createGmailTransport, isSystemSenderReady, legacyMailConfigured, readSystemMailSender } from "../server/mail/system-sender.ts";

export interface SendReminderOptions {
  transport?: (email: PreparedEmail) => Promise<{ messageId?: string }>;
  baseUrl?: string;
  isRemindersEnabled?: (userId: string) => Promise<boolean>;
}

export async function sendReminder(
  poolOrTx: sql.ConnectionPool | sql.Transaction,
  job: ReminderJob,
  now: Date,
  options: SendReminderOptions = {},
): Promise<SendResult> {
  // 1. Verify user's latest reminder preference before sending
  const isEnabled = options.isRemindersEnabled
    ? await options.isRemindersEnabled(job.userId)
    : await withUserContext(job.userId, tx => isServiceRemindersEnabled(tx, job.userId), createWorkerPool);

  if (!isEnabled) {
    await poolOrTx.request()
      .input("reminderId", job.reminderId)
      .query(`
        UPDATE dbo.ReminderDeliveries
        SET status = 'SKIPPED', updated_at = SYSUTCDATETIME()
        WHERE reminder_id = @reminderId;
      `);
    return "SKIPPED";
  }

  // 2. Prepare email
  const baseUrl = options.baseUrl || process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const email = buildReminderEmail(job, baseUrl);

  // 3. Dispatch via transport
  const sendEmail = options.transport || (async (mail: PreparedEmail) => {
    const brand = await withEmailBrand(mail.html);
    const sender = await readSystemMailSender(poolOrTx);
    if (sender && isSystemSenderReady(sender)) {
      const transport = createGmailTransport(sender);
      try {
        const res = await transport.sendMail({
          from: { name: sender.sender_name, address: sender.sender_email },
          to: mail.to, subject: mail.subject, ...brand, text: mail.text,
        });
        return { messageId: res.messageId };
      } finally { transport.close(); }
    }
    if (!legacyMailConfigured()) {
      console.warn("[worker] Gmail sender not ready and legacy SMTP not configured. Skipping reminder email dispatch.");
      return { messageId: "SKIPPED_UNCONFIGURED" };
    }
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "127.0.0.1",
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
      logger: false, debug: false,
    });
    try {
      const res = await transport.sendMail({
        from: process.env.SMTP_FROM || "Memoha <no-reply@example.test>",
        to: mail.to, subject: mail.subject, ...brand, text: mail.text,
      });
      return { messageId: res.messageId };
    } finally { transport.close(); }
  });

  try {
    const { messageId } = await sendEmail(email);

    try {
      await poolOrTx.request()
        .input("reminderId", job.reminderId)
        .input("messageId", messageId || null)
        .query(`
          UPDATE dbo.ReminderDeliveries
          SET
            status = 'SENT',
            sent_at_utc = SYSUTCDATETIME(),
            provider_message_id = @messageId,
            updated_at = SYSUTCDATETIME()
          WHERE reminder_id = @reminderId;
        `);
    } catch {
      await poolOrTx.request()
        .input("reminderId", job.reminderId)
        .query(`
          UPDATE dbo.ReminderDeliveries
          SET status = 'UNKNOWN', updated_at = SYSUTCDATETIME()
          WHERE reminder_id = @reminderId;
        `);
      return "UNKNOWN";
    }
    return "SENT";
  } catch (err: any) {
    const isTimeout =
      err?.code === "ETIMEDOUT" ||
      err?.code === "ESOCKETTIMEDOUT" ||
      err?.message?.toLowerCase().includes("timeout");

    if (isTimeout) {
      // Timeout: status is UNKNOWN and must NEVER be automatically retried
      await poolOrTx.request()
        .input("reminderId", job.reminderId)
        .query(`
          UPDATE dbo.ReminderDeliveries
          SET status = 'UNKNOWN', updated_at = SYSUTCDATETIME()
          WHERE reminder_id = @reminderId;
        `);
      return "UNKNOWN";
    }

    // Definite error: bounded retry or FAILED
    if (job.attemptCount >= 3) {
      await poolOrTx.request()
        .input("reminderId", job.reminderId)
        .query(`
          UPDATE dbo.ReminderDeliveries
          SET status = 'FAILED', updated_at = SYSUTCDATETIME()
          WHERE reminder_id = @reminderId;
        `);
      return "FAILED";
    }

    await poolOrTx.request()
      .input("reminderId", job.reminderId)
      .input("now", now)
      .query(`
        UPDATE dbo.ReminderDeliveries
        SET
          status = 'PENDING',
          next_attempt_at = DATEADD(minute, 5, @now),
          lease_until = NULL,
          updated_at = SYSUTCDATETIME()
        WHERE reminder_id = @reminderId;
      `);
    return "FAILED";
  }
}
