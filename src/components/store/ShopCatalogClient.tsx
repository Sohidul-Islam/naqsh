"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CategorySummaryDTO, PaginatedResult, ProductDTO } from "@/lib/types";
import { Ornament } from "./BrandSvgs";
import { ProductCard } from "./ProductCard";

export function ShopCatalogClient({
  title,
  description,
  categories,
  activeCategorySlug,
  initialSearch,
  initialSort,
  productsData,
  basePath = "/shop",
}: {
  title: string;
  description: string;
  categories: CategorySummaryDTO[];
  activeCategorySlug?: string;
  initialSearch: string;
  initialSort: string;
  productsData: PaginatedResult<ProductDTO>;
  basePath?: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);

  const buildUrl = (params: { search?: string; sort?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const s = params.search ?? initialSearch;
    const so = params.sort ?? initialSort;
    const pg = params.page ?? 1;
    if (s.trim()) sp.set("search", s.trim());
    if (so && so !== "featured") sp.set("sort", so);
    if (pg > 1) sp.set("page", String(pg));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl({ search, page: 1 }));
  };

  return (
    <div className="shop-page">
      <div className="shop-head">
        <Ornament />
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <div className="shop-controls">
        <div className="shop-cats">
          <Link
            href="/shop"
            className={`shop-chip ${!activeCategorySlug ? "active" : ""}`}
          >
            All Designs
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className={`shop-chip ${activeCategorySlug === cat.slug ? "active" : ""}`}
            >
              {cat.name}
            </Link>
          ))}
        </div>

        <div className="shop-tools">
          <form onSubmit={handleSearch} style={{ display: "flex", gap: 8 }}>
            <input
              type="search"
              className="shop-search"
              placeholder="Search Panjabi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search products"
            />
            <button type="submit" className="shop-chip">
              Search
            </button>
          </form>

          <select
            className="shop-sort"
            value={initialSort}
            aria-label="Sort products"
            onChange={(e) => router.push(buildUrl({ sort: e.target.value, page: 1 }))}
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name: A–Z</option>
          </select>
        </div>
      </div>

      {productsData.items.length === 0 ? (
        <div className="shop-empty">
          <p>No designs found matching your filters.</p>
          <div style={{ marginTop: 18 }}>
            <Link className="btn" href="/shop">
              Reset filters
            </Link>
          </div>
        </div>
      ) : (
        <div className="shop-grid">
          {productsData.items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {productsData.totalPages > 1 && (
        <div className="shop-pager" aria-label="Pagination">
          {productsData.page > 1 && (
            <Link href={buildUrl({ page: productsData.page - 1 })}>&larr; Prev</Link>
          )}
          {Array.from({ length: productsData.totalPages }, (_, i) => i + 1).map((pg) =>
            pg === productsData.page ? (
              <span key={pg} className="cur-pg">
                {pg}
              </span>
            ) : (
              <Link key={pg} href={buildUrl({ page: pg })}>
                {pg}
              </Link>
            )
          )}
          {productsData.page < productsData.totalPages && (
            <Link href={buildUrl({ page: productsData.page + 1 })}>Next &rarr;</Link>
          )}
        </div>
      )}
    </div>
  );
}
