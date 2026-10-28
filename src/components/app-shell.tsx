"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { QuickBlur } from "./privacy/quick-blur.tsx";

const userLinks = [
  ["/", "Trang chủ"], ["/relationships", "Mối quan hệ"], ["/events", "Sự kiện"],
  ["/timeline", "Dòng thời gian"], ["/gifts", "Quà tặng"], ["/gift-ideas", "Gợi ý quà"], ["/settings", "Cài đặt"],
];

export function AppShell({ children, section }: { children: React.ReactNode; section: "user" | "catalog" }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = section === "catalog" ? [["/catalog", "Danh mục quà tặng"]] : userLinks;

  return <div className="app-shell">
    <a className="app-skip-link" href="#app-content">Đến nội dung chính</a>
    <header className="app-header">
      <Link className="app-brand" href={section === "catalog" ? "/catalog" : "/"} aria-label="Memoha">
        <svg width="24" height="28" viewBox="0 0 24 28" fill="none" aria-hidden="true"><path d="M12 25V12M12 18C4 18 2 12 3 5c7 0 10 5 9 13ZM12 13c0-7 4-10 10-10 0 7-3 11-10 10Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Memoha
      </Link>
      <div className="app-header-controls">
        <QuickBlur />
        <button className="app-menu-button" type="button" aria-controls="app-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? "Đóng điều hướng" : "Mở điều hướng"}</button>
      </div>
      <nav id="app-navigation" className="app-navigation" aria-label="Điều hướng chính" data-open={menuOpen}>
        {links.map(([href, label]) => <Link key={href} href={href} aria-current={(href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)) ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>)}
      </nav>
    </header>
    <div className="app-content" id="app-content" tabIndex={-1}>{children}</div>
  </div>;
}
