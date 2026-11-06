import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import sql from "mssql";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

const KEY_VERSION = "v1";
const GMAIL_HOST = "smtp.gmail.com";
const GMAIL_PORT = 465;

export type SystemMailRecord = {
  sender_email: string;
  sender_name: string;
  app_password_ciphertext: Buffer;
  app_password_nonce: Buffer;
  app_password_tag: Buffer;
  encryption_key_version: string;
  config_revision: string;
  last_tested_revision: string | null;
  last_tested_at: Date | null;
  last_test_succeeded: boolean | null;
  updated_at: Date;
};

export type SafeSenderMetadata = {
  configured: boolean;
  senderEmail: string | null;
  senderName: string | null;
  hasAppPassword: boolean;
  status: "ACTIVE" | "PAUSED";
  configRevision: string | null;
  updatedAt: string | null;
  lastTestedAt: string | null;
  lastTestSucceeded: boolean | null;
};

export type SenderInput = { senderEmail: string; senderName: string; appPassword?: string; configRevision?: string };

function encryptionKey(): Buffer {
  const encoded = process.env.MAIL_SENDER_ENCRYPTION_KEY;
  if (!encoded) throw new Error("MAIL_CONFIGURATION_UNAVAILABLE");
  const value = /^[a-f\d]{64}$/i.test(encoded) ? Buffer.from(encoded, "hex") : Buffer.from(encoded, "base64");
  if (value.length !== 32) throw new Error("MAIL_CONFIGURATION_UNAVAILABLE");
  return value;
}

export function encryptAppPassword(password: string): { ciphertext: Buffer; nonce: Buffer; tag: Buffer; keyVersion: string } {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  const ciphertext = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return { ciphertext, nonce, tag: cipher.getAuthTag(), keyVersion: KEY_VERSION };
}

export function decryptAppPassword(record: Pick<SystemMailRecord, "app_password_ciphertext" | "app_password_nonce" | "app_password_tag" | "encryption_key_version">): string {
  if (record.encryption_key_version !== KEY_VERSION) throw new Error("MAIL_CONFIGURATION_UNAVAILABLE");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), record.app_password_nonce);
  decipher.setAuthTag(record.app_password_tag);
  return Buffer.concat([decipher.update(record.app_password_ciphertext), decipher.final()]).toString("utf8");
}

export function validateSenderInput(value: unknown): { input: SenderInput | null; message: string | null } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { input: null, message: "Dữ liệu cấu hình Gmail không hợp lệ." };
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some(key => !["senderEmail", "senderName", "appPassword", "configRevision"].includes(key))) {
    return { input: null, message: "Cấu hình Gmail chứa trường không được hỗ trợ." };
  }
  if (typeof body.senderEmail !== "string" || typeof body.senderName !== "string") return { input: null, message: "Vui lòng nhập email và tên người gửi." };
  const senderEmail = body.senderEmail.trim();
  const senderName = body.senderName.trim();
  const appPassword = typeof body.appPassword === "string" ? body.appPassword.trim() : undefined;
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(senderEmail) || senderEmail.length > 255 || /[\r\n]/.test(senderEmail)) {
    return { input: null, message: "Email người gửi không hợp lệ." };
  }
  if (!senderName || Array.from(senderName).length > 128 || /[\r\n]/.test(senderName)) return { input: null, message: "Tên người gửi phải có từ 1 đến 128 ký tự." };
  if (appPassword && (appPassword.length > 256 || /[\r\n]/.test(appPassword))) return { input: null, message: "Mật khẩu ứng dụng không hợp lệ." };
  if (body.configRevision !== undefined && (typeof body.configRevision !== "string" || !/^[\da-f-]{36}$/i.test(body.configRevision))) {
    return { input: null, message: "Phiên bản cấu hình không hợp lệ." };
  }
  return { input: { senderEmail, senderName, ...(appPassword ? { appPassword } : {}), ...(typeof body.configRevision === "string" ? { configRevision: body.configRevision } : {}) }, message: null };
}

export async function readSystemMailSender(executor: { request(): sql.Request }): Promise<SystemMailRecord | null> {
  const result = await executor.request().query<SystemMailRecord>(`SELECT TOP (1)
    sender_email,sender_name,app_password_ciphertext,app_password_nonce,app_password_tag,
    encryption_key_version,CONVERT(varchar(36),config_revision) AS config_revision,
    CONVERT(varchar(36),last_tested_revision) AS last_tested_revision,last_tested_at,
    last_test_succeeded,updated_at FROM dbo.SystemMailSender WHERE singleton_id=1`);
  return result.recordset[0] || null;
}

export function safeSenderMetadata(record: SystemMailRecord | null, ready: boolean): SafeSenderMetadata {
  const legacyReady = !record && legacyMailConfigured();
  return {
    configured: Boolean(record) || legacyReady,
    senderEmail: record?.sender_email || (legacyReady ? (process.env.SMTP_FROM || null) : null),
    senderName: record?.sender_name || (legacyReady ? "Hệ thống SMTP" : null),
    hasAppPassword: Boolean(record?.app_password_ciphertext) || legacyReady,
    status: (ready || legacyReady) ? "ACTIVE" : "PAUSED",
    configRevision: record?.config_revision || null,
    updatedAt: record?.updated_at ? new Date(record.updated_at).toISOString() : null,
    lastTestedAt: record?.last_tested_at ? new Date(record.last_tested_at).toISOString() : null,
    lastTestSucceeded: record?.last_test_succeeded ?? null,
  };
}

export function legacyMailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && (!process.env.SMTP_USER || process.env.SMTP_PASSWORD));
}

export function isSystemSenderReady(record: SystemMailRecord | null): boolean {
  if (!record) return legacyMailConfigured();
  try { decryptAppPassword(record); return true; } catch { return false; }
}

export async function saveSystemMailSender(tx: sql.Transaction, input: SenderInput): Promise<SystemMailRecord> {
  const existing = await readSystemMailSender(tx);
  if (existing && input.configRevision !== existing.config_revision) {
    throw Object.assign(new Error("Cấu hình Gmail đã được cập nhật. Hãy tải lại trước khi lưu."), { code: "CONFIG_REVISION_CONFLICT", statusCode: 409 });
  }
  if (!existing && input.configRevision) throw Object.assign(new Error("Cấu hình Gmail đã thay đổi. Hãy tải lại."), { code: "CONFIG_REVISION_CONFLICT", statusCode: 409 });
  let encrypted = existing ? {
    ciphertext: existing.app_password_ciphertext, nonce: existing.app_password_nonce,
    tag: existing.app_password_tag, keyVersion: existing.encryption_key_version,
  } : null;
  if (input.appPassword) encrypted = encryptAppPassword(input.appPassword.replace(/\s+/g, ""));
  if (!encrypted) throw Object.assign(new Error("Cần nhập mật khẩu ứng dụng cho cấu hình Gmail mới."), { code: "INVALID_REQUEST", statusCode: 400 });
  if (!existing) {
    await tx.request().input("email", sql.VarChar(255), input.senderEmail).input("name", sql.NVarChar(128), input.senderName)
      .input("ciphertext", sql.VarBinary(512), encrypted.ciphertext).input("nonce", sql.Binary, encrypted.nonce)
      .input("tag", sql.Binary, encrypted.tag).input("version", sql.VarChar(32), encrypted.keyVersion)
      .query(`INSERT dbo.SystemMailSender(singleton_id,sender_email,sender_name,app_password_ciphertext,app_password_nonce,app_password_tag,encryption_key_version)
        VALUES(1,@email,@name,@ciphertext,@nonce,@tag,@version)`);
  } else {
    await tx.request().input("email", sql.VarChar(255), input.senderEmail).input("name", sql.NVarChar(128), input.senderName)
      .input("ciphertext", sql.VarBinary(512), encrypted.ciphertext).input("nonce", sql.Binary, encrypted.nonce)
      .input("tag", sql.Binary, encrypted.tag).input("version", sql.VarChar(32), encrypted.keyVersion)
      .input("revision", sql.UniqueIdentifier, existing.config_revision)
      .query(`UPDATE dbo.SystemMailSender SET sender_email=@email,sender_name=@name,
        app_password_ciphertext=@ciphertext,app_password_nonce=@nonce,app_password_tag=@tag,
        encryption_key_version=@version,config_revision=NEWID(),last_tested_revision=NULL,last_tested_at=NULL,
        last_test_succeeded=NULL,updated_at=SYSUTCDATETIME()
        WHERE singleton_id=1 AND config_revision=@revision;
        IF @@ROWCOUNT=0 THROW 51310, 'Configuration revision changed', 1`);
  }
  const saved = await readSystemMailSender(tx);
  if (!saved) throw new Error("MAIL_CONFIGURATION_UNAVAILABLE");
  return saved;
}

export async function recordSenderTest(tx: sql.Transaction, revision: string, succeeded: boolean): Promise<void> {
  await tx.request().input("revision", sql.UniqueIdentifier, revision).input("succeeded", sql.Bit, succeeded ? 1 : 0)
    .query(`UPDATE dbo.SystemMailSender SET last_tested_revision=@revision,last_tested_at=SYSUTCDATETIME(),
      last_test_succeeded=@succeeded,updated_at=SYSUTCDATETIME()
      WHERE singleton_id=1 AND config_revision=@revision`);
}

export function createGmailTransport(record: SystemMailRecord): Transporter {
  return nodemailer.createTransport({
    host: GMAIL_HOST, port: GMAIL_PORT, secure: true,
    auth: { user: record.sender_email, pass: decryptAppPassword(record) },
    logger: false, debug: false,
  });
}

export async function sendFixedAdminTestEmail(record: SystemMailRecord | null, verifiedAdminEmail: string, transportFactory = createGmailTransport): Promise<void> {
  const qaStub = process.env.NODE_ENV !== "production" && process.env.MAIL_SENDER_QA_TRANSPORT === "stub";
  if (qaStub && !/^[^@\s]+@[^@\s]+\.test$/i.test(verifiedAdminEmail)) throw new Error("MAIL_TEST_SINK_REJECTED");
  if (!qaStub && transportFactory === createGmailTransport && /@[^@\s]+\.test$/i.test(verifiedAdminEmail)) throw new Error("MAIL_TEST_SINK_NOT_ENABLED");
  let transport: Transporter;
  let from: { name: string; address: string } | string;
  if (qaStub) {
    transport = nodemailer.createTransport({ jsonTransport: true });
    from = { name: record?.sender_name || "Memoha", address: record?.sender_email || "no-reply@example.test" };
  } else if (record && isSystemSenderReady(record)) {
    transport = transportFactory(record);
    from = { name: record.sender_name, address: record.sender_email };
  } else if (legacyMailConfigured()) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "127.0.0.1",
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
      logger: false,
      debug: false,
    });
    from = process.env.SMTP_FROM || "Memoha <noreply@giaiphapmktvn.id.vn>";
  } else {
    throw new Error("MAIL_CONFIGURATION_UNAVAILABLE");
  }
  try {
    await transport.sendMail({
      from,
      to: verifiedAdminEmail,
      subject: "Kiểm tra cấu hình email Memoha",
      text: "Đây là email kiểm tra cấu hình gửi thông báo của Memoha.",
      html: "<p>Đây là email kiểm tra cấu hình gửi thông báo của Memoha.</p>",
    });
  } finally { transport.close(); }
}
