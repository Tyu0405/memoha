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

export interface CatalogGiftInput {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  platform: string;
  provider?: string | null;
  affiliateUrl: string;
  originalUrl?: string | null;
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
  tags: Array<{ type: CatalogTagType; text: string; normalizedTag: string }>;
  groups: CatalogGroup[];
}

export interface CatalogPlatform {
  code: string;
  name: string;
  isActive: boolean;
  giftCount: number;
}
