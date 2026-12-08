import type { Campaign, CampaignStatus, Variant, VariantKey } from "@/db/schema";

export type { CampaignStatus, VariantKey };

export interface VariantData {
  key: VariantKey;
  headline: string;
  subheadline: string;
  ctaText: string;
}

export interface CampaignData {
  id: string;
  name: string;
  slug: string;
  status: CampaignStatus;
  isSample: boolean;
  createdAt: string;
  variants: VariantData[];
}

export function toVariantData(variant: Variant): VariantData {
  return {
    key: variant.key,
    headline: variant.headline,
    subheadline: variant.subheadline,
    ctaText: variant.ctaText,
  };
}

export function toCampaignData(
  campaign: Campaign,
  campaignVariants: Variant[],
): CampaignData {
  return {
    id: campaign.id,
    name: campaign.name,
    slug: campaign.slug,
    status: campaign.status,
    isSample: campaign.isSample,
    createdAt: campaign.createdAt.toISOString(),
    variants: [...campaignVariants]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(toVariantData),
  };
}
