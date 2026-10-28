import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { QuickBlur } from "../components/privacy/quick-blur.tsx";

const headingFont = localFont({ src: "./fonts/PlusJakartaSans-Variable.woff2", variable: "--font-heading", display: "swap", weight: "200 800" });
const bodyFont = localFont({ src: [
  { path: "./fonts/BeVietnamPro-Regular.woff2", weight: "400", style: "normal" },
  { path: "./fonts/BeVietnamPro-SemiBold.woff2", weight: "600", style: "normal" },
], variable: "--font-body", display: "swap" });
export const metadata: Metadata = { title: "Memoha" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={`${headingFont.variable} ${bodyFont.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('memoha.quick-blur')==='1')document.documentElement.dataset.quickBlur='true'}catch{}" }} /></head><body>{children}<QuickBlur /></body></html>;
}
