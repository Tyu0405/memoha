export type CatalogTagType = "LIKE" | "TABOO";
export type CatalogGroup = "Gia đình" | "Người thương" | "Bạn thân" | "Bạn bè";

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
