"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function OnboardingPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!termsAccepted) {
      setError("Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư để tiếp tục.");
      return;
    }
    setPending(true);
    setError("");

    try {
      const res = await fetch("/api/onboarding/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          purpose: "TERMS_AND_PRIVACY",
          policyVersion: "v1.0",
          accepted: true,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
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
          <p className="auth-story-title">Chào mừng bạn.<br />Hãy bắt đầu không gian của bạn.</p>
          <p>Sự riêng tư và an tâm của bạn là ưu tiên hàng đầu tại Memoha.</p>
        </div>
      </aside>

      <section className="auth-card" aria-labelledby="onboarding-title">
        <h1 id="onboarding-title" className="uppercase font-bold tracking-wide">Điều khoản & Sự đồng ý</h1>
        <p className="auth-intro">Vui lòng xem và xác nhận trước khi bắt đầu chăm sóc khu vườn quan hệ của mình.</p>

        <form onSubmit={handleSubmit} aria-busy={pending}>
          <label className="auth-checkbox">
            <input
              type="checkbox"
              required
              checked={termsAccepted}
              onChange={e => setTermsAccepted(e.target.checked)}
            />
            <span>Tôi đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư của Memoha (áp dụng cho người dùng từ 16 tuổi trở lên).</span>
          </label>

          <div className="auth-consent-note">
            <p><strong>Lựa chọn tùy chọn (mặc định tắt):</strong></p>
            <p>Nhắc lịch qua email và gợi ý quà tặng có thể được bật bất cứ lúc nào trong mục Cài đặt.</p>
          </div>

          <button className="auth-submit" disabled={pending || !termsAccepted}>
            {pending ? "Đang hoàn tất…" : "Bắt đầu sử dụng Memoha"}
          </button>
        </form>

        {pending && <span className="memoha-sr-only" role="status">Đang hoàn tất…</span>}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
