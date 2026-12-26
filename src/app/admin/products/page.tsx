"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BrandLoader } from "@/components/BrandLoader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { formatTaka } from "@/lib/format";
import type { CategorySummaryDTO, PaginatedResult, ProductDTO } from "@/lib/types";

export default function AdminProductsPage() {
  const [data, setData] = useState<PaginatedResult<ProductDTO> | null>(null);
  const [categories, setCategories] = useState<CategorySummaryDTO[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProductDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((json) => {
        if (json.ok && Array.isArray(json.data)) setCategories(json.data);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "15", sort });
      if (search.trim()) qs.set("search", search.trim());
      if (category) qs.set("category", category);
      if (statusFilter) qs.set("status", statusFilter);
      const res = await fetch(`/api/admin/products?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<ProductDTO>;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load products");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [page, search, category, statusFilter, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePublish = async (product: ProductDTO) => {
    await fetch(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !product.isPublished }),
    });
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await fetch(`/api/admin/products/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(false);
    setDeleteTarget(null);
    void load();
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Products</h1>
          <p className="adm-sub">Manage products, variants, pricing, images, and visibility.</p>
        </div>
        <Link href="/admin/products/new" className="adm-btn primary">
          + Add Product
        </Link>
      </div>

      {error && <div className="adm-alert err">{error}</div>}

      <div className="adm-card">
        <form
          className="adm-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load();
          }}
        >
          <input
            type="search"
            className="adm-input"
            style={{ maxWidth: 260 }}
            placeholder="Search by name, SKU, or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="adm-select"
            style={{ maxWidth: 180 }}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            style={{ maxWidth: 150 }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select
            className="adm-select"
            style={{ maxWidth: 170 }}
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            <option value="newest">Sort: Newest</option>
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name: A–Z</option>
          </select>
          <button type="submit" className="adm-btn">
            Filter
          </button>
        </form>

        {loading ? (
          <BrandLoader variant="compact" label="Loading products" />
        ) : !data || data.items.length === 0 ? (
          <p style={{ opacity: 0.7 }}>No products found.</p>
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <img
                          className="adm-thumb"
                          src={p.standardImage || "/images/products/classic-green-std.jpg"}
                          alt={p.name}
                        />
                      </td>
                      <td>
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: 12, opacity: 0.6 }}>{p.type}</div>
                      </td>
                      <td style={{ fontSize: 13 }}>{p.sku}</td>
                      <td>
                        {formatTaka(p.discountPrice ?? p.price)}
                        {p.discountPrice && (
                          <div style={{ fontSize: 11, textDecoration: "line-through", opacity: 0.5 }}>
                            {formatTaka(p.price)}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            color: p.totalStock <= 0 ? "#fca5a5" : p.totalStock <= 10 ? "#d9c28f" : "#a7f3d0",
                          }}
                        >
                          {p.totalStock} pcs
                        </span>
                      </td>
                      <td>
                        <ActiveBadge
                          active={p.isPublished}
                          trueLabel="Published"
                          falseLabel="Draft"
                        />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <Link href={`/admin/products/${p.id}`} className="adm-btn sm">
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="adm-btn sm"
                            onClick={() => void togglePublish(p)}
                          >
                            {p.isPublished ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            type="button"
                            className="adm-btn sm danger"
                            onClick={() => setDeleteTarget(p)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.totalPages > 1 && (
              <div className="adm-pager">
                <span>
                  Page {data.page} of {data.totalPages} ({data.total} total)
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="adm-btn sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="adm-btn sm"
                    disabled={page >= data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Existing order snapshots will remain intact.`}
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
