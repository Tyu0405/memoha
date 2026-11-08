"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const POLICY_VERSION = "2026-11-v1";

const modes = {
  login: {
    title: "Đăng nhập",
    action: "Đăng nhập",
    intro: "Chào bạn trở lại. Một chút quan tâm bắt đầu từ đây.",
    endpoint: "sign-in/email",
  },
  signup: {
    title: "Đăng ký",
    action: "Đăng ký",
    intro: "Tạo một không gian riêng cho những mối quan hệ của bạn.",
    endpoint: "sign-up/email",
    success: "Kiểm tra email để xác minh tài khoản trước khi đăng nhập.",
  },
  forgot: {
    title: "Quên mật khẩu?",
    action: "Gửi link đặt lại",
    intro: "Nhập email của bạn. Chúng tôi sẽ gửi hướng dẫn để bạn bắt đầu lại.",
    endpoint: "request-password-reset",
    success: "Nếu email có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.",
  },
  reset: {
    title: "Đặt mật khẩu mới",
    action: "Đổi mật khẩu",
    intro: "Chọn mật khẩu mới để tiếp tục hành trình của bạn.",
    endpoint: "reset-password",
    success: "Mật khẩu đã đổi. Vui lòng đăng nhập lại.",
  },
};

export default function AuthForm({ mode, resetToken }: { mode: keyof typeof modes; resetToken?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const [isAtLeast16, setIsAtLeast16] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = event.currentTarget;
    const rawData = Object.fromEntries(new FormData(form));

    let ageToken: string | undefined;
    if (mode === "signup") {
      if (!isAtLeast16 || !termsAccepted || !privacyAccepted) {
        setError(
          "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục."
        );
        setPending(false);
        return;
      }

      try {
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
          const errJson = await ageRes.json().catch(() => ({}));
          setError(
            errJson.message ||
              "Vui lòng xác nhận bạn từ đủ 16 tuổi trở lên và tích chọn đồng ý riêng với Điều khoản dịch vụ cùng Chính sách bảo vệ dữ liệu cá nhân để tiếp tục."
          );
          setPending(false);
          return;
        }
        const ageJson = await ageRes.json();
        ageToken = ageJson.token;
      } catch {
        setError("Không thể xác minh độ tuổi và sự đồng ý. Vui lòng thử lại.");
        setPending(false);
        return;
      }
    }

    const { isAtLeast16: _a, termsAccepted: _t, privacyAccepted: _p, acceptTerms: _at, acceptPrivacy: _ap, ...cleanData } = rawData;

    const body =
      mode === "reset"
        ? { newPassword: cleanData.password, token: resetToken }
        : {
            ...cleanData,
            ...(ageToken ? { ageAttestation: ageToken } : {}),
            ...(mode === "signup" ? { callbackURL: "/login" } : {}),
            ...(mode === "forgot" ? { redirectTo: "/reset-password" } : {}),
          };

    try {
      const response = await fetch(`/api/auth/${modes[mode].endpoint}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(ageToken ? { "x-age-attestation": ageToken } : {}),
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        if (response.status === 429) setError("Bạn đã thử quá nhiều lần. Vui lòng đợi một phút.");
        else if (result.code === "EMAIL_NOT_VERIFIED") setError("Vui lòng xác minh email trước khi đăng nhập.");
        else if (mode === "reset") setError("Link không hợp lệ, đã dùng hoặc hết hạn. Hãy yêu cầu link mới.");
        else setError(result.message || "Không thể hoàn tất. Vui lòng kiểm tra thông tin và thử lại.");
        return;
      }
      const result = await response.json();
      if (mode === "login") {
        if (result.user?.account_status === "ACTIVE") router.replace("/home");
        else if (result.user?.account_status === "PENDING_CONSENT") router.replace("/onboarding");
        else setError("Tài khoản chưa thể sử dụng. Vui lòng liên hệ hỗ trợ.");
        return;
      }
      if (mode === "signup") {
        setMessage(modes.signup.success);
        form.reset();
        setIsAtLeast16(false);
        setTermsAccepted(false);
        setPrivacyAccepted(false);
        setTimeout(() => router.replace("/login"), 1200);
        return;
      }
      setMessage(modes[mode].success);
      if (mode !== "forgot") form.reset();
      if (mode === "reset") window.history.replaceState(null, "", "/reset-password");
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  const invalidReset = mode === "reset" && !resetToken;

  return (
    <main className="auth-shell">
      <aside className="auth-story" aria-label="Memoha">
        <Link href="/" className="auth-brand" aria-label="Memoha — Trang chủ">
          <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M16 28V14M16 21C8 21 4 16 4 8c8 0 12 5 12 13ZM16 15C16 7 21 4 28 4c0 7-4 11-12 11Z" />
          </svg>
          Memoha
        </Link>
        <div className="auth-story-copy">
          <p className="auth-story-title">
            Dành một chút nhớ.
            <br />
            Giữ một mối thân.
          </p>
          <p>
            Mỗi mối quan hệ là một khu vườn nhỏ.
            <br />
            Một lời hỏi thăm cũng có thể làm nó xanh hơn.
          </p>
        </div>
        <p className="auth-story-note">Một không gian riêng cho những người bạn trân trọng.</p>
      </aside>
      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="uppercase font-bold tracking-wide">
          {modes[mode].title}
        </h1>
        <p className="auth-intro">{modes[mode].intro}</p>
        {invalidReset ? (
          <p role="alert">Link không hợp lệ, đã dùng hoặc hết hạn. Hãy yêu cầu link mới.</p>
        ) : (
          <form method="post" onSubmit={submit} aria-busy={pending} noValidate={mode === "signup"}>
            {mode === "signup" && (
              <label>
                Tên hiển thị
                <input name="name" required maxLength={255} autoComplete="name" />
              </label>
            )}
            {mode !== "reset" && (
              <label>
                Email
                <input name="email" type="email" required autoComplete="email" maxLength={255} />
              </label>
            )}
            {mode !== "forgot" && (
              <label>
                {mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  maxLength={64}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  aria-describedby="password-help"
                />
              </label>
            )}
            {mode !== "forgot" && <p id="password-help" className="auth-help">6–64 ký tự, có thể dùng Unicode và khoảng trắng.</p>}

            {mode === "signup" && (
              <div className="space-y-3 pt-2 text-xs text-stone-700">
                <div className="rounded-xl border border-stone-200 bg-stone-50/90 p-3 text-xs text-stone-600 leading-relaxed">
                  Thông tin tài khoản và dữ liệu bạn nhập trên Memoha có thể bao gồm thông tin riêng tư/nhạy cảm về mối
                  quan hệ và kỷ niệm cá nhân, chỉ được xử lý để cung cấp không gian lưu trữ riêng tư cho bạn. Tính năng
                  nhắc lịch qua email và cá nhân hóa gợi ý quà tặng đều <strong>mặc định tắt</strong> (bạn có thể tự bật
                  trong Cài đặt sau khi đăng nhập).
                </div>

                {/* 1. Xác nhận độ tuổi 16+ */}
                <label className="auth-checkbox flex items-start gap-2.5 cursor-pointer min-h-[44px] select-none">
                  <input
                    type="checkbox"
                    name="isAtLeast16"
                    checked={isAtLeast16}
                    onChange={(e) => setIsAtLeast16(e.target.checked)}
                    required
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
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    required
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
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    required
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
                    và đồng ý để Memoha xử lý dữ liệu cá nhân (bao gồm dữ liệu riêng tư/nhạy cảm do tôi tự nhập) nhằm
                    cung cấp dịch vụ lưu trữ và quản lý mối quan hệ theo yêu cầu của tôi{" "}
                    <em>(Phiên bản {POLICY_VERSION})</em>.
                  </span>
                </label>
              </div>
            )}

            <button className="auth-submit" disabled={pending || (mode === "reset" && !!message)}>
              {pending ? "Đang xử lý…" : modes[mode].action}
            </button>
          </form>
        )}
        {pending && (
          <span className="memoha-sr-only" role="status">
            Đang xử lý…
          </span>
        )}
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        {invalidReset && (
          <Link href="/forgot-password" className="auth-recovery">
            Yêu cầu link mới
          </Link>
        )}
        <nav aria-label="Tài khoản">
          <Link href="/login" aria-current={mode === "login" ? "page" : undefined}>
            Đăng nhập
          </Link>
          <Link href="/signup" aria-current={mode === "signup" ? "page" : undefined}>
            Đăng ký
          </Link>
          <Link href="/forgot-password" aria-current={mode === "forgot" ? "page" : undefined}>
            Quên mật khẩu?
          </Link>
        </nav>

        <div className="mt-4 pt-3 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>Memoha dành cho người từ đủ 16 tuổi trở lên.</span>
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
