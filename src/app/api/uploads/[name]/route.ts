import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { uploadDirectory } from "../../../../server/uploads/storage.ts";

const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  let user;
  try { user = await requireUser(request.headers); }
  catch { return new Response(null, { status: 401 }); }
  const { name } = await params;
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(name)) return new Response(null, { status: 404 });
  try {
    const bytes = await readFile(path.join(uploadDirectory(user.userId), name));
    return new Response(bytes, { headers: { "Content-Type": types[name.split(".").at(-1)!], "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 404 }); }
}
