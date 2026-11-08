"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const modes = {
  login: { title: "Đăng nhập", action: "Đăng nhập", intro: "Chào bạn trở lại. Một chút quan tâm bắt đầu từ đây.", endpoint: "sign-in/email" },
  signup: { title: "Đăng ký", action: "Đăng ký", intro: "Tạo một không gian riêng cho những mối quan hệ của bạn.", endpoint: "sign-up/email", success: "Kiểm tra email để xác minh tài khoản trước khi đăng nhập." },
  forgot: { title: "Quên mật khẩu?", action: "Gửi link đặt lại", intro: "Nhập email của bạn. Chúng tôi sẽ gửi hướng dẫn để bạn bắt đầu lại.", endpoint: "request-password-reset", success: "Nếu email có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu." },
  reset: { title: "Đặt mật khẩu mới", action: "Đổi mật khẩu", intro: "Chọn mật khẩu mới để tiếp tục hành trình của bạn.", endpoint: "reset-password", success: "Mật khẩu đã đổi. Vui lòng đăng nhập lại." },
};

export default function AuthForm({ mode, resetToken }: { mode: keyof typeof modes; resetToken?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setMessage(""); setError("");
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    let ageToken: string | undefined;
    if (mode === "signup") {
      try {
        const isChecked = form.querySelector<HTMLInputElement>('input[name="isAtLeast16"]')?.checked ?? false;
        const ageRes = await fetch("/api/onboarding/age", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ isAtLeast16: isChecked }),
        });
        if (!ageRes.ok) {
          setError("Yêu cầu xác nhận độ tuổi từ 16 trở lên trước khi đăng ký.");
          setPending(false);
          return;
        }
        const ageJson = await ageRes.json();
        ageToken = ageJson.token;
      } catch {
        setError("Không thể xác minh độ tuổi. Vui lòng thử lại.");
        setPending(false);
        return;
      }
    }

    const body = mode === "reset"
      ? { newPassword: data.password, token: resetToken }
      : { ...data, ...(ageToken ? { ageAttestation: ageToken } : {}), ...(mode === "signup" ? { callbackURL: "/login" } : {}), ...(mode === "forgot" ? { redirectTo: "/reset-password" } : {}) };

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
        const result = await response.json();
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
        setTimeout(() => router.replace("/login"), 1200);
        return;
      }
      setMessage(modes[mode].success);
      if (mode !== "forgot") form.reset();
      if (mode === "reset") window.history.replaceState(null, "", "/reset-password");
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally { setPending(false); }
  }

  const invalidReset = mode === "reset" && !resetToken;

  return (
    <main className="auth-shell">
      <aside className="auth-story" aria-label="Memoha">
        <Link href="/login" className="auth-brand" aria-label="Memoha — Đăng nhập">
          <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M16 28V14M16 21C8 21 4 16 4 8c8 0 12 5 12 13ZM16 15C16 7 21 4 28 4c0 7-4 11-12 11Z" />
          </svg>
          Memoha
        </Link>
        <div className="auth-story-copy">
          <p className="auth-story-title">Dành một chút nhớ.<br />Giữ một mối thân.</p>
          <p>Mỗi mối quan hệ là một khu vườn nhỏ.<br />Một lời hỏi thăm cũng có thể làm nó xanh hơn.</p>
        </div>
        <p className="auth-story-note">Một không gian riêng cho những người bạn trân trọng.</p>
      </aside>
      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="uppercase font-bold tracking-wide">{modes[mode].title}</h1>
        <p className="auth-intro">{modes[mode].intro}</p>
        {invalidReset ? (
          <p role="alert">Link không hợp lệ, đã dùng hoặc hết hạn. Hãy yêu cầu link mới.</p>
        ) : (
          <form method="post" onSubmit={submit} aria-busy={pending}>
            {mode === "signup" && <label>Tên hiển thị<input name="name" required maxLength={255} autoComplete="name" /></label>}
            {mode !== "reset" && <label>Email<input name="email" type="email" required autoComplete="email" maxLength={255} /></label>}
            {mode !== "forgot" && (
              <label>
                {mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}
                <input name="password" type="password" required minLength={6} maxLength={64} autoComplete={mode === "login" ? "current-password" : "new-password"} aria-describedby="password-help" />
              </label>
            )}
            {mode !== "forgot" && <p id="password-help" className="auth-help">6–64 ký tự, có thể dùng Unicode và khoảng trắng.</p>}
            {mode === "signup" && (
              <label className="auth-checkbox">
                <input name="isAtLeast16" type="checkbox" defaultChecked required />
                <span>Tôi xác nhận từ 16 tuổi trở lên</span>
              </label>
            )}
            <button className="auth-submit" disabled={pending || (mode === "reset" && !!message)}>{pending ? "Đang xử lý…" : modes[mode].action}</button>
          </form>
        )}
        {pending && <span className="memoha-sr-only" role="status">Đang xử lý…</span>}
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        {invalidReset && <Link href="/forgot-password" className="auth-recovery">Yêu cầu link mới</Link>}
        <nav aria-label="Tài khoản">
          <Link href="/login" aria-current={mode === "login" ? "page" : undefined}>Đăng nhập</Link>
          <Link href="/signup" aria-current={mode === "signup" ? "page" : undefined}>Đăng ký</Link>
          <Link href="/forgot-password" aria-current={mode === "forgot" ? "page" : undefined}>Quên mật khẩu?</Link>
        </nav>
        {mode === "signup" && (
          <p className="auth-help auth-age-note">Memoha dành cho người từ 16 tuổi. Sau khi xác minh email, bạn cần hoàn tất xác nhận tuổi và đồng ý trước khi sử dụng.</p>
        )}
      </section>
    </main>
  );
}
