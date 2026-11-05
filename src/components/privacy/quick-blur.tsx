"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

const storageKey = "memoha.quick-blur";
const privateRoutes = ["/home", "/relationships", "/timeline", "/events", "/gifts", "/gift-ideas", "/settings"];

export function QuickBlur({ initialBlurred = false }: { initialBlurred?: boolean }) {
  const pathname = usePathname();
  const [blurred, setBlurred] = useState(initialBlurred);
  const visible = privateRoutes.some(route => pathname === route || pathname.startsWith(`${route}/`));

  function toggle() {
    const next = !blurred;
    document.cookie = `${storageKey}=${next ? "1" : "0"}; Path=/; SameSite=Lax`;
    document.querySelector(".app-shell")?.setAttribute("data-quick-blur", next ? "true" : "false");
    setBlurred(next);
  }

  if (!visible) return null;
  return <button type="button" className="memoha-quick-blur-button" onClick={toggle}
    aria-label={blurred ? "Tắt che thông tin riêng tư" : "Bật che thông tin riêng tư"}
    aria-pressed={blurred} aria-describedby="memoha-quick-blur-description"
    title="Chỉ làm mờ trên màn hình; không khóa phiên đăng nhập.">
    {blurred ? "Hiện thông tin" : "Che thông tin"}
    <span id="memoha-quick-blur-description" className="memoha-sr-only">Chế độ này chỉ làm mờ giao diện, không thay thế đăng xuất hay khóa tài khoản.</span>
  </button>;
}
