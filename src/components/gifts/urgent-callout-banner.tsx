"use client";

import { Bell, Sparkles, ExternalLink, Bookmark } from "lucide-react";

export interface UrgentBannerItem {
  title: string;
  platform: string;
  price: string;
  url: string;
  imageUrl?: string;
  suggestedRecipient?: string;
}

const DEFAULT_BANNER_ITEMS: UrgentBannerItem[] = [
  {
    title: "Hộp trà thảo mộc...",
    platform: "Shopee Mall",
    price: "210.000 ₫",
    url: "https://shopee.vn/search?keyword=tra%20thao%20moc",
    suggestedRecipient: "Ba",
  },
  {
    title: "Viên dầu cá Ome...",
    platform: "Tiki",
    price: "420.000 ₫",
    url: "https://tiki.vn/search?q=dau%20ca%20omega%203",
    suggestedRecipient: "Ba",
  },
  {
    title: "Ví da nam thủ cô...",
    platform: "Lazada",
    price: "550.000 ₫",
    url: "https://www.lazada.vn/catalog/?q=vi%20da%20nam",
    suggestedRecipient: "Ba",
  },
];

interface UrgentCalloutBannerProps {
  title?: string;
  targetRelativeName?: string;
  items?: UrgentBannerItem[];
  onSaveIdea?: (item: UrgentBannerItem) => void;
}

export function UrgentCalloutBanner({
  title = "Còn 7 ngày nữa là Sinh nhật Ba, bạn chưa chuẩn bị quà!",
  targetRelativeName = "Ba",
  items = DEFAULT_BANNER_ITEMS,
  onSaveIdea,
}: UrgentCalloutBannerProps) {
  const displayItems = items && items.length >= 3 ? items.slice(0, 3) : DEFAULT_BANNER_ITEMS;

  return (
    <section
      aria-label="Nhắc nhở chuẩn bị quà khẩn cấp"
      className="mb-6 rounded-2xl border border-[#fde8c3] bg-[#fef9ee] p-4 shadow-xs transition-all"
    >
      <div className="flex flex-col gap-1 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#9a6015]">
          <Bell className="h-4 w-4 shrink-0 text-[#b47118]" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#9a6015]/80">
          <span>Gợi ý nhanh cho {targetRelativeName}</span>
          <span>·</span>
          <span>giao hỏa tốc</span>
          <span>·</span>
          <span className="flex items-center gap-0.5 font-medium">
            <Sparkles className="h-3 w-3 text-[#b47118]" /> Sponsor
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {displayItems.map((item, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#fde8c3]/90 bg-white/95 p-3 shadow-xs hover:border-[#f7dfa5] hover:shadow-sm transition-all"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground" title={item.title}>
                {item.title}
              </p>
              <p className="mt-0.5 truncate text-[0.7rem] text-muted-foreground">
                {item.platform} · {item.price}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-border/80 bg-white p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title="Xem nơi bán"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {onSaveIdea && (
                <button
                  type="button"
                  onClick={() => onSaveIdea(item)}
                  className="rounded-lg border border-border/80 bg-white p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  title="Lưu vào ý tưởng"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
