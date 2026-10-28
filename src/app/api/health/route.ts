import { NextResponse } from "next/server";
import { createAuthPool, createCrmPool } from "../../../server/db/pools.ts";

export async function GET() {
  let pools: ReturnType<typeof createAuthPool>[] = [];
  try {
    pools = [createAuthPool(), createCrmPool()];
    await Promise.all(pools.map(async pool => {
      await pool.connect();
      await pool.request().query("SELECT 1");
    }));
    return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    await Promise.all(pools.map(pool => pool.close().catch(() => undefined)));
  }
}
