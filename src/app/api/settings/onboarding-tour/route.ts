import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import {
  getOnboardingTourStatus,
  updateOnboardingTourStatus,
  isValidTourStatus,
  isAllowedTourOrigin,
  type OnboardingTourStatus,
} from "../../../../features/onboarding-tour/index.ts";

export const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, private",
};

export function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    {
      error: { code, message },
      message,
    },
    { status, headers: RESPONSE_HEADERS }
  );
}

export function validateTourRequestBody(
  body: any
): { valid: true; status: OnboardingTourStatus } | { valid: false } {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !isValidTourStatus(body.status)
  ) {
    return { valid: false };
  }
  return { valid: true, status: body.status };
}

export function handleRouteError(error: any) {
  if (error?.status === "UNAUTHORIZED" || error?.statusCode === 401) {
    return errorResponse("UNAUTHENTICATED", "Vui lòng đăng nhập.", 401);
  }
  if (error?.status === "FORBIDDEN" || error?.statusCode === 403) {
    return errorResponse("FORBIDDEN", error?.message || "Tài khoản chưa có quyền truy cập.", 403);
  }
  return errorResponse(
    "TOUR_STATE_UNAVAILABLE",
    "Không thể lưu hoặc tải trạng thái hướng dẫn. Vui lòng thử lại.",
    500
  );
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const data = await withUserContext(user.userId, (tx) =>
      getOnboardingTourStatus(tx, user.userId)
    );
    return NextResponse.json(data, { headers: RESPONSE_HEADERS });
  } catch (error: any) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!isAllowedTourOrigin(request)) {
      return errorResponse("FORBIDDEN", "Yêu cầu không cùng nguồn.", 403);
    }

    const user = await requireUser(request.headers);

    let body: any;
    try {
      body = await request.json();
    } catch {
      return errorResponse("INVALID_TOUR_STATUS", "Trạng thái hướng dẫn không hợp lệ.", 400);
    }

    const validation = validateTourRequestBody(body);
    if (!validation.valid) {
      return errorResponse("INVALID_TOUR_STATUS", "Trạng thái hướng dẫn không hợp lệ.", 400);
    }

    const data = await withUserContext(user.userId, (tx) =>
      updateOnboardingTourStatus(tx, user.userId, validation.status)
    );
    return NextResponse.json(data, { headers: RESPONSE_HEADERS });
  } catch (error: any) {
    return handleRouteError(error);
  }
}
