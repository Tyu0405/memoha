import { NextResponse } from "next/server";
import {
  POLICY_VERSION,
  issueAgeAttestation,
} from "../../../../server/auth/age-attestation.ts";

const ERROR_MESSAGE =
  "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục.";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ message: ERROR_MESSAGE }, { status: 400 });
    }

    const { isAtLeast16, termsAccepted, privacyAccepted, policyVersion } = body;

    if (
      isAtLeast16 !== true ||
      termsAccepted !== true ||
      privacyAccepted !== true
    ) {
      return NextResponse.json({ message: ERROR_MESSAGE }, { status: 400 });
    }

    if (policyVersion !== undefined && policyVersion !== POLICY_VERSION) {
      return NextResponse.json({ message: ERROR_MESSAGE }, { status: 400 });
    }

    const token = issueAgeAttestation({
      isAtLeast16,
      termsAccepted,
      privacyAccepted,
      policyVersion: POLICY_VERSION,
    });

    if (!token) {
      return NextResponse.json({ message: ERROR_MESSAGE }, { status: 400 });
    }

    const response = NextResponse.json({
      token,
      message: "Xác nhận độ tuổi và sự đồng ý thành công.",
      policyVersion: POLICY_VERSION,
    });

    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("memoha_age_attestation", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600, // 10 minutes
    });

    return response;
  } catch {
    return NextResponse.json({ message: ERROR_MESSAGE }, { status: 400 });
  }
}
