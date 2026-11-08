import { NextResponse } from "next/server";
import { sql } from "kysely";
import { getAuth, getAuthDatabase } from "../../../../server/auth/auth.ts";
import { withUserContext } from "../../../../server/db/tenant.ts";
import { POLICY_VERSION } from "../../../../server/auth/age-attestation.ts";

export async function POST(request: Request) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
    if (!session) {
      return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ message: "Thiếu thông tin consent." }, { status: 400 });
    }

    const userId = session.user.id;

    // Check if new unbundled consent payload
    const isNewConsent = "termsAccepted" in body || "privacyAccepted" in body;
    const isLegacyConsent = "purpose" in body || "accepted" in body;

    if (isNewConsent && isLegacyConsent) {
      return NextResponse.json({ message: "Thiếu thông tin consent." }, { status: 400 });
    }

    if (isNewConsent) {
      const { termsAccepted, privacyAccepted, policyVersion } = body;
      if (termsAccepted !== true || privacyAccepted !== true) {
        return NextResponse.json(
          { message: "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục." },
          { status: 400 }
        );
      }
      if (policyVersion !== undefined && policyVersion !== POLICY_VERSION) {
        return NextResponse.json(
          { message: "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục." },
          { status: 400 }
        );
      }

      const activePolicyVersion = policyVersion || POLICY_VERSION;

      await withUserContext(userId, async tx => {
        const evidence = JSON.stringify({
          source: "onboarding",
          policyVersion: activePolicyVersion,
          terms: true,
          privacy: true,
          acceptedAt: Date.now(),
        });

        await tx.request()
          .input("userId", userId)
          .input("policyVersion", activePolicyVersion)
          .input("evidence", evidence)
          .query(`
            IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WITH (UPDLOCK, HOLDLOCK) WHERE user_id=@userId)
            BEGIN
              INSERT INTO dbo.UserSettings (user_id, service_reminders_enabled, affiliate_personalization_enabled, affiliate_email_enabled)
              VALUES (@userId, 0, 0, 0);
            END;

            INSERT INTO dbo.ConsentRecords (user_id, purpose, policy_version, status, captured_at, evidence_minimal)
            VALUES
              (@userId, 'TERMS_OF_SERVICE', @policyVersion, 'GRANTED', SYSUTCDATETIME(), @evidence),
              (@userId, 'PERSONAL_DATA_PROCESSING', @policyVersion, 'GRANTED', SYSUTCDATETIME(), @evidence);

            -- Seed canonical 4 groups if user has never been seeded
            IF NOT EXISTS (SELECT 1 FROM dbo.RelationshipGroups WHERE user_id=@userId)
            BEGIN
              INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
              VALUES
                (NEWID(), @userId, N'Gia đình', 'FAMILY'),
                (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
                (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
                (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
            END;

            IF NOT EXISTS (SELECT 1 FROM dbo.UserEventTypeSeedState WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId)
            BEGIN
              INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
              INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
              VALUES
                (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),
                (@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
                (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),
                (@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),
                (@userId,N'Khác',N'Khác','OTHER');
            END;
          `);
      });

      await sql`UPDATE dbo.[user] SET account_status='ACTIVE' WHERE id=${userId} AND account_status='PENDING_CONSENT' AND emailVerified=1`.execute(getAuthDatabase());

      return NextResponse.json({ message: "Cập nhật sự đồng ý thành công.", status: "GRANTED" });
    }

    // Legacy consent branch
    const { purpose, policyVersion, accepted } = body;
    if (!purpose || !policyVersion || typeof accepted !== "boolean") {
      return NextResponse.json({ message: "Thiếu thông tin consent." }, { status: 400 });
    }

    const status = accepted ? "GRANTED" : "WITHDRAWN";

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
          END;

          -- Seed canonical 4 groups if user has never been seeded
          IF NOT EXISTS (SELECT 1 FROM dbo.RelationshipGroups WHERE user_id=@userId)
          BEGIN
            INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
            VALUES
              (NEWID(), @userId, N'Gia đình', 'FAMILY'),
              (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
              (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
              (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
          END;

          IF @status='GRANTED' AND @purpose IN ('TERMS_AND_PRIVACY','MANDATORY_TERMS')
            AND NOT EXISTS (SELECT 1 FROM dbo.UserEventTypeSeedState WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId)
          BEGIN
            INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
            INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
            VALUES
              (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),
              (@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
              (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),
              (@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),
              (@userId,N'Khác',N'Khác','OTHER');
          END;
        `);
    });

    if (accepted && (purpose === "TERMS_AND_PRIVACY" || purpose === "MANDATORY_TERMS")) {
      await sql`UPDATE dbo.[user] SET account_status='ACTIVE' WHERE id=${userId} AND account_status='PENDING_CONSENT'`.execute(getAuthDatabase());
    }

    return NextResponse.json({ message: "Cập nhật sự đồng ý thành công.", status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi xử lý consent.";
    return NextResponse.json({ message }, { status: 500 });
  }
}
