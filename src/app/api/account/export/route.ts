import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { createAuthPool } from "../../../../server/db/pools.ts";
import { exportAccount, exportCsv, exportTables, exportProfile, type ExportTable } from "../../../../features/account/export.ts";

async function collectWithinLimit(source: AsyncIterable<Uint8Array>) {
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for await (const chunk of source) {
    bytes += chunk.byteLength;
    // shortcut: buffer at most 10 MB before response streaming; move to SQL row streaming if exports exceed the cap.
    if (bytes > 10 * 1024 * 1024) throw Object.assign(new Error("Bản xuất vượt giới hạn 10 MB."), { statusCode: 413 });
    chunks.push(chunk);
  }
  return chunks;
}

function responseStream(chunks: Uint8Array[]) {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) { if (index === chunks.length) controller.close(); else controller.enqueue(chunks[index++]); },
  });
}

export async function GET(request: Request) {
  let authPool;
  try {
    const user = await requireUser(request.headers);
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "json";
    if (format !== "json" && format !== "csv") return NextResponse.json({ message: "Định dạng xuất không hợp lệ." }, { status: 400 });
    const headers = {
      "Cache-Control": "no-store, private", "Content-Disposition": `attachment; filename="memoha-export.${format}"`,
      "X-Content-Type-Options": "nosniff",
    };
    if (format === "csv") {
      const table = searchParams.get("table") as ExportTable | null;
      if (!table || !exportTables.includes(table)) return NextResponse.json({ message: "Cần chọn một bảng xuất hợp lệ." }, { status: 400 });
      const chunks = await withUserContext(user.userId, tx => collectWithinLimit(exportCsv(tx, user.userId, table)));
      return new Response(responseStream(chunks), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="memoha-${table}.csv"` } });
    }
    authPool = createAuthPool(); await authPool.connect();
    const profile = await exportProfile(authPool, user.userId);
    if (!profile) return NextResponse.json({ message: "Không tìm thấy hồ sơ tài khoản." }, { status: 404 });
    const chunks = await withUserContext(user.userId, tx => collectWithinLimit(exportAccount(tx, user.userId, profile)));
    return new Response(responseStream(chunks), { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể xuất dữ liệu." }, { status: error?.statusCode || 500 });
  } finally { await authPool?.close(); }
}
