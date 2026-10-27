import { NextResponse } from "next/server";
import { sql } from "kysely";
import { getAuth, getAuthDatabase } from "../../../../server/auth/auth.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";

export async function POST(request: Request) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
    if (!session) {
      return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json();
    const { purpose, policyVersion, accepted } = body ?? {};
    if (!purpose || !policyVersion || typeof accepted !== "boolean") {
      return NextResponse.json({ message: "Thiếu thông tin consent." }, { status: 400 });
    }

    const userId = session.user.id;
    const status = accepted ? "GRANTED" : "WITHDRAWN";

    // Record consent and initialize UserSettings under tenant context (memoha_runtime)
    await withUserContext(userId, async tx => {
      await tx.request()
        .input("userId", userId)
        .input("purpose", String(purpose).slice(0, 64))
        .input("policyVersion", String(policyVersion).slice(0, 64))
        .input("status", status)
        .query(`
          INSERT INTO dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at)
          VALUES (@userId, @purpose, @policyVersion, @status, SYSUTCDATETIME());

          IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id=@userId)
          BEGIN
            INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled, affiliate_personalization_enabled, affiliate_email_enabled)
            VALUES (@userId, 0, 0, 0);
          END
        `);
    });

    // If required terms accepted, transition to ACTIVE via auth pool
    if (accepted && (purpose === "TERMS_AND_PRIVACY" || purpose === "MANDATORY_TERMS")) {
      await sql`UPDATE dbo.[user] SET account_status='ACTIVE' WHERE id=${userId} AND account_status='PENDING_CONSENT'`.execute(getAuthDatabase());
    }

    return NextResponse.json({ message: "Cập nhật sự đồng ý thành công.", status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi xử lý consent.";
    return NextResponse.json({ message }, { status: 500 });
  }
}
