import { revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  products: "products",
  categories: "categories",
  banners: "banners",
  settings: "settings",
  coupons: "coupons",
} as const;

export function invalidateCacheTag(...tags: string[]): void {
  try {
    for (const tag of tags) {
      revalidateTag(tag);
    }
  } catch {
    // Safe no-op when invoked outside Next.js request lifecycle (e.g. CLI seed scripts)
  }
}
