"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const POLICY_VERSION = "2026-11-v1";

export default function OnboardingPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [isAtLeast16, setIsAtLeast16] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAtLeast16 || !termsAccepted || !privacyAccepted) {
      setError(
        "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục."
      );
      return;
    }
    setPending(true);
    setError("");

    try {
      // 1. Gọi /api/onboarding/age để thiết lập cookie memoha_age_attestation v2 (hỗ trợ cả tài khoản OAuth hoặc tài khoản cũ)
      const ageRes = await fetch("/api/onboarding/age", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          isAtLeast16: true,
          termsAccepted: true,
          privacyAccepted: true,
          policyVersion: POLICY_VERSION,
        }),
      });

      if (!ageRes.ok) {
        const ageData = await ageRes.json().catch(() => ({}));
        setError(ageData.message || "Không thể xác nhận độ tuổi và sự đồng ý.");
        return;
      }

      const ageJson = await ageRes.json().catch(() => ({}));
      const ageToken: string | undefined = ageJson.token;

      // 2. Gọi /api/onboarding/consent để lưu ConsentRecords (TERMS_OF_SERVICE, PRIVACY_POLICY, TERMS_AND_PRIVACY) với policyVersion 2026-11-v1
      const res = await fetch("/api/onboarding/consent", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(ageToken ? { "x-age-attestation": ageToken } : {}),
        },
        body: JSON.stringify({
          isAtLeast16: true,
          termsAccepted: true,
          privacyAccepted: true,
          policyVersion: POLICY_VERSION,
          purpose: "TERMS_AND_PRIVACY",
          accepted: true,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Không thể lưu thông tin đồng ý.");
        return;
      }

      router.push("/home");
    } catch {
      setError("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-shell">
      <aside className="auth-story" aria-label="Memoha">
        <Link href="/" className="auth-brand" aria-label="Memoha">
          <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M16 28V14M16 21C8 21 4 16 4 8c8 0 12 5 12 13ZM16 15C16 7 21 4 28 4c0 7-4 11-12 11Z" />
          </svg>
          Memoha
        </Link>
        <div className="auth-story-copy">
          <p className="auth-story-title">
            Chào mừng bạn.
            <br />
            Hãy bắt đầu không gian của bạn.
          </p>
          <p>Sự riêng tư và an tâm của bạn là ưu tiên hàng đầu tại Memoha.</p>
        </div>
      </aside>

      <section className="auth-card" aria-labelledby="onboarding-title">
        <h1 id="onboarding-title" className="uppercase font-bold tracking-wide">
          Điều khoản & Sự đồng ý
        </h1>
        <p className="auth-intro">
          Vui lòng xem và xác nhận từng mục trước khi bắt đầu chăm sóc khu vườn quan hệ của mình.
        </p>

        <form onSubmit={handleSubmit} aria-busy={pending} noValidate>
          <div className="space-y-3 pt-1 text-xs text-stone-700">
            <div className="rounded-xl border border-stone-200 bg-stone-50/90 p-3 text-xs text-stone-600 leading-relaxed">
              Thông tin tài khoản và dữ liệu bạn nhập trên Memoha có thể bao gồm thông tin riêng tư/nhạy cảm về mối quan
              hệ và kỷ niệm cá nhân, chỉ được xử lý để cung cấp không gian lưu trữ riêng tư cho bạn. Tính năng nhắc lịch
              qua email và cá nhân hóa gợi ý quà tặng đều <strong>mặc định tắt</strong> (bạn có thể tự bật trong Cài đặt
              sau khi đăng nhập).
            </div>

            {/* 1. Xác nhận độ tuổi 16+ */}
            <label className="auth-checkbox flex items-start gap-2.5 cursor-pointer min-h-[44px] select-none">
              <input
                type="checkbox"
                name="isAtLeast16"
                required
                checked={isAtLeast16}
                onChange={(e) => setIsAtLeast16(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded border-stone-300 text-[#FA7C48] focus:ring-[#FA7C48]/30 cursor-pointer"
              />
              <span className="leading-snug">
                Tôi xác nhận mình <strong>từ đủ 16 tuổi trở lên</strong>.
              </span>
            </label>

            {/* 2. Đồng ý Điều khoản dịch vụ */}
            <label className="auth-checkbox flex items-start gap-2.5 cursor-pointer min-h-[44px] select-none">
              <input
                type="checkbox"
                name="termsAccepted"
                required
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded border-stone-300 text-[#FA7C48] focus:ring-[#FA7C48]/30 cursor-pointer"
              />
              <span className="leading-snug">
                Tôi đã đọc và đồng ý với{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-stone-900 underline underline-offset-2 hover:text-[#FA7C48]"
                >
                  Điều khoản dịch vụ ↗
                </Link>{" "}
                của Memoha <em>(Phiên bản {POLICY_VERSION})</em>.
              </span>
            </label>

            {/* 3. Đồng ý Chính sách bảo vệ dữ liệu cá nhân */}
            <label className="auth-checkbox flex items-start gap-2.5 cursor-pointer min-h-[44px] select-none">
              <input
                type="checkbox"
                name="privacyAccepted"
                required
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded border-stone-300 text-[#FA7C48] focus:ring-[#FA7C48]/30 cursor-pointer"
              />
              <span className="leading-snug">
                Tôi đã đọc{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-stone-900 underline underline-offset-2 hover:text-[#FA7C48]"
                >
                  Chính sách bảo vệ dữ liệu cá nhân ↗
                </Link>{" "}
                và đồng ý để Memoha xử lý dữ liệu cá nhân (bao gồm dữ liệu riêng tư/nhạy cảm do tôi tự nhập) nhằm cung
                cấp dịch vụ lưu trữ và quản lý mối quan hệ theo yêu cầu của tôi <em>(Phiên bản {POLICY_VERSION})</em>.
              </span>
            </label>
          </div>

          <div className="auth-consent-note">
            <p>
              <strong>Lựa chọn tùy chọn (mặc định tắt):</strong>
            </p>
            <p>Nhắc lịch qua email và gợi ý quà tặng có thể được bật bất cứ lúc nào trong mục Cài đặt.</p>
          </div>

          <button className="auth-submit" disabled={pending}>
            {pending ? "Đang hoàn tất…" : "Bắt đầu sử dụng Memoha"}
          </button>
        </form>

        {pending && (
          <span className="memoha-sr-only" role="status">
            Đang hoàn tất…
          </span>
        )}
        {error && <p role="alert">{error}</p>}

        <div className="mt-4 pt-3 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>Phiên bản chính sách: {POLICY_VERSION}</span>
          <div className="flex items-center gap-3">
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-stone-800"
            >
              Chính sách bảo vệ dữ liệu
            </Link>
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-stone-800"
            >
              Điều khoản dịch vụ
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
