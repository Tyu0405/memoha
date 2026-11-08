import { NextResponse } from "next/server";
import { requireUser } from "../../../../../server/auth/require-user.ts";
import { QuizError, submitGiftQuiz } from "../../../../../features/relationships/gift-quiz.ts";
import type { QuizInput } from "../../../../../features/relationships/gift-quiz-types.ts";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(request.headers);
    const { id } = await props.params;
    const body = (await request.json().catch(() => ({}))) as QuizInput;

    const result = await submitGiftQuiz(user.userId, id, body);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.name === "QuizError" || error?.statusCode) {
      return NextResponse.json(
        { error: { message: error.message }, message: error.message },
        { status: error.statusCode || 400 }
      );
    }
    const status = error?.status === 401 ? 401 : 500;
    return NextResponse.json(
      { error: { message: error?.message || "Không thể hoàn thành bài trắc nghiệm." }, message: error?.message || "Lỗi hệ thống" },
      { status }
    );
  }
}
