import { NextRequest, NextResponse } from "next/server";
import { evaluatePublicQuiz, limitPublicQuizRate, PublicQuizError } from "../../../../features/public-quiz/service.ts";
import { detectTrafficSource } from "../../../../features/traffic/traffic-source.ts";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    await limitPublicQuizRate(ip);

    const userAgent = request.headers.get("user-agent") || "";
    const searchParams = request.nextUrl.searchParams;

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const detectedSource = body.trafficSource || detectTrafficSource(userAgent, searchParams);
    const host = request.headers.get("host") || undefined;

    const result = await evaluatePublicQuiz(body, detectedSource, userAgent, host);

    const response = NextResponse.json(result, { status: 200 });
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (err: any) {
    if (err instanceof PublicQuizError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra khi chấm điểm quiz." } }, { status: 500 });
  }
}
