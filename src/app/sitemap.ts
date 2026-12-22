import type { MetadataRoute } from "next";
import { listProducts } from "@/services/productService";
import { listCategories } from "@/services/categoryService";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naqshbd.com";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/track-order`, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const [productsRes, categories] = await Promise.all([
      listProducts({ publishedOnly: true, pageSize: 100 }),
      listCategories({ activeOnly: true }),
    ]);

    const productRoutes: MetadataRoute.Sitemap = productsRes.items.map((p) => ({
      url: `${siteUrl}/product/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
      url: `${siteUrl}/category/${c.slug}`,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
