"use client";

import { Sparkles, ExternalLink, Bookmark, Gift } from "lucide-react";

export interface DiscoveryItem {
  id: string;
  title: string;
  platform: string;
  hasExpress?: boolean;
  price: string;
  tag: "Xu hướng" | "Gợi ý";
  url: string;
  imageUrl?: string | null;
}

export const CANONICAL_DISCOVERY_ITEMS: DiscoveryItem[] = [
  {
    id: "disc-1",
    title: "Túi xách da mềm màu trắng",
    platform: "Shopee Mall",
    hasExpress: false,
    price: "690.000 ₫",
    tag: "Xu hướng",
    url: "https://shopee.vn/search?keyword=t%C3%BAi%20x%C3%A1ch%20da%20m%E1%BB%81m",
    imageUrl: null,
  },
  {
    id: "disc-2",
    title: "Túi tote canvas trắng ngà",
    platform: "Tiki",
    hasExpress: false,
    price: "259.000 ₫",
    tag: "Gợi ý",
    url: "https://tiki.vn/search?q=tui%20tote%20canvas",
    imageUrl: null,
  },
  {
    id: "disc-3",
    title: "Nồi chiên không dầu mini 4L",
    platform: "Shopee Mall",
    hasExpress: true,
    price: "1.290.000 ₫",
    tag: "Xu hướng",
    url: "https://shopee.vn/search?keyword=noi%20chien%20khong%20dau%20mini",
    imageUrl: null,
  },
];

interface CatalogDiscoveryProps {
  items?: DiscoveryItem[];
  onSaveIdea?: (item: DiscoveryItem) => void;
}

export function CatalogDiscovery({
  items = CANONICAL_DISCOVERY_ITEMS,
  onSaveIdea,
}: CatalogDiscoveryProps) {
  const displayItems = items.length > 0 ? items : CANONICAL_DISCOVERY_ITEMS;

  return (
    <section aria-label="Khám phá thêm quà" className="mt-12 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#c2410c]" />
          <h2 className="text-xl font-semibold text-foreground">
            Khám phá thêm quà
          </h2>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          Vài món đang được yêu thích, có thể bạn sẽ cần.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {displayItems.map((item) => (
          <div
            key={item.id}
            className="flex flex-col rounded-2xl border border-border/70 bg-white overflow-hidden shadow-xs hover:shadow-soft transition-all"
          >
            {/* Image / Graphic container */}
            <div className={`${item.imageUrl ? "h-48" : "h-16"} w-full bg-[#f7f0ea] flex items-center justify-center relative overflow-hidden`}>
              {item.imageUrl ? (
                <>
                <Gift aria-hidden="true" className="absolute h-8 w-8 text-[#83766b]/80" />
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="relative h-full w-full object-cover"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.parentElement?.classList.replace("h-48", "h-16");
                  }}
                />
                </>
              ) : (
                <Gift className="h-12 w-12 text-[#83766b]/80 stroke-[1.5]" />
              )}
            </div>

            {/* Body */}
            <div className="p-4 flex flex-col flex-1 gap-2">
              {/* Tag row */}
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full bg-[#f6eadf] text-[#5f554d] px-2.5 py-0.5 text-[0.7rem] font-medium">
                  {item.tag}
                </span>
                <span className="text-muted-foreground text-[0.7rem] flex items-center gap-1 font-medium">
                  <Sparkles className="h-3 w-3 text-[#b47118]" /> Sponsor
                </span>
              </div>

              {/* Title */}
              <p className="font-semibold text-sm text-foreground line-clamp-2 mt-1 min-h-10" title={item.title}>
                {item.title}
              </p>

              {/* Platform */}
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <span>{item.platform}</span>
                {item.hasExpress && (
                  <span className="flex items-center gap-0.5 text-[#b47118] text-[0.7rem]">
                    🛵 Hỏa tốc
                  </span>
                )}
              </p>

              {/* Price */}
              <p className="text-sm font-semibold text-foreground mt-1">
                {item.price}
              </p>

              {/* Buttons */}
              <div className="mt-auto pt-3 space-y-2">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full rounded-xl bg-terracotta hover:bg-[#ea6a30] text-white py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Xem nơi bán</span>
                </a>
                {onSaveIdea && (
                  <button
                    type="button"
                    onClick={() => onSaveIdea(item)}
                    className="w-full rounded-xl border border-border/80 bg-white hover:bg-muted/50 text-foreground py-2 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Lưu vào ý tưởng</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
