export type CatalogTagType = "LIKE" | "TABOO";

export const CATALOG_GROUPS = [
  "Chung",
  "Gia đình",
  "Người thương",
  "Bạn thân",
  "Bạn bè",
  "Đồng nghiệp",
  "Sếp / Cấp trên",
  "Đối tác / Khách hàng",
  "Cấp dưới",
  "Thầy cô / Mentor",
  "Người lớn tuổi",
  "Trẻ em",
  "Bản thân",
] as const;

export type CatalogGroup = (typeof CATALOG_GROUPS)[number];

export type CatalogPriceRange = "UNDER_300K" | "FROM_300K_TO_1M" | "OVER_1M";
export type CatalogLinkHealthStatus = "OK" | "HEALTHY" | "PRICE_DRIFT" | "OUT_OF_STOCK" | "LINK_BROKEN";

export interface CatalogGiftInput {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  platform: string;
  provider?: string | null;
  affiliateUrl: string;
  originalUrl?: string | null;
  priceEstimateVnd?: number | null;
  priceRange?: CatalogPriceRange | null;
  occasionTag?: string | null;
  seasonTag?: string | null;
  tags?: Array<{ type: CatalogTagType; text: string }>;
  groups?: CatalogGroup[];
}

export interface CatalogGift extends Omit<CatalogGiftInput, "tags" | "groups"> {
  catalogItemId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  provider: string | null;
  affiliateUrl: string;
  originalUrl: string | null;
  isActive: boolean;
  clickCount: number;
  impressionCount?: number;
  saveCount?: number;
  priceEstimateVnd?: number | null;
  previousPriceVnd?: number | null;
  priceRange?: CatalogPriceRange | null;
  occasionTag?: string | null;
  seasonTag?: string | null;
  linkHealthStatus?: CatalogLinkHealthStatus;
  healthStatus?: CatalogLinkHealthStatus;
  lastCheckedAt?: string | null;
  checkNote?: string | null;
  tags: Array<{ type: CatalogTagType; text: string; normalizedTag: string }>;
  groups: CatalogGroup[];
}

export interface CatalogPlatform {
  code: string;
  name: string;
  isActive: boolean;
  giftCount: number;
}
