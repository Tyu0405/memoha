import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const headingFont = localFont({ src: "./fonts/PlusJakartaSans-Variable.woff2", variable: "--font-heading", display: "swap", weight: "200 800" });
const bodyFont = localFont({ src: [
  { path: "./fonts/BeVietnamPro-Regular.woff2", weight: "400", style: "normal" },
  { path: "./fonts/BeVietnamPro-SemiBold.woff2", weight: "600", style: "normal" },
], variable: "--font-body", display: "swap" });
export const metadata: Metadata = {
  title: "Memoha — Một chút nhớ, một mối thân",
  description: "Ghi lại điều nhỏ, nhớ ngày quan trọng và giữ ấm những mối quan hệ thân thương theo nhịp của bạn.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={`${headingFont.variable} ${bodyFont.variable}`}><body>{children}</body></html>;
}
