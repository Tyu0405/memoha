import nodemailer from "nodemailer";
import { withEmailBrand } from "../mail/email-brand.ts";

export async function sendAuthEmail(to: string, subject: string, html: string, text?: string): Promise<void> {
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new Error("SMTP_HOST and SMTP_FROM are required");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } } : {}),
    logger: false,
    debug: false,
  });
  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject,
      ...await withEmailBrand(html),
      ...(text ? { text } : {}),
    });
  } catch (err) {
    console.error(`[email] Delivery failed to ${to} (${subject}):`, err);
    throw new Error("AUTH_EMAIL_DELIVERY_FAILED");
  } finally {
    transport.close();
  }
}
