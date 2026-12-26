import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCatalogClient } from "@/components/store/ShopCatalogClient";
import { listBanners } from "@/services/bannerService";
import { getCategoryBySlug, listCategories } from "@/services/categoryService";
import { listCachedStoreProducts } from "@/services/productService";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) return { title: "Category | NAQSH" };
  return {
    title: `${category.name} | NAQSH`,
    description: category.description || `Explore ${category.name} designs by NAQSH.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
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
  const { slug } = await params;
  const sp = await searchParams;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) notFound();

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
      categorySlug: slug,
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
      title={category.name}
      description={
        category.description || `Explore ${category.name} designs by NAQSH.`
      }
      categories={categories}
      promoBanners={promoBanners}
      activeCategorySlug={slug}
      initialSearch={search}
      initialSort={sort}
      initialSize={size}
      initialMinPrice={minPrice}
      initialMaxPrice={maxPrice}
      initialInStock={inStockOnly}
      productsData={productsData}
      basePath={`/category/${slug}`}
    />
  );
}
