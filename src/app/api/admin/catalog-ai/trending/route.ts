import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { scanTrends } from "../../../../../features/catalog/ai-trend-engine.ts";
export async function POST(request:Request){const denied=await guard(request);if(denied)return denied;try{const body=await request.json();const result=await scanTrends(body);return NextResponse.json(result,{status:result.createdCount<(body.count??10)?207:201,headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);}}
