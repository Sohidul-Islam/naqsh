"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { BannerPlacement } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import type { BannerDTO } from "@/lib/types";

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<BannerDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaLink, setCtaLink] = useState("/shop");
  const [placement, setPlacement] = useState<BannerPlacement>("hero");
  const [sortOrder, setSortOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<BannerDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banners");
      const json = (await res.json()) as {
        ok: boolean;
        data?: BannerDTO[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) throw new Error(json.error || "Error");
      setBanners(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load banners");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setDescription("");
    setImageUrl("");
    setCtaText("");
    setCtaLink("/shop");
    setPlacement("hero");
    setSortOrder("1");
    setIsActive(true);
  };

  const startEdit = (b: BannerDTO) => {
    setEditingId(b.id);
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setDescription(b.description);
    setImageUrl(b.imageUrl || "");
    setCtaText(b.ctaText);
    setCtaLink(b.ctaLink);
    setPlacement(b.placement);
    setSortOrder(String(b.sortOrder));
    setIsActive(b.isActive);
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
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim() || null,
        ctaText: ctaText.trim(),
        ctaLink: ctaLink.trim() || "/shop",
        placement,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      const res = await fetch(
        editingId ? `/api/admin/banners/${editingId}` : "/api/admin/banners",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save banner");
      } else {
        setSuccess(editingId ? "Banner updated." : "Banner created.");
        resetForm();
        void load();
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await fetch(`/api/admin/banners/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(false);
    setDeleteTarget(null);
    void load();
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Banners &amp; Content</h1>
          <p className="adm-sub">Manage dynamic homepage hero, countdown drop, and promo banners.</p>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-2">
        <div className="adm-card">
          <h2 className="adm-section-title">All Banners</h2>
          {loading ? (
            <BrandLoader variant="compact" label="Loading banners" />
          ) : banners.length === 0 ? (
            <p style={{ opacity: 0.7 }}>No banners yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Placement</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {banners.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.title}</strong>
                        <div style={{ fontSize: 12, opacity: 0.6 }}>{b.ctaText}</div>
                      </td>
                      <td style={{ textTransform: "uppercase", fontSize: 12 }}>
                        {b.placement}
                      </td>
                      <td>{b.sortOrder}</td>
                      <td>
                        <ActiveBadge active={b.isActive} trueLabel="Visible" falseLabel="Hidden" />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="adm-btn sm" onClick={() => startEdit(b)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-btn sm danger"
                            onClick={() => setDeleteTarget(b)}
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
          )}
        </div>

        <div className="adm-card">
          <h2 className="adm-section-title">
            {editingId ? "Edit Banner" : "Add Banner"}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="adm-field">
              <label>Title *</label>
              <input
                className="adm-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="adm-field">
              <label>Subtitle / Tagline</label>
              <input
                className="adm-input"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label>Description</label>
              <textarea
                className="adm-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label>CTA Text</label>
                <input
                  className="adm-input"
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                />
              </div>
              <div className="adm-field">
                <label>CTA Link</label>
                <input
                  className="adm-input"
                  value={ctaLink}
                  onChange={(e) => setCtaLink(e.target.value)}
                />
              </div>
              <div className="adm-field">
                <label>Placement</label>
                <select
                  className="adm-select"
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as BannerPlacement)}
                >
                  <option value="hero">Hero</option>
                  <option value="drop">Drop Countdown</option>
                  <option value="promo">Promo</option>
                </select>
              </div>
              <div className="adm-field">
                <label>Sort Order</label>
                <input
                  type="number"
                  className="adm-input"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
            </div>
            <ImageUploader
              label="Banner Image (optional)"
              value={imageUrl}
              onChange={(url) => setImageUrl(url)}
            />
            <label className="adm-check-row" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Visible on storefront
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="adm-btn primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Banner" : "Add Banner"}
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
        title="Delete Banner"
        description={`Delete banner "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
