import React from "react";
import type { Metadata } from "next";
import { ShopCatalogClient } from "@/components/store/ShopCatalogClient";
import { listCategories } from "@/services/categoryService";
import { listProducts } from "@/services/productService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Collection | NAQSH",
  description: "Explore the complete NAQSH collection of premium Panjabi, Kurta Pajama, and Pathani designs.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; sort?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const search = sp.search || "";
  const sort =
    sp.sort === "price_asc" ||
    sp.sort === "price_desc" ||
    sp.sort === "name" ||
    sp.sort === "newest"
      ? sp.sort
      : "featured";
  const page = Math.max(1, Number(sp.page || 1));

  const [categories, productsData] = await Promise.all([
    listCategories({ activeOnly: true }).catch(() => []),
    listProducts({
      search: search || undefined,
      sort,
      page,
      pageSize: 12,
      publishedOnly: true,
    }).catch(() => ({
      items: [],
      total: 0,
      page,
      pageSize: 12,
      totalPages: 0,
    })),
  ]);

  return (
    <ShopCatalogClient
      title="The Eid 2027 Collection"
      description="Premium Panjabi, kurta pajama, and Pathani silhouettes crafted in breathable Armani fabric. All prices include VAT."
      categories={categories}
      initialSearch={search}
      initialSort={sort}
      productsData={productsData}
      basePath="/shop"
    />
  );
}
