import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const gardenFont = localFont({ src: "./fonts/Lora-Variable.ttf", variable: "--font-garden", display: "swap" });
export const metadata: Metadata = { title: "Memoha" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={gardenFont.variable}><body>{children}</body></html>;
}
