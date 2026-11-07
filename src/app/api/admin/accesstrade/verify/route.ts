import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { verifyAccessTrade } from "../../../../../features/catalog/accesstrade.ts";
export async function POST(request:Request) { const denied=await guard(request); if(denied)return denied; try {const body=await request.json(); return NextResponse.json(await verifyAccessTrade(body.apiKey),{headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);} }
