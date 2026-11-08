import { NextResponse } from "next/server";
import { requireActiveActor } from "../../../../../server/auth/require-user.ts";
import { WishlistError, createWishlistLink } from "../../../../../features/relationships/wishlist.ts";
import type { CreateWishlistLinkInput } from "../../../../../features/relationships/gift-quiz-types.ts";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireActiveActor(request.headers);
    if (actor.role !== "USER") throw Object.assign(new Error("Tài khoản chưa có quyền truy cập."), { statusCode: 403 });
    const { id } = await props.params;
    const body = (await request.json().catch(() => ({}))) as CreateWishlistLinkInput;

    const result = await createWishlistLink(actor.userId, id, {
      ...body,
      senderName: actor.name,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error?.name === "WishlistError" || error?.statusCode) {
      return NextResponse.json(
        { error: { message: error.message }, message: error.message },
        { status: error.statusCode || 400 }
      );
    }
    const status = error?.status === 401 ? 401 : 500;
    return NextResponse.json(
      { error: { message: error?.message || "Không thể tạo liên kết Wishlist." }, message: error?.message || "Lỗi hệ thống" },
      { status }
    );
  }
}
