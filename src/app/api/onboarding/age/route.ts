import { NextResponse } from "next/server";
import { issueAgeAttestation } from "../../../../server/auth/age-attestation.ts";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const isAtLeast16 = Boolean(body?.isAtLeast16);
    const token = issueAgeAttestation(isAtLeast16);
    if (!token) {
      return NextResponse.json({ message: "Yêu cầu từ 16 tuổi trở lên để sử dụng dịch vụ." }, { status: 400 });
    }
    const response = NextResponse.json({ token, message: "Xác nhận độ tuổi thành công." });
    response.cookies.set("memoha_age_attestation", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600, // 10 minutes
    });
    return response;
  } catch {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
}
