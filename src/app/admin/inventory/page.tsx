"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BrandLoader } from "@/components/BrandLoader";
import { formatDateTime, formatTaka } from "@/lib/format";

type StockFilter = "all" | "out_of_stock" | "low_stock" | "in_stock";

interface InventoryVariant {
  id: number;
  productId: number;
  productName: string;
  productSlug: string;
  productPublished: boolean;
  sku: string;
  size: string;
  color: string;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  effectiveCost: number;
  effectivePrice: number;
  updatedAt: string;
}

interface InventoryLog {
  id: number;
  sku: string;
  productName: string;
  size: string;
  delta: number;
  previousQty: number;
  newQty: number;
  reason: string;
  createdAt: string;
}

interface InventorySummary {
  totalVariants: number;
  totalUnits: number;
  outOfStockCount: number;
  lowStockCount: number;
  inStockCount: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
}

function InventoryContent() {
  const searchParams = useSearchParams();
  const initialStatus = (() => {
    const raw = searchParams.get("status");
    if (
      raw === "out_of_stock" ||
      raw === "low_stock" ||
      raw === "in_stock" ||
      raw === "all"
    ) {
      return raw;
    }
    return "all";
  })();

  const [variants, setVariants] = useState<InventoryVariant[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalVariants: 0,
    totalUnits: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
    inStockCount: 0,
    inventoryCostValue: 0,
    inventoryRetailValue: 0,
  });
  const [availableSizes, setAvailableSizes] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockFilter>(initialStatus);
  const [sizeFilter, setSizeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [adjustTarget, setAdjustTarget] = useState<InventoryVariant | null>(null);
  const [adjustMode, setAdjustMode] = useState<"set" | "delta">("set");
  const [qtyInput, setQtyInput] = useState("0");
  const [reason, setReason] = useState("Manual stock update");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (sizeFilter) qs.set("size", sizeFilter);
      const res = await fetch(`/api/admin/inventory?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          summary: InventorySummary;
          availableSizes: string[];
          variants: InventoryVariant[];
          logs: InventoryLog[];
        };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) throw new Error(json.error || "Error");
      setVariants(json.data.variants);
      setLogs(json.data.logs);
      setSummary(json.data.summary);
      setAvailableSizes(json.data.availableSizes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sizeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (payload: Record<string, unknown>, okMessage: string) => {
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Action failed");
      } else {
        setSuccess(okMessage);
        setAdjustTarget(null);
        void load();
      }
    } catch {
      setError("Network error while updating inventory.");
    } finally {
      setSaving(false);
    }
  };

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    if (adjustMode === "set") {
      await runAction(
        {
          mode: "set",
          variantId: adjustTarget.id,
          quantity: Math.max(0, Number(qtyInput) || 0),
          reason: reason.trim() || "Manual stock count",
        },
        `Stock set to ${Math.max(0, Number(qtyInput) || 0)} for ${adjustTarget.productName} (${adjustTarget.size}).`
      );
    } else {
      await runAction(
        {
          mode: "delta",
          variantId: adjustTarget.id,
          delta: Number(qtyInput),
          reason: reason.trim() || "Restock",
        },
        `Stock adjusted for ${adjustTarget.productName} (${adjustTarget.size}).`
      );
    }
  };

  const statusTabs: Array<{ key: StockFilter; label: string; count: number; color?: string }> = [
    { key: "all", label: "All", count: summary.totalVariants },
    { key: "out_of_stock", label: "Out of Stock", count: summary.outOfStockCount, color: "#fca5a5" },
    { key: "low_stock", label: "Low Stock", count: summary.lowStockCount, color: "#d9c28f" },
    { key: "in_stock", label: "In Stock", count: summary.inStockCount, color: "#34d399" },
  ];

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Inventory &amp; Sizes</h1>
          <p className="adm-sub">
            Manage per-size stock (M/L/XL/XXL), mark out-of-stock sizes, and track movements.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/admin/lots" className="adm-btn primary">
            + Stock-In via Lot
          </Link>
          <Link href="/admin/products" className="adm-btn">
            Manage Products
          </Link>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-kpi">
        <div className="adm-card">
          <div className="adm-kpi-label">Total Variants</div>
          <div className="adm-kpi-val">{summary.totalVariants}</div>
          <div className="adm-kpi-sub">{summary.totalUnits} total units</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Out of Stock</div>
          <div className="adm-kpi-val" style={{ color: summary.outOfStockCount > 0 ? "#fca5a5" : "#34d399" }}>
            {summary.outOfStockCount}
          </div>
          <div className="adm-kpi-sub">Sizes at 0 qty</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Low Stock</div>
          <div className="adm-kpi-val" style={{ color: summary.lowStockCount > 0 ? "#d9c28f" : "#34d399" }}>
            {summary.lowStockCount}
          </div>
          <div className="adm-kpi-sub">At or below threshold</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Stock Value (Cost)</div>
          <div className="adm-kpi-val">{formatTaka(summary.inventoryCostValue)}</div>
          <div className="adm-kpi-sub">Retail: {formatTaka(summary.inventoryRetailValue)}</div>
        </div>
      </div>

      <div className="adm-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {statusTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`adm-btn sm ${statusFilter === t.key ? "primary" : ""}`}
              style={
                statusFilter !== t.key && t.color && t.count > 0
                  ? { borderColor: t.color, color: t.color }
                  : undefined
              }
              onClick={() => setStatusFilter(t.key)}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <form
          className="adm-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
        >
          <input
            type="search"
            className="adm-input"
            style={{ maxWidth: 280 }}
            placeholder="Search product, SKU, size..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="adm-select"
            style={{ maxWidth: 160 }}
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
          >
            <option value="">All Sizes</option>
            {availableSizes.map((sz) => (
              <option key={sz} value={sz}>
                Size {sz}
              </option>
            ))}
          </select>
          <button type="submit" className="adm-btn">
            Apply
          </button>
          {(search || sizeFilter || statusFilter !== "all") && (
            <button
              type="button"
              className="adm-btn sm"
              onClick={() => {
                setSearch("");
                setSizeFilter("");
                setStatusFilter("all");
              }}
            >
              Clear Filters
            </button>
          )}
        </form>

        {loading ? (
          <BrandLoader variant="compact" label="Loading inventory" />
        ) : variants.length === 0 ? (
          <p style={{ opacity: 0.7, padding: "12px 0" }}>
            No variants match this filter.
          </p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Size / Color</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Cost / Value</th>
                  <th>Visible</th>
                  <th>Quick Actions</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const isOut = v.stockQty <= 0;
                  const isLow = !isOut && v.stockQty <= v.lowStockThreshold;
                  const badgeColor = isOut ? "#fca5a5" : isLow ? "#d9c28f" : "#34d399";
                  const badgeLabel = isOut ? "Out of Stock" : isLow ? "Low Stock" : "In Stock";

                  return (
                    <tr key={v.id}>
                      <td>
                        <Link
                          href={`/admin/products/${v.productId}`}
                          style={{ color: "#f0e9d8", textDecoration: "none", fontWeight: 500 }}
                        >
                          {v.productName}
                        </Link>
                        {!v.productPublished && (
                          <div style={{ fontSize: 11, color: "#94a3b8" }}>Draft product</div>
                        )}
                      </td>
                      <td>
                        <span
                          className="adm-badge"
                          style={{ color: "#d9c28f", marginRight: 6 }}
                        >
                          {v.size}
                        </span>
                        <span style={{ fontSize: 12, opacity: 0.7 }}>{v.color}</span>
                      </td>
                      <td style={{ fontSize: 12 }}>{v.sku}</td>
                      <td>
                        <strong style={{ color: badgeColor, fontSize: 15 }}>
                          {v.stockQty}
                        </strong>
                        <div style={{ fontSize: 11, opacity: 0.55 }}>
                          Alert ≤ {v.lowStockThreshold}
                        </div>
                      </td>
                      <td>
                        <span className="adm-badge" style={{ color: badgeColor }}>
                          {badgeLabel}
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{v.effectiveCost > 0 ? formatTaka(v.effectiveCost) : "—"}</div>
                        {v.effectiveCost > 0 && (
                          <div style={{ opacity: 0.6 }}>
                            Val: {formatTaka(v.effectiveCost * Math.max(0, v.stockQty))}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn sm"
                          disabled={saving}
                          style={{
                            color: v.isActive ? "#34d399" : "#94a3b8",
                            borderColor: v.isActive ? "rgba(52,211,153,.45)" : "rgba(148,163,184,.45)",
                          }}
                          onClick={() =>
                            void runAction(
                              {
                                mode: "toggle_active",
                                variantId: v.id,
                                isActive: !v.isActive,
                              },
                              `${v.productName} (${v.size}) ${!v.isActive ? "enabled" : "hidden"}.`
                            )
                          }
                        >
                          {v.isActive ? "Active" : "Hidden"}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="adm-btn sm"
                            disabled={saving}
                            onClick={() =>
                              void runAction(
                                {
                                  mode: "delta",
                                  variantId: v.id,
                                  delta: 5,
                                  reason: "Quick restock +5",
                                },
                                `Added +5 to ${v.productName} (${v.size}).`
                              )
                            }
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            className="adm-btn sm"
                            onClick={() => {
                              setAdjustTarget(v);
                              setAdjustMode("set");
                              setQtyInput(String(v.stockQty));
                              setReason("Manual stock count");
                            }}
                          >
                            Set Qty
                          </button>
                          {v.stockQty > 0 && (
                            <button
                              type="button"
                              className="adm-btn sm danger"
                              disabled={saving}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Mark ${v.productName} (${v.size}) as Out of Stock (0)?`
                                  )
                                ) {
                                  void runAction(
                                    {
                                      mode: "set",
                                      variantId: v.id,
                                      quantity: 0,
                                      reason: "Marked out of stock",
                                    },
                                    `${v.productName} (${v.size}) marked out of stock.`
                                  );
                                }
                              }}
                            >
                              Mark 0
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="adm-card">
        <h2 className="adm-section-title">Recent Inventory Logs</h2>
        {logs.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.65 }}>No stock adjustments recorded yet.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Change</th>
                  <th>Qty</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontSize: 12 }}>{formatDateTime(l.createdAt)}</td>
                    <td>
                      {l.productName} ({l.size})
                    </td>
                    <td
                      style={{
                        color: l.delta > 0 ? "#34d399" : l.delta < 0 ? "#fca5a5" : "#94a3b8",
                        fontWeight: 600,
                      }}
                    >
                      {l.delta > 0 ? `+${l.delta}` : l.delta}
                    </td>
                    <td>
                      {l.previousQty} &rarr; {l.newQty}
                    </td>
                    <td>{l.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adjustTarget && (
        <div className="adm-modal-ov" onClick={() => setAdjustTarget(null)}>
          <div
            className="adm-modal"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="adm-section-title">
              Update Stock: {adjustTarget.productName} ({adjustTarget.size})
            </h3>
            <p style={{ fontSize: 13, opacity: 0.7, marginBottom: 14 }}>
              Current stock: <strong>{adjustTarget.stockQty}</strong>
            </p>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`adm-btn sm ${adjustMode === "set" ? "primary" : ""}`}
                onClick={() => {
                  setAdjustMode("set");
                  setQtyInput(String(adjustTarget.stockQty));
                }}
              >
                Set Exact Qty
              </button>
              <button
                type="button"
                className={`adm-btn sm ${adjustMode === "delta" ? "primary" : ""}`}
                onClick={() => {
                  setAdjustMode("delta");
                  setQtyInput("5");
                }}
              >
                Add / Deduct (+/-)
              </button>
            </div>
            <form onSubmit={submitAdjustment}>
              <div className="adm-field">
                <label>
                  {adjustMode === "set"
                    ? "New Stock Quantity (0 = Out of Stock)"
                    : "Quantity Change (use negative to deduct)"}
                </label>
                <input
                  type="number"
                  className="adm-input"
                  value={qtyInput}
                  min={adjustMode === "set" ? 0 : undefined}
                  onChange={(e) => setQtyInput(e.target.value)}
                  required
                />
              </div>
              <div className="adm-field">
                <label>Reason *</label>
                <input
                  className="adm-input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => setAdjustTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="adm-btn primary" disabled={saving}>
                  {saving ? "Saving..." : "Apply"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminInventoryPage() {
  return (
    <Suspense fallback={<BrandLoader variant="section" label="Loading inventory" />}>
      <InventoryContent />
    </Suspense>
  );
}
