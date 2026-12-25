"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { formatTaka } from "@/lib/format";
import type { BannerDTO, CategorySummaryDTO, PaginatedResult, ProductDTO } from "@/lib/types";
import { Ornament } from "./BrandSvgs";
import { ProductCard } from "./ProductCard";

const SIZES = ["M", "L", "XL", "XXL"] as const;

const PRICE_PRESETS: Array<{ label: string; min?: number; max?: number; key: string }> = [
  { key: "all", label: "All Prices" },
  { key: "under-4500", label: "Under ৳ 4,500", max: 4500 },
  { key: "4500-6500", label: "৳ 4,500 – ৳ 6,500", min: 4500, max: 6500 },
  { key: "above-6500", label: "Above ৳ 6,500", min: 6500 },
];

export function ShopCatalogClient({
  title,
  description,
  categories,
  promoBanners = [],
  activeCategorySlug,
  initialSearch,
  initialSort,
  initialSize = "",
  initialMinPrice,
  initialMaxPrice,
  initialInStock = false,
  productsData,
  basePath = "/shop",
}: {
  title: string;
  description: string;
  categories: CategorySummaryDTO[];
  promoBanners?: BannerDTO[];
  activeCategorySlug?: string;
  initialSearch: string;
  initialSort: string;
  initialSize?: string;
  initialMinPrice?: number;
  initialMaxPrice?: number;
  initialInStock?: boolean;
  productsData: PaginatedResult<ProductDTO>;
  basePath?: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const activePriceKey = (() => {
    if (initialMinPrice == null && initialMaxPrice === 4500) return "under-4500";
    if (initialMinPrice === 4500 && initialMaxPrice === 6500) return "4500-6500";
    if (initialMinPrice === 6500 && initialMaxPrice == null) return "above-6500";
    return "all";
  })();

  const buildUrl = (overrides: {
    path?: string;
    search?: string;
    sort?: string;
    size?: string;
    minPrice?: number | null;
    maxPrice?: number | null;
    inStock?: boolean;
    page?: number;
  }) => {
    const sp = new URLSearchParams();
    const s = overrides.search !== undefined ? overrides.search : initialSearch;
    const so = overrides.sort !== undefined ? overrides.sort : initialSort;
    const sz = overrides.size !== undefined ? overrides.size : initialSize;
    const minP =
      overrides.minPrice !== undefined ? overrides.minPrice : (initialMinPrice ?? null);
    const maxP =
      overrides.maxPrice !== undefined ? overrides.maxPrice : (initialMaxPrice ?? null);
    const stock = overrides.inStock !== undefined ? overrides.inStock : initialInStock;
    const pg = overrides.page !== undefined ? overrides.page : 1;

    if (s.trim()) sp.set("search", s.trim());
    if (so && so !== "featured") sp.set("sort", so);
    if (sz) sp.set("size", sz);
    if (minP != null && minP > 0) sp.set("minPrice", String(minP));
    if (maxP != null && maxP > 0) sp.set("maxPrice", String(maxP));
    if (stock) sp.set("inStock", "true");
    if (pg > 1) sp.set("page", String(pg));

    const target = overrides.path ?? basePath;
    const qs = sp.toString();
    return qs ? `${target}?${qs}` : target;
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl({ search, page: 1 }));
  };

  const activeFilters: Array<{ key: string; label: string; clearHref: string }> = [];
  if (initialSearch.trim()) {
    activeFilters.push({
      key: "search",
      label: `Search: "${initialSearch.trim()}"`,
      clearHref: buildUrl({ search: "", page: 1 }),
    });
  }
  if (initialSize) {
    activeFilters.push({
      key: "size",
      label: `Size: ${initialSize}`,
      clearHref: buildUrl({ size: "", page: 1 }),
    });
  }
  if (initialMinPrice != null || initialMaxPrice != null) {
    const label =
      initialMinPrice != null && initialMaxPrice != null
        ? `${formatTaka(initialMinPrice)} – ${formatTaka(initialMaxPrice)}`
        : initialMaxPrice != null
          ? `Under ${formatTaka(initialMaxPrice)}`
          : `Above ${formatTaka(initialMinPrice ?? 0)}`;
    activeFilters.push({
      key: "price",
      label,
      clearHref: buildUrl({ minPrice: null, maxPrice: null, page: 1 }),
    });
  }
  if (initialInStock) {
    activeFilters.push({
      key: "inStock",
      label: "In Stock Only",
      clearHref: buildUrl({ inStock: false, page: 1 }),
    });
  }

  const startItem =
    productsData.total === 0 ? 0 : (productsData.page - 1) * productsData.pageSize + 1;
  const endItem = Math.min(
    productsData.total,
    productsData.page * productsData.pageSize
  );

  return (
    <div className="shop-shell">
      <svg className="shop-bg-pat" aria-hidden="true" width="100%" height="100%">
        <defs>
          <pattern id="shop-kh" width="72" height="72" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#e6cc93" strokeWidth=".75">
              <rect x="14" y="14" width="44" height="44" />
              <rect
                x="14"
                y="14"
                width="44"
                height="44"
                transform="rotate(45 36 36)"
              />
              <circle cx="36" cy="36" r="9" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#shop-kh)" />
      </svg>

      <div className="shop-page">
        <div className="shop-head">
          <Ornament />
          <h1>{title}</h1>
          <p>{description}</p>
        </div>

        {promoBanners.length > 0 && (
          <div
            style={{
              display: "grid",
              gap: 12,
              marginBottom: 18,
            }}
            aria-label="Promotions"
          >
            {promoBanners.map((b) => (
              <div
                key={b.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  padding: "14px 18px",
                  borderRadius: 12,
                  border: "1px solid rgba(217,194,143,.38)",
                  background:
                    "linear-gradient(115deg, rgba(16,44,40,.92), rgba(9,26,24,.95))",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14, flex: "1 1 260px", minWidth: 0 }}>
                  {b.imageUrl && (
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      style={{
                        width: 68,
                        height: 68,
                        objectFit: "cover",
                        borderRadius: 8,
                        border: "1px solid rgba(217,194,143,.28)",
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: '"Bodoni Moda", serif',
                        fontSize: 18,
                        color: "#d9c28f",
                        lineHeight: 1.2,
                      }}
                    >
                      {b.title}
                    </div>
                    {(b.subtitle || b.description) && (
                      <p
                        style={{
                          margin: "4px 0 0",
                          fontSize: 13,
                          color: "rgba(240,233,216,.78)",
                          lineHeight: 1.4,
                        }}
                      >
                        {b.subtitle || b.description}
                      </p>
                    )}
                  </div>
                </div>
                {b.ctaText && b.ctaLink && (
                  <Link href={b.ctaLink} className="btn gold" style={{ padding: "8px 16px", fontSize: 13 }}>
                    {b.ctaText}
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}

        <section className="shop-panel" aria-label="Filter and search collection">
          <div className="shop-panel-top">
            <div className="shop-cats" role="navigation" aria-label="Categories">
              <Link
                href={buildUrl({ path: "/shop", page: 1 })}
                className={`shop-chip ${!activeCategorySlug ? "active" : ""}`}
              >
                All Designs
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={buildUrl({ path: `/category/${cat.slug}`, page: 1 })}
                  className={`shop-chip ${activeCategorySlug === cat.slug ? "active" : ""}`}
                >
                  <span>{cat.name}</span>
                  {typeof cat.productCount === "number" && (
                    <span className="shop-chip-count">{cat.productCount}</span>
                  )}
                </Link>
              ))}
            </div>

            <div className="shop-tools">
              <form className="shop-search-wrap" onSubmit={handleSearchSubmit}>
                <Search className="shop-search-icon" size={15} aria-hidden="true" />
                <input
                  type="search"
                  className="shop-search"
                  placeholder="Search design, style or SKU..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search products"
                />
                {search && (
                  <button
                    type="button"
                    className="shop-search-clear"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearch("");
                      if (initialSearch) {
                        router.push(buildUrl({ search: "", page: 1 }));
                      }
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </form>

              <select
                className="shop-sort"
                value={initialSort}
                aria-label="Sort products"
                onChange={(e) =>
                  router.push(buildUrl({ sort: e.target.value, page: 1 }))
                }
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name">Name: A–Z</option>
              </select>
            </div>
          </div>

          <div className="shop-panel-sub">
            <div className="shop-filter-group">
              <span className="shop-filter-lbl">
                <SlidersHorizontal size={13} aria-hidden="true" /> Size
              </span>
              <div className="shop-size-pills" role="group" aria-label="Filter by size">
                <Link
                  href={buildUrl({ size: "", page: 1 })}
                  className={`shop-mini-pill ${!initialSize ? "active" : ""}`}
                >
                  All
                </Link>
                {SIZES.map((sz) => (
                  <Link
                    key={sz}
                    href={buildUrl({ size: initialSize === sz ? "" : sz, page: 1 })}
                    className={`shop-mini-pill ${initialSize === sz ? "active" : ""}`}
                  >
                    {sz}
                  </Link>
                ))}
              </div>
            </div>

            <div className="shop-filter-group">
              <label htmlFor="shop-price-preset" className="shop-filter-lbl">
                Price
              </label>
              <select
                id="shop-price-preset"
                className="shop-sort compact"
                value={activePriceKey}
                onChange={(e) => {
                  const preset =
                    PRICE_PRESETS.find((p) => p.key === e.target.value) ??
                    PRICE_PRESETS[0];
                  router.push(
                    buildUrl({
                      minPrice: preset.min ?? null,
                      maxPrice: preset.max ?? null,
                      page: 1,
                    })
                  );
                }}
              >
                {PRICE_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <Link
              href={buildUrl({ inStock: !initialInStock, page: 1 })}
              className={`shop-mini-pill stock-toggle ${initialInStock ? "active" : ""}`}
              aria-pressed={initialInStock}
            >
              <span className="shop-dot" aria-hidden="true" />
              In Stock Only
            </Link>
          </div>

          <div className="shop-meta-bar">
            <span className="shop-count">
              {productsData.total === 0
                ? "No matching designs"
                : `Showing ${startItem}–${endItem} of ${productsData.total} ${productsData.total === 1 ? "design" : "designs"}`}
            </span>

            {activeFilters.length > 0 && (
              <div className="shop-active-tags">
                {activeFilters.map((f) => (
                  <Link key={f.key} href={f.clearHref} className="shop-active-tag">
                    <span>{f.label}</span>
                    <X size={12} aria-hidden="true" />
                  </Link>
                ))}
                <Link href={basePath} className="shop-reset-link">
                  Reset all
                </Link>
              </div>
            )}
          </div>
        </section>

        {productsData.items.length === 0 ? (
          <div className="shop-empty">
            <p>No designs found matching your filters.</p>
            <div style={{ marginTop: 20 }}>
              <Link className="btn gold" href="/shop">
                View all designs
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

        {productsData.total > 0 && (
          <nav className="shop-pager" aria-label="Pagination">
            <span className="shop-pager-meta">
              Page {productsData.page} of {Math.max(1, productsData.totalPages)} &middot;{" "}
              {productsData.total} total
            </span>
            <div className="shop-pager-btns">
              {productsData.page > 1 ? (
                <Link
                  href={buildUrl({ page: productsData.page - 1 })}
                  className="shop-pg-btn"
                >
                  &larr; Prev
                </Link>
              ) : (
                <span className="shop-pg-btn disabled" aria-disabled="true">
                  &larr; Prev
                </span>
              )}

              {Array.from(
                { length: Math.max(1, productsData.totalPages) },
                (_, i) => i + 1
              ).map((pg) =>
                pg === productsData.page ? (
                  <span key={pg} className="shop-pg-btn cur-pg" aria-current="page">
                    {pg}
                  </span>
                ) : (
                  <Link key={pg} href={buildUrl({ page: pg })} className="shop-pg-btn">
                    {pg}
                  </Link>
                )
              )}

              {productsData.page < productsData.totalPages ? (
                <Link
                  href={buildUrl({ page: productsData.page + 1 })}
                  className="shop-pg-btn"
                >
                  Next &rarr;
                </Link>
              ) : (
                <span className="shop-pg-btn disabled" aria-disabled="true">
                  Next &rarr;
                </span>
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
