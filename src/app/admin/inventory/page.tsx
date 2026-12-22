"use client";

import React, { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";

interface InventoryVariant {
  id: number;
  productId: number;
  productName: string;
  productSlug: string;
  sku: string;
  size: string;
  color: string;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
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

export default function AdminInventoryPage() {
  const [variants, setVariants] = useState<InventoryVariant[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [adjustTarget, setAdjustTarget] = useState<InventoryVariant | null>(null);
  const [delta, setDelta] = useState("5");
  const [reason, setReason] = useState("Restock");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (lowStockOnly) qs.set("lowStock", "true");
      const res = await fetch(`/api/admin/inventory?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: { variants: InventoryVariant[]; logs: InventoryLog[] };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) throw new Error(json.error || "Error");
      setVariants(json.data.variants);
      setLogs(json.data.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [search, lowStockOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: adjustTarget.id,
          delta: Number(delta),
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Adjustment failed");
      } else {
        setSuccess(`Stock adjusted for ${adjustTarget.productName} (${adjustTarget.size}).`);
        setAdjustTarget(null);
        void load();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Inventory</h1>
          <p className="adm-sub">Monitor variant stock levels and record stock adjustments.</p>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-card" style={{ marginBottom: 18 }}>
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
          <label className="adm-check-row">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
            />
            Low stock only
          </label>
          <button type="submit" className="adm-btn">
            Apply
          </button>
        </form>

        {loading ? (
          <p style={{ opacity: 0.7 }}>Loading inventory...</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Size / Color</th>
                  <th>Stock</th>
                  <th>Alert Level</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const low = v.stockQty <= v.lowStockThreshold;
                  return (
                    <tr key={v.id}>
                      <td>
                        <strong>{v.productName}</strong>
                      </td>
                      <td style={{ fontSize: 12 }}>{v.sku}</td>
                      <td>
                        {v.size} · {v.color}
                      </td>
                      <td>
                        <strong
                          style={{
                            color: v.stockQty <= 0 ? "#fca5a5" : low ? "#d9c28f" : "#a7f3d0",
                          }}
                        >
                          {v.stockQty}
                        </strong>
                      </td>
                      <td>{v.lowStockThreshold}</td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn sm"
                          onClick={() => {
                            setAdjustTarget(v);
                            setDelta("5");
                            setReason("Restock");
                          }}
                        >
                          Adjust
                        </button>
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
                    <td style={{ color: l.delta > 0 ? "#34d399" : "#fca5a5", fontWeight: 600 }}>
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
          <div className="adm-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="adm-section-title">
              Adjust Stock: {adjustTarget.productName} ({adjustTarget.size})
            </h3>
            <p style={{ fontSize: 13, opacity: 0.7, marginBottom: 14 }}>
              Current stock: <strong>{adjustTarget.stockQty}</strong>
            </p>
            <form onSubmit={submitAdjustment}>
              <div className="adm-field">
                <label>Quantity Change (use negative to deduct)</label>
                <input
                  type="number"
                  className="adm-input"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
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
                <button type="button" className="adm-btn" onClick={() => setAdjustTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="adm-btn primary" disabled={saving}>
                  {saving ? "Saving..." : "Apply Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
