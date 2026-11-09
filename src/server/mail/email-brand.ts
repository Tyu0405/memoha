import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Attachment } from "nodemailer/lib/mailer/index.js";

export const EMAIL_LOGO_CID = "memoha-logo@memoha";
// Pin the approved asset: missing, corrupt or replaced images must not break account mail.
const LOGO_SHA256 = "a7dfc3d361bea87f3410d34469cee3a20aec3b33647594cf42387e260ca62543";

export async function withEmailBrand(html: string): Promise<{ html: string; attachments: Attachment[] }> {
  const logoTag = `<img src="cid:${EMAIL_LOGO_CID}"`;
  if (!html.includes(logoTag)) return { html, attachments: [] };

  try {
    const content = await fs.readFile(path.join(process.cwd(), "public", "memoha.png"));
    if (createHash("sha256").update(content).digest("hex") !== LOGO_SHA256) throw new Error("Invalid brand asset");
    return {
      html,
      attachments: [{ filename: "memoha.png", content, contentType: "image/png", contentDisposition: "inline", cid: EMAIL_LOGO_CID }],
    };
  } catch {
    // The adjacent MEMOHA wordmark remains when the optional image is unavailable.
    return { html: html.replace(new RegExp(`<img src="cid:${EMAIL_LOGO_CID}"[^>]*>`), ""), attachments: [] };
  }
}
