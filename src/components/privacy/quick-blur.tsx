"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const storageKey = "memoha.quick-blur";
const privateRoutes = ["/", "/relationships", "/timeline", "/events", "/gifts", "/gift-ideas", "/settings"];

export function QuickBlur() {
  const pathname = usePathname();
  const [blurred, setBlurred] = useState(false);
  const visible = privateRoutes.some(route => route === "/" ? pathname === route : pathname === route || pathname.startsWith(`${route}/`));

  useEffect(() => {
    const enabled = sessionStorage.getItem(storageKey) === "1";
    setBlurred(enabled);
    document.documentElement.dataset.quickBlur = enabled ? "true" : "false";
  }, []);

  function toggle() {
    const next = !blurred;
    sessionStorage.setItem(storageKey, next ? "1" : "0");
    document.documentElement.dataset.quickBlur = next ? "true" : "false";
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
