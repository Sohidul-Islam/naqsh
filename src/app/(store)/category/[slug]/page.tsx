import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCatalogClient } from "@/components/store/ShopCatalogClient";
import { getCategoryBySlug, listCategories } from "@/services/categoryService";
import { listProducts } from "@/services/productService";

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
  searchParams: Promise<{ search?: string; sort?: string; page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) notFound();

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
      categorySlug: slug,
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
      title={category.name}
      description={
        category.description || `Explore ${category.name} designs by NAQSH.`
      }
      categories={categories}
      activeCategorySlug={slug}
      initialSearch={search}
      initialSort={sort}
      productsData={productsData}
      basePath={`/category/${slug}`}
    />
  );
}
