"use client";

import React from "react";
import { useTour } from "./tour-context.tsx";
import { Sprout, Sparkles, X, Heart, MessageSquare, CalendarDays, Gift, ShieldCheck, MapPin } from "lucide-react";

export function TourWelcomeModal() {
  const { isWelcomeOpen, startTour, skipTour, closeWelcomeModal } = useTour();

  if (!isWelcomeOpen) return null;

  const chapters = [
    { num: 1, title: "Tổng quan khu vườn", icon: Sprout },
    { num: 2, title: "Hồ sơ người thương", icon: Heart },
    { num: 3, title: "Nhật ký tương tác", icon: MessageSquare },
    { num: 4, title: "Lịch Âm & Dương", icon: CalendarDays },
    { num: 5, title: "Bảng quà tặng Kanban", icon: Gift },
    { num: 6, title: "Địa điểm cho những lần gặp gỡ", icon: MapPin },
    { num: 7, title: "Quyền riêng tư & Lịch nhắc", icon: ShieldCheck },
  ];

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-welcome-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1C1410]/70 backdrop-blur-xs transition-opacity"
        onClick={closeWelcomeModal}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg rounded-3xl border border-[#E8DFD8] bg-[#FAF6F0] p-6 sm:p-8 shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={closeWelcomeModal}
          className="absolute right-5 top-5 rounded-full p-1 text-[#6E6259] hover:bg-black/5 hover:text-[#231F1D] transition-colors"
          aria-label="Đóng bảng chào mừng"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Botanical Icon Badge */}
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-terracotta text-white shadow-[0_8px_20px_-4px_rgba(250,124,72,0.4)]">
          <Sprout className="h-8 w-8" />
        </div>

        {/* Title & Subtitle */}
        <div className="text-center space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#2A4034]">
            KHU VƯỜN KẾT NỐI MEMOHA
          </p>
          <h2 id="tour-welcome-title" className="font-heading text-2xl sm:text-3xl font-bold text-[#231F1D] tracking-tight">
            Chào mừng bạn đến với Memoha! 🌿
          </h2>
          <p className="text-xs sm:text-sm text-[#231F1D]/80 leading-relaxed max-w-md mx-auto">
            Một không gian ấm áp giúp bạn gom góp điều nhỏ cho người bạn thương. Hãy cùng dạo qua <strong>7 chặng nhanh (khoảng 2 phút)</strong> để làm quen với khu vườn nhé!
          </p>
        </div>

        {/* 6 Chapter Grid */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 text-left">
          {chapters.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.num}
                className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD8]/80 bg-white/70 p-2.5 shadow-2xs"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-orange-100 text-terracotta">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold text-[#2A4034] block">Chặng {c.num}</span>
                  <span className="text-xs font-medium text-[#231F1D] truncate block">{c.title}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-7 flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-[#E8DFD8]">
          <button
            type="button"
            onClick={skipTour}
            className="w-full sm:w-auto text-center px-4 py-2.5 text-xs font-semibold text-[#6E6259] hover:text-[#231F1D] hover:underline transition-colors"
          >
            Để sau / Tự khám phá
          </button>
          <button
            type="button"
            onClick={() => startTour("initial")}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:opacity-90 transition-opacity"
          >
            <Sparkles className="h-4 w-4" />
            Bắt đầu khám phá (2 phút)
          </button>
        </div>
      </div>
    </div>
  );
}
