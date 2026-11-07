import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../features/catalog/admin-api.ts";
import { createDraft, listDrafts } from "../../../../features/catalog/drafts-repository.ts";
export async function GET(request:Request){const denied=await guard(request);if(denied)return denied;try{const q=new URL(request.url).searchParams;return NextResponse.json(await listDrafts(q.get("status")||"DRAFT",Number(q.get("limit")||20),q.get("cursor")||undefined),{headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);}}
export async function POST(request:Request){const denied=await guard(request);if(denied)return denied;try{const body=await request.json();if(Array.isArray(body))throw new Error("Chỉ tạo một nháp mỗi yêu cầu.");return NextResponse.json({item:await createDraft(body)},{status:201,headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);}}
