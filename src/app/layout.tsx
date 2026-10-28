import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { QuickBlur } from "../components/privacy/quick-blur.tsx";

const gardenFont = localFont({ src: "./fonts/Lora-Variable.ttf", variable: "--font-garden", display: "swap" });
export const metadata: Metadata = { title: "Memoha" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={gardenFont.variable} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('memoha.quick-blur')==='1')document.documentElement.dataset.quickBlur='true'}catch{}" }} /></head><body>{children}<QuickBlur /></body></html>;
}
