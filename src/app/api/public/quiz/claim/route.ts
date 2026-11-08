import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "../../../../../server/auth/auth.ts";
import { claimPublicQuiz, limitQuizClaimRate, PublicQuizError } from "../../../../../features/public-quiz/service.ts";

function isOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const originUrl = new URL(origin);
    const host = request.headers.get("host") || "";
    if (originUrl.host === host) return true;
    const allowed = (process.env.BETTER_AUTH_TRUSTED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase());
    return allowed.includes(origin.toLowerCase());
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isOriginAllowed(request)) {
    return NextResponse.json({ error: { code: "FORBIDDEN_ORIGIN", message: "Yêu cầu từ nguồn không được tin cậy." } }, { status: 403 });
  }

  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true },
    });

    if (!session || !session.user) {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập để tiếp tục." } }, { status: 401 });
    }

    const { user } = session;
    if (user.app_role !== "USER" || !user.emailVerified) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Tài khoản chưa có quyền truy cập." } }, { status: 403 });
    }

    if (user.account_status !== "ACTIVE" && user.account_status !== "PENDING_CONSENT") {
      return NextResponse.json({ error: { code: "FORBIDDEN_STATUS", message: "Trạng thái tài khoản không thể nhận hồ sơ." } }, { status: 403 });
    }

    await limitQuizClaimRate(user.id);

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const result = await claimPublicQuiz(user.id, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    if (err instanceof PublicQuizError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    if (err.message === "DRAFT_EXPIRED") {
      return NextResponse.json({ error: { code: "DRAFT_EXPIRED", message: "Phiên trắc nghiệm đã hết hạn (quá 2 giờ). Vui lòng làm lại." } }, { status: 410 });
    }
    if (err.message === "DRAFT_TAMPERED" || err.message === "INVALID_DRAFT_TOKEN") {
      return NextResponse.json({ error: { code: "INVALID_DRAFT", message: "Mã hồ sơ tạm không hợp lệ hoặc đã bị chỉnh sửa." } }, { status: 400 });
    }
    return NextResponse.json({ error: { code: "CLAIM_FAILED", message: "Không thể lưu hồ sơ. Vui lòng thử lại." } }, { status: 500 });
  }
}
