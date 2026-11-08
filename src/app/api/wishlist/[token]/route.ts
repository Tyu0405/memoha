import { NextResponse } from "next/server";
import {
  WishlistError,
  getPublicWishlist,
  submitPublicWishlist,
} from "../../../../features/relationships/wishlist.ts";
import type { SubmitPublicWishlistInput } from "../../../../features/relationships/gift-quiz-types.ts";

export async function GET(
  request: Request,
  props: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await props.params;
    const result = await getPublicWishlist(token);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.name === "WishlistError" || error?.statusCode) {
      return NextResponse.json(
        { error: { message: error.message }, message: error.message },
        { status: error.statusCode || 400 }
      );
    }
    return NextResponse.json(
      { error: { message: error?.message || "Không thể tải danh sách chọn quà." }, message: error?.message || "Lỗi hệ thống" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  props: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await props.params;
    const body = (await request.json().catch(() => ({}))) as SubmitPublicWishlistInput;

    const result = await submitPublicWishlist(token, body);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.name === "WishlistError" || error?.statusCode) {
      return NextResponse.json(
        { error: { message: error.message }, message: error.message },
        { status: error.statusCode || 400 }
      );
    }
    return NextResponse.json(
      { error: { message: error?.message || "Không thể gửi lựa chọn quà tặng." }, message: error?.message || "Lỗi hệ thống" },
      { status: 500 }
    );
  }
}
