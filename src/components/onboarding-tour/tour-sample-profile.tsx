"use client";

import React from "react";
import { Sparkles, Calendar, FileText, Heart, Info, Pencil, Trash2 } from "lucide-react";

export function TourSampleProfile() {
  return (
    <div className="rounded-3xl bg-card border-2 border-dashed border-primary/40 p-6 md:p-8 space-y-6 shadow-soft relative overflow-hidden">
      {/* Sample Banner Badge */}
      <div className="flex items-center justify-between rounded-xl bg-orange-50 border border-orange-200/80 px-3.5 py-2 text-xs text-orange-950">
        <span className="flex items-center gap-1.5 font-semibold">
          <Info className="h-4 w-4 text-terracotta shrink-0" />
          Hồ sơ minh họa mẫu (Demo)
        </span>
        <span className="text-[11px] text-stone-500 hidden sm:inline">
          Dữ liệu trực quan phục vụ hướng dẫn · Không lưu vào cơ sở dữ liệu
        </span>
      </div>

      {/* Profile Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 shrink-0 rounded-full bg-primary-soft text-primary font-bold text-xl flex items-center justify-center select-none shadow-xs">
            MM
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl md:text-2xl font-heading font-bold text-foreground">
                Mẹ Mai
                <span className="text-muted-foreground font-normal ml-1.5 text-base md:text-lg">
                  (Mai Thị Hoa)
                </span>
              </h2>
            </div>
            <span className="inline-block mt-1 rounded-full bg-primary-soft text-primary px-3 py-0.5 text-xs font-medium">
              Gia đình
            </span>
          </div>
        </div>

        {/* STEP 7 ANCHOR: rel-greeting-quiz-actions */}
        <div data-tour="rel-greeting-quiz-actions" className="flex items-center gap-2 flex-wrap rounded-2xl p-1 bg-stone-50/50">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/40 bg-soft-orange/30 px-3 py-1.5 text-xs font-semibold text-terracotta transition-colors shadow-2xs cursor-default"
            title="Nút minh họa trong hướng dẫn"
          >
            <Sparkles className="h-3.5 w-3.5 text-terracotta" />
            Viết lời chúc AI
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary transition-colors shadow-2xs cursor-default"
            title="Nút minh họa trong hướng dẫn"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Trắc nghiệm 1 phút
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 py-1.5 text-xs font-medium text-foreground opacity-60 cursor-default"
          >
            <Pencil className="h-3 w-3 text-muted-foreground" />
            Sửa
          </button>
        </div>
      </div>

      {/* STEP 5 ANCHOR: rel-birthday-notes */}
      <div data-tour="rel-birthday-notes" className="space-y-4 rounded-2xl bg-[#FAF6F0]/80 p-4 border border-border/50">
        {/* Ghi chú riêng tư */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-heading font-semibold text-foreground">
            <FileText className="h-3.5 w-3.5 text-primary" />
            Ghi chú riêng tư
          </div>
          <p className="text-sm text-foreground/85 leading-relaxed">
            Mẹ thích hoa sen và cà phê phin ít đường mỗi sáng. Hay bị đau mỏi lưng khi trời lạnh.
          </p>
        </div>

        {/* Ngày sinh */}
        <div className="space-y-1.5 pt-2 border-t border-border/40">
          <div className="flex items-center gap-1.5 text-xs font-heading font-semibold text-foreground">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            Ngày sinh Âm &amp; Dương lịch
          </div>
          <p className="text-sm text-foreground/85">
            Ngày 15 tháng 8 (Dương lịch) · Tương ứng 18/07 Âm lịch (Giáp Thìn)
          </p>
        </div>
      </div>

      {/* STEP 6 ANCHOR: rel-likes-taboos */}
      <div data-tour="rel-likes-taboos" className="space-y-3 rounded-2xl bg-[#FAF6F0]/80 p-4 border border-border/50">
        <div className="flex items-center justify-between">
          <span className="text-xs font-heading font-semibold text-foreground">
            Sở thích (LIKE) &amp; Điều kiêng kỵ (TABOO)
          </span>
          <span className="text-[11px] text-stone-500 font-medium">Được dùng khi gợi ý quà &amp; viết lời chúc</span>
        </div>

        <div className="space-y-2">
          {/* LIKE TAGS */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              💚 Thích: Cà phê phin
            </span>
            <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              💚 Thích: Hoa sen
            </span>
            <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              💚 Thích: Khăn lụa tơ tằm
            </span>
          </div>

          {/* TABOO TAGS */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
              ⛔ Kiêng kỵ: Đồ ngọt gắt
            </span>
            <span className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
              ⛔ Kiêng kỵ: Hải sản sống
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
