"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BrandLoader } from "@/components/BrandLoader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { formatDateTime, formatTaka } from "@/lib/format";
import type { CouponDTO, PaginatedResult } from "@/lib/types";
import type { CouponType } from "@/db/schema";

export default function AdminCouponsPage() {
  const [data, setData] = useState<PaginatedResult<CouponDTO> | null>(null);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<CouponType>("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CouponDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (search.trim()) qs.set("search", search.trim());
      if (activeFilter) qs.set("active", activeFilter);
      const res = await fetch(`/api/admin/coupons?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<CouponDTO>;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load coupons");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [page, search, activeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toDateInput = (iso: string | null) => {
    if (!iso) return "";
    return iso.slice(0, 16);
  };

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setDescription("");
    setDiscountType("percent");
    setDiscountValue("10");
    setMinOrderAmount("0");
    setMaxDiscountAmount("");
    setUsageLimit("");
    setStartsAt("");
    setExpiresAt("");
    setIsActive(true);
  };

  const startEdit = (c: CouponDTO) => {
    setEditingId(c.id);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setMinOrderAmount(String(c.minOrderAmount));
    setMaxDiscountAmount(c.maxDiscountAmount != null ? String(c.maxDiscountAmount) : "");
    setUsageLimit(c.usageLimit != null ? String(c.usageLimit) : "");
    setStartsAt(toDateInput(c.startsAt));
    setExpiresAt(toDateInput(c.expiresAt));
    setIsActive(c.isActive);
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
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount) || 0,
        maxDiscountAmount:
          discountType === "percent" && maxDiscountAmount.trim()
            ? Number(maxDiscountAmount)
            : null,
        usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
      };
      const res = await fetch(
        editingId ? `/api/admin/coupons/${editingId}` : "/api/admin/coupons",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save coupon");
      } else {
        setSuccess(editingId ? "Coupon updated." : "Coupon created.");
        resetForm();
        void load();
      }
    } catch {
      setError("Network error while saving coupon.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: CouponDTO) => {
    await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await fetch(`/api/admin/coupons/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(false);
    setDeleteTarget(null);
    void load();
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Coupons &amp; Discounts</h1>
          <p className="adm-sub">Create percentage or fixed promo codes synced live with checkout.</p>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-2">
        <div className="adm-card">
          <h2 className="adm-section-title">All Coupons</h2>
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
              placeholder="Search code or note..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="adm-select"
              style={{ maxWidth: 150 }}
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
            <BrandLoader variant="compact" label="Loading coupons" />
          ) : !data || data.items.length === 0 ? (
            <p style={{ opacity: 0.7 }}>No coupons found.</p>
          ) : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Discount</th>
                      <th>Min Order</th>
                      <th>Usage</th>
                      <th>Expiry</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong style={{ color: "#d9c28f" }}>{c.code}</strong>
                          {c.description && (
                            <div style={{ fontSize: 12, opacity: 0.6 }}>{c.description}</div>
                          )}
                        </td>
                        <td>
                          {c.discountType === "percent"
                            ? `${c.discountValue}%${
                                c.maxDiscountAmount ? ` (max ${formatTaka(c.maxDiscountAmount)})` : ""
                              }`
                            : formatTaka(c.discountValue)}
                        </td>
                        <td>{c.minOrderAmount > 0 ? formatTaka(c.minOrderAmount) : "None"}</td>
                        <td>
                          {c.usedCount} / {c.usageLimit ?? "∞"}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {c.expiresAt ? formatDateTime(c.expiresAt) : "No expiry"}
                        </td>
                        <td>
                          <ActiveBadge active={c.isActive} />
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="adm-btn sm"
                              onClick={() => startEdit(c)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="adm-btn sm"
                              onClick={() => void toggleActive(c)}
                            >
                              {c.isActive ? "Disable" : "Enable"}
                            </button>
                            <button
                              type="button"
                              className="adm-btn sm danger"
                              onClick={() => setDeleteTarget(c)}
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

        <div className="adm-card">
          <h2 className="adm-section-title">
            {editingId ? "Edit Coupon" : "Create Coupon"}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="adm-field">
              <label htmlFor="cp-code">Coupon Code *</label>
              <input
                id="cp-code"
                className="adm-input"
                placeholder="EID2027"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="adm-field">
              <label htmlFor="cp-desc">Description</label>
              <input
                id="cp-desc"
                className="adm-input"
                placeholder="Eid special discount"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label htmlFor="cp-type">Discount Type</label>
                <select
                  id="cp-type"
                  className="adm-select"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as CouponType)}
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (BDT)</option>
                </select>
              </div>
              <div className="adm-field">
                <label htmlFor="cp-val">
                  {discountType === "percent" ? "Percent (%) *" : "Amount (BDT) *"}
                </label>
                <input
                  id="cp-val"
                  type="number"
                  min={1}
                  max={discountType === "percent" ? 100 : 500000}
                  className="adm-input"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </div>
              <div className="adm-field">
                <label htmlFor="cp-min">Min Order Amount (BDT)</label>
                <input
                  id="cp-min"
                  type="number"
                  min={0}
                  className="adm-input"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                />
              </div>
              {discountType === "percent" && (
                <div className="adm-field">
                  <label htmlFor="cp-max">Max Discount Cap (BDT)</label>
                  <input
                    id="cp-max"
                    type="number"
                    min={1}
                    placeholder="Optional"
                    className="adm-input"
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  />
                </div>
              )}
              <div className="adm-field">
                <label htmlFor="cp-limit">Usage Limit (total)</label>
                <input
                  id="cp-limit"
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  className="adm-input"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </div>
              <div className="adm-field">
                <label htmlFor="cp-start">Starts At (optional)</label>
                <input
                  id="cp-start"
                  type="datetime-local"
                  className="adm-input"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div className="adm-field">
                <label htmlFor="cp-exp">Expires At (optional)</label>
                <input
                  id="cp-exp"
                  type="datetime-local"
                  className="adm-input"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>
            <label className="adm-check-row" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active (usable at checkout)
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="adm-btn primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Coupon" : "Create Coupon"}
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
        title="Delete Coupon"
        description={`Delete coupon "${deleteTarget?.code}"? Past orders using it will retain their recorded discount.`}
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
