import type sql from "mssql";
import type { OnboardingTourResponse, OnboardingTourStatus } from "./types.ts";

export const TOUR_STATUSES = ["NOT_STARTED", "COMPLETED", "SKIPPED"] as const;
const ALLOWED_STATUS_SET = new Set<string>(TOUR_STATUSES);

export function isValidTourStatus(status: unknown): status is OnboardingTourStatus {
  return typeof status === "string" && ALLOWED_STATUS_SET.has(status);
}

export function isAllowedTourOrigin(request: Request): boolean {
  const rawOrigin = request.headers.get("origin");
  if (!rawOrigin) return false;
  let originUrl: string;
  try {
    const parsed = new URL(rawOrigin);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      return false;
    }
    originUrl = parsed.origin.toLowerCase();
  } catch {
    return false;
  }

  const trusted = new Set<string>();
  if (process.env.BETTER_AUTH_URL) {
    try {
      trusted.add(new URL(process.env.BETTER_AUTH_URL).origin.toLowerCase());
    } catch {}
  }

  if (trusted.size === 0 || process.env.NODE_ENV === "test") {
    try {
      trusted.add(new URL(request.url).origin.toLowerCase());
    } catch {}
  }

  return trusted.has(originUrl);
}

export async function getOnboardingTourStatus(
  tx: sql.Transaction,
  userId: string,
): Promise<OnboardingTourResponse> {
  const result = await tx.request()
    .input("userId", userId)
    .query<{ onboarding_tour_status: string; onboarding_tour_updated_at: Date | null }>(
      "SELECT onboarding_tour_status, onboarding_tour_updated_at FROM dbo.UserSettings WHERE user_id=@userId;"
    );

  const row = result.recordset[0];
  if (!row) {
    return {
      status: "NOT_STARTED",
      updatedAt: null,
    };
  }

  return {
    status: (row.onboarding_tour_status as OnboardingTourStatus) || "NOT_STARTED",
    updatedAt: row.onboarding_tour_updated_at ? new Date(row.onboarding_tour_updated_at).toISOString() : null,
  };
}

export async function updateOnboardingTourStatus(
  tx: sql.Transaction,
  userId: string,
  status: OnboardingTourStatus,
): Promise<OnboardingTourResponse> {
  const result = await tx.request()
    .input("userId", userId)
    .input("status", status)
    .query<{ onboarding_tour_status: string; onboarding_tour_updated_at: Date | null }>(`
      IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@userId)
        INSERT dbo.UserSettings(user_id) VALUES(@userId);
      UPDATE dbo.UserSettings
      SET onboarding_tour_status=@status, onboarding_tour_updated_at=SYSUTCDATETIME()
      WHERE user_id=@userId AND onboarding_tour_status<>@status;
      SELECT onboarding_tour_status, onboarding_tour_updated_at
      FROM dbo.UserSettings WHERE user_id=@userId;
    `);

  const row = result.recordset[0];
  if (!row) {
    throw new Error("Không thể cập nhật trạng thái hướng dẫn.");
  }

  return {
    status: (row.onboarding_tour_status as OnboardingTourStatus) || status,
    updatedAt: row.onboarding_tour_updated_at ? new Date(row.onboarding_tour_updated_at).toISOString() : null,
  };
}
