import { NextResponse } from "next/server";
import { apiError, guard } from "../../../../../features/catalog/admin-api.ts";
import { createDraft } from "../../../../../features/catalog/drafts-repository.ts";
import { extractOne } from "../../../../../features/catalog/metadata-extractor.ts";
import { catalogStorageKey, deleteUploadedObject } from "../../../../../server/uploads/storage.ts";

export async function POST(request: Request) {
  const denied = await guard(request); if (denied) return denied;
  try {
    const body = await request.json();
    const urls = Array.isArray(body?.urls) ? body.urls : body?.url ? [body.url] : null;
    if (!urls || urls.length < 1 || urls.length > 20 || urls.some((url: unknown) => typeof url !== "string" || url.length > 2048))
      throw new Error("urls phải có 1–20 liên kết hợp lệ.");
    const items = [];
    for (const input of urls) {
      let imageUrl: string | null | undefined;
      try {
        const value = await extractOne(input);
        imageUrl = value.imageUrl;
        const draft = body.saveAsDrafts === true ? await createDraft({...value, sourceType:"BULK_URL"}) : undefined;
        items.push({input, status:"extracted", value, ...(draft ? {draft} : {})});
      } catch (err) {
        console.error("[Catalog AI Extract Error]", input, err);
        if (imageUrl?.startsWith("/api/uploads/catalog/"))
          await deleteUploadedObject(catalogStorageKey(imageUrl.split("/").at(-1)!));
        items.push({
          input,
          status: "failed",
          error: {
            code: "VALIDATION_ERROR",
            message: err instanceof Error ? err.message : "Không thể trích xuất sản phẩm.",
          },
        });
      }
    }
    return NextResponse.json({items}, {status:items.some(item=>item.status==="failed") ? 207 : 200,
      headers:{"Cache-Control":"no-store"}});
  } catch (error) { return apiError(error); }
}
