import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import {
  createInteractionTypeService,
  listInteractionTypesService,
} from "../../../features/interactions/service.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const items = await listInteractionTypesService(actor.userId);
    return NextResponse.json({ items });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ message: err.message || "Lỗi tải danh mục kiểu tương tác." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();
    const item = await createInteractionTypeService(actor.userId, body);
    return NextResponse.json(item, { status: 201 });
  } catch (err: any) {
    const status = err.statusCode || 400;
    return NextResponse.json(
      { message: err.message || "Dữ liệu kiểu tương tác không hợp lệ.", code: err.code },
      { status }
    );
  }
}
