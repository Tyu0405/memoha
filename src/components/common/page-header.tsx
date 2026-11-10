"use client";

import type { ReactNode } from "react";

export interface PageHeaderProps {
  icon?: ReactNode;
  title: string;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  icon,
  title,
  badge,
  description,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`mb-6 md:mb-8 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Hàng 1: Icon + H1 + Badge */}
          <div className="flex items-center gap-3 flex-wrap">
            {icon && (
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-[#E86C3A] flex items-center justify-center shrink-0 aspect-square shadow-2xs">
                {icon}
              </div>
            )}
            <h1 className="text-2xl md:text-3xl font-heading font-bold text-stone-900 tracking-tight truncate">
              {title}
            </h1>
            {badge && (
              <span className="inline-flex items-center justify-center rounded-full bg-orange-100/80 text-[#E86C3A] px-2.5 py-0.5 text-xs font-semibold shrink-0">
                {badge}
              </span>
            )}
          </div>

          {/* Hàng 2: Mô tả phụ */}
          {description && (
            <p className="text-sm text-stone-500 mt-1.5 leading-relaxed font-sans">
              {description}
            </p>
          )}
        </div>

        {/* Hàng 3 (hoặc cột phải trên Desktop): Cụm nút hành động */}
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 mt-1 sm:mt-0 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
