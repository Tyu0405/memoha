import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../../server/db/tenant.ts";
import { addTag, listTags, type TagType } from "../../../../../features/relationships/tags.ts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const tags = await withUserContext(actor.userId, tx => listTags(tx, actor.userId, id));
    return NextResponse.json({ items: tags });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi truy vấn thẻ." }, { status });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireUser(request.headers);
    const { id } = await params;
    const body = await request.json();
    const { type, text } = body ?? {};

    const tag = await withUserContext(actor.userId, tx =>
      addTag(tx, actor.userId, id, type as TagType, text)
    );
    return NextResponse.json(tag, { status: 201 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json({ message: err.message || "Không thể thêm thẻ." }, { status });
  }
}
