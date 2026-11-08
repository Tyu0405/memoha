import { NextResponse } from "next/server";
import { requireUser } from "../../../../server/auth/require-user.ts";
import {
  GreetingError,
  generateGreetingAssistant,
} from "../../../../features/greetings/service.ts";
import type { GenerateGreetingRequest } from "../../../../features/greetings/types.ts";

export async function POST(request: Request) {
  try {
    const user = await requireUser(request.headers);
    const body = (await request.json().catch(() => ({}))) as GenerateGreetingRequest;

    const result = await generateGreetingAssistant(user.userId, body);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.name === "GreetingError" || error?.statusCode) {
      return NextResponse.json(
        { error: { message: error.message }, message: error.message },
        { status: error.statusCode || 400 }
      );
    }
    const status = error?.status === 401 ? 401 : 500;
    return NextResponse.json(
      { error: { message: error?.message || "Không thể tạo lời chúc lúc này." }, message: error?.message || "Lỗi hệ thống" },
      { status }
    );
  }
}
