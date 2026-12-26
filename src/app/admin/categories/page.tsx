"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BrandLoader } from "@/components/BrandLoader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import type { CategorySummaryDTO, PaginatedResult } from "@/lib/types";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategorySummaryDTO[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategorySummaryDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (search.trim()) qs.set("search", search.trim());
      if (activeFilter) qs.set("active", activeFilter);
      const res = await fetch(`/api/admin/categories?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<CategorySummaryDTO> | CategorySummaryDTO[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load categories");
      }
      if (Array.isArray(json.data)) {
        setCategories(json.data);
        setTotal(json.data.length);
        setTotalPages(1);
      } else {
        setCategories(json.data.items);
        setTotal(json.data.total);
        setTotalPages(json.data.totalPages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [page, search, activeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setImageUrl("");
    setSortOrder("0");
    setIsActive(true);
  };

  const startEdit = (cat: CategorySummaryDTO) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl || "");
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim(),
        imageUrl: imageUrl.trim() || null,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      const res = await fetch(
        editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save category");
      } else {
        setSuccess(editingId ? "Category updated." : "Category created.");
        resetForm();
        void load();
      }
    } catch {
      setError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await fetch(`/api/admin/categories/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(false);
    setDeleteTarget(null);
    void load();
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Categories</h1>
          <p className="adm-sub">Organize products into collections and categories.</p>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-2">
        <div className="adm-card">
          <h2 className="adm-section-title">All Categories</h2>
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
              style={{ maxWidth: 220 }}
              placeholder="Search name or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="adm-select"
              style={{ maxWidth: 140 }}
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <button type="submit" className="adm-btn sm">
              Filter
            </button>
          </form>
          {loading ? (
            <BrandLoader variant="compact" label="Loading categories" />
          ) : categories.length === 0 ? (
            <p style={{ opacity: 0.7 }}>No categories found.</p>
          ) : (
            <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Category</th>
                    <th>Products</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>
                        {cat.imageUrl ? (
                          <img className="adm-thumb" src={cat.imageUrl} alt={cat.name} />
                        ) : (
                          <div className="adm-thumb" />
                        )}
                      </td>
                      <td>
                        <strong>{cat.name}</strong>
                        <div style={{ fontSize: 12, opacity: 0.6 }}>/{cat.slug}</div>
                      </td>
                      <td>{cat.productCount ?? 0}</td>
                      <td>{cat.sortOrder}</td>
                      <td>
                        <ActiveBadge active={cat.isActive} />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="adm-btn sm"
                            onClick={() => startEdit(cat)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-btn sm danger"
                            onClick={() => setDeleteTarget(cat)}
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
            {totalPages > 1 && (
              <div className="adm-pager">
                <span>
                  Page {page} of {totalPages} ({total} total)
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
                    disabled={page >= totalPages}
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

        <div className="adm-card">
          <h2 className="adm-section-title">
            {editingId ? "Edit Category" : "Create Category"}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="adm-field">
              <label htmlFor="c-name">Name *</label>
              <input
                id="c-name"
                className="adm-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="adm-field">
              <label htmlFor="c-slug">Slug (optional)</label>
              <input
                id="c-slug"
                className="adm-input"
                placeholder="auto-generated"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label htmlFor="c-desc">Description</label>
              <textarea
                id="c-desc"
                className="adm-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <ImageUploader
              label="Category Image"
              value={imageUrl}
              onChange={(url) => setImageUrl(url)}
            />
            <div className="adm-field">
              <label htmlFor="c-sort">Sort Order</label>
              <input
                id="c-sort"
                type="number"
                className="adm-input"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                min={0}
              />
            </div>
            <label className="adm-check-row" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active (visible on storefront)
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="adm-btn primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update" : "Create"}
              </button>
              {editingId && (
                <button type="button" className="adm-btn" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category"
        description={`Delete "${deleteTarget?.name}"? Products linked to this category will not be deleted.`}
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
