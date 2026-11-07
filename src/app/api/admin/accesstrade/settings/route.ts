import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { getSettings, putSettings } from "../../../../../features/catalog/accesstrade.ts";
export async function GET(request:Request) { const denied=await guard(request); if(denied)return denied; try{return NextResponse.json(await getSettings(),{headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);} }
export async function PUT(request:Request) { const denied=await guard(request); if(denied)return denied; try{return NextResponse.json(await putSettings(await request.json()),{headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);} }
