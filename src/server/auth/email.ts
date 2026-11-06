import nodemailer from "nodemailer";

export async function sendAuthEmail(to: string, subject: string, html: string): Promise<void> {
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    console.warn(`[email] SMTP not configured. Suppressing auth email to ${to} (${subject})`);
    return;
  }
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } } : {}),
    logger: false,
    debug: false,
  });
  try {
    await transport.sendMail({ from: process.env.SMTP_FROM, to, subject, html });
  } catch (err) {
    console.warn(`[email] Delivery failed to ${to} (${subject}):`, err);
  } finally {
    transport.close();
  }
}
