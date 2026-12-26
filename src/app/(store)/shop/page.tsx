import React from "react";
import type { Metadata } from "next";
import { ShopCatalogClient } from "@/components/store/ShopCatalogClient";
import { listBanners } from "@/services/bannerService";
import { listCategories } from "@/services/categoryService";
import { listCachedStoreProducts } from "@/services/productService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Collection | NAQSH",
  description:
    "Explore the complete NAQSH collection of premium Panjabi, Kurta Pajama, and Pathani designs.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    sort?: string;
    page?: string;
    size?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: string;
  }>;
}) {
  const sp = await searchParams;
  const search = sp.search || "";
  const size = sp.size?.trim().toUpperCase() || "";
  const minPrice = sp.minPrice && Number(sp.minPrice) > 0 ? Number(sp.minPrice) : undefined;
  const maxPrice = sp.maxPrice && Number(sp.maxPrice) > 0 ? Number(sp.maxPrice) : undefined;
  const inStockOnly = sp.inStock === "true";
  const sort =
    sp.sort === "price_asc" ||
    sp.sort === "price_desc" ||
    sp.sort === "name" ||
    sp.sort === "newest"
      ? sp.sort
      : "featured";
  const page = Math.max(1, Number(sp.page || 1));

  const [categories, promoBanners, productsData] = await Promise.all([
    listCategories({ activeOnly: true }).catch(() => []),
    listBanners({ activeOnly: true, placement: "promo" }).catch(() => []),
    listCachedStoreProducts({
      search: search || undefined,
      size: size || undefined,
      minPrice,
      maxPrice,
      inStockOnly,
      sort,
      page,
      pageSize: 8,
      publishedOnly: true,
    }).catch(() => ({
      items: [],
      total: 0,
      page,
      pageSize: 8,
      totalPages: 0,
    })),
  ]);

  return (
    <ShopCatalogClient
      title="The Eid 2027 Collection"
      description="Premium Panjabi, kurta pajama, and Pathani silhouettes crafted in breathable Armani fabric. All prices include VAT."
      categories={categories}
      promoBanners={promoBanners}
      initialSearch={search}
      initialSort={sort}
      initialSize={size}
      initialMinPrice={minPrice}
      initialMaxPrice={maxPrice}
      initialInStock={inStockOnly}
      productsData={productsData}
      basePath="/shop"
    />
  );
}
