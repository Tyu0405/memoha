import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { deleteDraft, updateDraft } from "../../../../../features/catalog/drafts-repository.ts";
type Context={params:Promise<{draftId:string}>};
export async function PUT(request:Request,context:Context){const denied=await guard(request);if(denied)return denied;try{return NextResponse.json({item:await updateDraft((await context.params).draftId,await request.json())},{headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);}}
export const PATCH=PUT;
export async function DELETE(request:Request,context:Context){const denied=await guard(request);if(denied)return denied;try{await deleteDraft((await context.params).draftId);return new Response(null,{status:204,headers:{"Cache-Control":"no-store"}});}catch(e){return apiError(e);}}
