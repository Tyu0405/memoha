import { NextResponse } from "next/server";
import { deleteAccount } from "../../../../features/account/delete.ts";

export async function POST(request: Request) {
  try {
    const result = await deleteAccount(request.headers);
    return NextResponse.json(result, {
      status: result.status === "PENDING" ? 202 : 200,
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || "Không thể xử lý yêu cầu xóa tài khoản." }, {
      status: error?.statusCode || 500,
      headers: { "Cache-Control": "no-store, private" },
    });
  }
}
