import { NextResponse } from "next/server";

type ErrorDetails = {
  statusCode?: number;
  number?: number;
  code?: string;
  originalError?: { info?: { number?: number } };
};

type AdminErrorCode =
  | "VALIDATION_ERROR"
  | "SELF_ACTION_NOT_ALLOWED"
  | "LAST_ADMIN_PROTECTED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "INTERNAL_ERROR";

function getErrorDetails(error: unknown): ErrorDetails {
  return typeof error === "object" && error !== null ? error as ErrorDetails : {};
}

export function adminErrorResponse(error: unknown, fallbackMessage: string, statusOverride?: number) {
  const details = getErrorDetails(error);
  const number = details.number ?? details.originalError?.info?.number;
  const status = statusOverride ?? details.statusCode ?? 500;

  let code: AdminErrorCode;
  if (number === 51020) code = "SELF_ACTION_NOT_ALLOWED";
  else if (number === 51021) code = "LAST_ADMIN_PROTECTED";
  else if (number === 51024 || number === 51034 || status === 404) code = "NOT_FOUND";
  else if (status === 401) code = "UNAUTHORIZED";
  else if (status === 403) code = "FORBIDDEN";
  else if (number === 51035 || status === 409) code = "INVALID_STATE";
  else if (status === 400) code = "VALIDATION_ERROR";
  else code = "INTERNAL_ERROR";

  const message = code === "UNAUTHORIZED"
    ? "Yêu cầu đăng nhập để tiếp tục."
    : code === "FORBIDDEN"
      ? "Bạn không có quyền truy cập tài nguyên Quản trị này."
      : code === "SELF_ACTION_NOT_ALLOWED"
        ? "Không thể thực hiện thao tác này trên tài khoản quản trị hiện tại."
        : code === "LAST_ADMIN_PROTECTED"
          ? "Không thể khóa quản trị viên đang hoạt động cuối cùng."
          : code === "NOT_FOUND"
            ? "Không tìm thấy tài nguyên yêu cầu."
            : code === "INVALID_STATE"
              ? "Trạng thái hiện tại không cho phép thao tác này."
              : code === "VALIDATION_ERROR"
                ? "Thông tin yêu cầu không hợp lệ."
                : fallbackMessage;

  return NextResponse.json({ error: code, message }, { status });
}
