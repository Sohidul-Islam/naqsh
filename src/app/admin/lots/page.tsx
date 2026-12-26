"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import type { LotStatus } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { formatDateTime, formatTaka } from "@/lib/format";
import type { StockLotDTO } from "@/lib/types";

interface InventoryOption {
  id: number;
  productId: number;
  productName: string;
  size: string;
  sku: string;
  stockQty: number;
  effectiveCost: number;
}

interface LotSummary {
  totalLots: number;
  receivedLots: number;
  totalInvested: number;
  totalUnitsPurchased: number;
  avgLandedUnitCost: number;
}

interface DraftLotItem {
  variantId: string;
  quantity: string;
  unitCost: string;
}

const STATUS_COLORS: Record<LotStatus, string> = {
  received: "#34d399",
  ordered: "#d9c28f",
  cancelled: "#fca5a5",
};

export default function AdminLotsPage() {
  const [lots, setLots] = useState<StockLotDTO[]>([]);
  const [summary, setSummary] = useState<LotSummary>({
    totalLots: 0,
    receivedLots: 0,
    totalInvested: 0,
    totalUnitsPurchased: 0,
    avgLandedUnitCost: 0,
  });
  const [variants, setVariants] = useState<InventoryOption[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | LotStatus>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [lotCode, setLotCode] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<"received" | "ordered">("received");
  const [shippingCost, setShippingCost] = useState("0");
  const [otherCost, setOtherCost] = useState("0");
  const [note, setNote] = useState("");
  const [syncProductCost, setSyncProductCost] = useState(true);
  const [items, setItems] = useState<DraftLotItem[]>([
    { variantId: "", quantity: "10", unitCost: "" },
  ]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      const [lotsRes, invRes] = await Promise.all([
        fetch(`/api/admin/lots?${qs.toString()}`),
        fetch("/api/admin/inventory"),
      ]);
      const lotsJson = (await lotsRes.json()) as {
        ok: boolean;
        data?: { summary: LotSummary; items: StockLotDTO[] };
        error?: string;
      };
      if (!lotsRes.ok || !lotsJson.ok || !lotsJson.data) {
        throw new Error(lotsJson.error || "Failed to load lots");
      }
      setLots(lotsJson.data.items);
      setSummary(lotsJson.data.summary);

      const invJson = (await invRes.json()) as {
        ok: boolean;
        data?: { variants: InventoryOption[] };
      };
      if (invRes.ok && invJson.ok && invJson.data) {
        setVariants(invJson.data.variants);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lots");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const draftTotalQty = items.reduce((s, i) => s + Math.max(0, Number(i.quantity) || 0), 0);
  const draftSubtotal = items.reduce(
    (s, i) =>
      s + Math.max(0, Number(i.quantity) || 0) * Math.max(0, Number(i.unitCost) || 0),
    0
  );
  const draftTotalCost =
    draftSubtotal + Math.max(0, Number(shippingCost) || 0) + Math.max(0, Number(otherCost) || 0);
  const draftLandedUnit = draftTotalQty > 0 ? Math.round(draftTotalCost / draftTotalQty) : 0;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const validItems = items
      .filter((i) => Number(i.variantId) > 0 && Number(i.quantity) > 0)
      .map((i) => ({
        variantId: Number(i.variantId),
        quantity: Number(i.quantity),
        unitCost: Math.max(0, Number(i.unitCost) || 0),
      }));

    if (validItems.length === 0) {
      setError("Add at least one product variant with quantity.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/lots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          supplierName: supplierName.trim(),
          lotCode: lotCode.trim() || undefined,
          purchaseDate,
          status,
          shippingCost: Number(shippingCost) || 0,
          otherCost: Number(otherCost) || 0,
          note: note.trim(),
          syncProductCost,
          items: validItems,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: StockLotDTO;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save lot");
      } else {
        setSuccess(
          `Lot ${json.data?.lotCode || ""} saved${status === "received" ? " and stock updated" : ""}.`
        );
        setShowForm(false);
        setTitle("");
        setSupplierName("");
        setLotCode("");
        setShippingCost("0");
        setOtherCost("0");
        setNote("");
        setItems([{ variantId: "", quantity: "10", unitCost: "" }]);
        void load();
      }
    } catch {
      setError("Network error while saving lot.");
    } finally {
      setSaving(false);
    }
  };

  const changeLotStatus = async (lot: StockLotDTO, nextStatus: LotStatus) => {
    setError("");
    setSuccess("");
    const msg =
      nextStatus === "cancelled" && lot.status === "received"
        ? `Cancel ${lot.lotCode}? This will deduct its received stock from inventory.`
        : `Update ${lot.lotCode} status to "${nextStatus}"?`;
    if (!window.confirm(msg)) return;

    const res = await fetch(`/api/admin/lots/${lot.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || "Failed to update lot status");
    } else {
      setSuccess(`Lot ${lot.lotCode} marked as ${nextStatus}.`);
      void load();
    }
  };

  const removeLot = async (lot: StockLotDTO) => {
    if (!window.confirm(`Delete lot ${lot.lotCode}?`)) return;
    setError("");
    setSuccess("");
    const res = await fetch(`/api/admin/lots/${lot.id}`, { method: "DELETE" });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || "Failed to delete lot");
    } else {
      setSuccess(`Lot ${lot.lotCode} deleted.`);
      void load();
    }
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Purchase Lots &amp; Stock-In</h1>
          <p className="adm-sub">
            Record batch purchases, supplier costs, transport charges, and auto-restock sizes.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn primary"
          onClick={() => setShowForm((prev) => !prev)}
        >
          <Plus size={15} /> {showForm ? "Close Form" : "New Purchase Lot"}
        </button>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-kpi">
        <div className="adm-card">
          <div className="adm-kpi-label">Total Lot Investment</div>
          <div className="adm-kpi-val">{formatTaka(summary.totalInvested)}</div>
          <div className="adm-kpi-sub">Active &amp; received lots</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Total Lots</div>
          <div className="adm-kpi-val">{summary.totalLots}</div>
          <div className="adm-kpi-sub">{summary.receivedLots} received into stock</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Units Purchased</div>
          <div className="adm-kpi-val">{summary.totalUnitsPurchased}</div>
          <div className="adm-kpi-sub">Stocked from received lots</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Avg Landed Cost</div>
          <div className="adm-kpi-val">{formatTaka(summary.avgLandedUnitCost)}</div>
          <div className="adm-kpi-sub">Per piece incl. transport</div>
        </div>
      </div>

      {showForm && (
        <form className="adm-card" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
          <h2 className="adm-section-title">Record New Purchase Lot</h2>
          <div className="adm-form-grid-3">
            <div className="adm-field">
              <label>Lot Title *</label>
              <input
                className="adm-input"
                placeholder="e.g. Eid Silk Panjabi Batch 1"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="adm-field">
              <label>Supplier / Factory</label>
              <input
                className="adm-input"
                placeholder="e.g. Dhaka Loom House"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label>Lot Code (auto if blank)</label>
              <input
                className="adm-input"
                placeholder="LOT-2026-001"
                value={lotCode}
                onChange={(e) => setLotCode(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label>Purchase Date</label>
              <input
                type="date"
                className="adm-input"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label>Status</label>
              <select
                className="adm-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as "received" | "ordered")}
              >
                <option value="received">Received (add stock now)</option>
                <option value="ordered">Ordered (stock pending)</option>
              </select>
            </div>
            <div className="adm-field">
              <label>Inbound Shipping / Transport (BDT)</label>
              <input
                type="number"
                className="adm-input"
                min={0}
                value={shippingCost}
                onChange={(e) => setShippingCost(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label>Other Cost (label, packaging, etc.)</label>
              <input
                type="number"
                className="adm-input"
                min={0}
                value={otherCost}
                onChange={(e) => setOtherCost(e.target.value)}
              />
            </div>
            <div className="adm-field adm-span-2">
              <label>Note</label>
              <input
                className="adm-input"
                placeholder="Invoice reference or quality remarks"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <div style={{ margin: "12px 0 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ fontSize: 13, color: "#d9c28f" }}>Lot Items (Product + Size)</strong>
            <button
              type="button"
              className="adm-btn sm"
              onClick={() =>
                setItems((prev) => [...prev, { variantId: "", quantity: "10", unitCost: "" }])
              }
            >
              <Plus size={14} /> Add Line
            </button>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product / Size</th>
                  <th>Quantity</th>
                  <th>Unit Cost (BDT)</th>
                  <th>Line Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((row, idx) => {
                  const lineTotal =
                    Math.max(0, Number(row.quantity) || 0) *
                    Math.max(0, Number(row.unitCost) || 0);
                  return (
                    <tr key={idx}>
                      <td>
                        <select
                          className="adm-select"
                          value={row.variantId}
                          required
                          onChange={(e) => {
                            const selectedVar = variants.find(
                              (v) => String(v.id) === e.target.value
                            );
                            const copy = [...items];
                            copy[idx] = {
                              ...row,
                              variantId: e.target.value,
                              unitCost:
                                row.unitCost ||
                                (selectedVar?.effectiveCost
                                  ? String(selectedVar.effectiveCost)
                                  : ""),
                            };
                            setItems(copy);
                          }}
                        >
                          <option value="">Select product &amp; size...</option>
                          {variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.productName} — {v.size} (Stock: {v.stockQty}) [{v.sku}]
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          className="adm-input"
                          style={{ width: 96 }}
                          min={1}
                          required
                          value={row.quantity}
                          onChange={(e) => {
                            const copy = [...items];
                            copy[idx] = { ...row, quantity: e.target.value };
                            setItems(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="adm-input"
                          style={{ width: 120 }}
                          min={0}
                          required
                          value={row.unitCost}
                          onChange={(e) => {
                            const copy = [...items];
                            copy[idx] = { ...row, unitCost: e.target.value };
                            setItems(copy);
                          }}
                        />
                      </td>
                      <td>{formatTaka(lineTotal)}</td>
                      <td>
                        {items.length > 1 && (
                          <button
                            type="button"
                            className="adm-btn danger sm"
                            onClick={() =>
                              setItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 14,
              marginTop: 14,
              paddingTop: 14,
              borderTop: "1px solid rgba(240,233,216,.1)",
            }}
          >
            <label className="adm-check-row">
              <input
                type="checkbox"
                checked={syncProductCost}
                onChange={(e) => setSyncProductCost(e.target.checked)}
              />
              Update product cost price from lot landed cost
            </label>
            <div style={{ fontSize: 13, display: "flex", gap: 18, flexWrap: "wrap" }}>
              <span>Qty: <strong>{draftTotalQty}</strong></span>
              <span>Subtotal: <strong>{formatTaka(draftSubtotal)}</strong></span>
              <span>Landed/pc: <strong>{formatTaka(draftLandedUnit)}</strong></span>
              <span style={{ color: "#d9c28f", fontSize: 15 }}>
                Total Investment: <strong>{formatTaka(draftTotalCost)}</strong>
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="submit" className="adm-btn primary" disabled={saving}>
              {saving ? "Saving..." : "Save Purchase Lot"}
            </button>
            <button
              type="button"
              className="adm-btn"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="adm-card">
        <div className="adm-toolbar">
          <input
            type="search"
            className="adm-input"
            style={{ maxWidth: 280 }}
            placeholder="Search lot code, title, supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="adm-select"
            style={{ maxWidth: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "" | LotStatus)}
          >
            <option value="">All Statuses</option>
            <option value="received">Received</option>
            <option value="ordered">Ordered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <BrandLoader variant="compact" label="Loading lots" />
        ) : lots.length === 0 ? (
          <p style={{ opacity: 0.65, padding: "12px 0" }}>
            No purchase lots recorded yet. Click &ldquo;New Purchase Lot&rdquo; to add one.
          </p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Lot Code</th>
                  <th>Title / Supplier</th>
                  <th>Date</th>
                  <th>Qty</th>
                  <th>Total Cost</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => {
                  const expanded = expandedId === lot.id;
                  const unitLanded =
                    lot.totalQuantity > 0
                      ? Math.round(lot.totalCost / lot.totalQuantity)
                      : 0;
                  return (
                    <React.Fragment key={lot.id}>
                      <tr>
                        <td>
                          <strong style={{ color: "#d9c28f" }}>{lot.lotCode}</strong>
                        </td>
                        <td>
                          <div><strong>{lot.title}</strong></div>
                          <div style={{ fontSize: 12, opacity: 0.6 }}>
                            {lot.supplierName || "No supplier"}
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>{formatDateTime(lot.purchaseDate)}</td>
                        <td>{lot.totalQuantity} pcs</td>
                        <td>
                          <strong>{formatTaka(lot.totalCost)}</strong>
                          <div style={{ fontSize: 11, opacity: 0.6 }}>
                            ~{formatTaka(unitLanded)}/pc
                          </div>
                        </td>
                        <td>
                          <span
                            className="adm-badge"
                            style={{ color: STATUS_COLORS[lot.status] }}
                          >
                            {lot.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="adm-btn sm"
                              onClick={() => setExpandedId(expanded ? null : lot.id)}
                            >
                              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              Items
                            </button>
                            {lot.status === "ordered" && (
                              <button
                                type="button"
                                className="adm-btn sm primary"
                                onClick={() => void changeLotStatus(lot, "received")}
                              >
                                Mark Received
                              </button>
                            )}
                            {lot.status === "received" && (
                              <button
                                type="button"
                                className="adm-btn sm danger"
                                onClick={() => void changeLotStatus(lot, "cancelled")}
                              >
                                Cancel Lot
                              </button>
                            )}
                            {lot.status !== "received" && (
                              <button
                                type="button"
                                className="adm-btn sm danger"
                                onClick={() => void removeLot(lot)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={7} style={{ background: "#050e0d", padding: 14 }}>
                            <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 8 }}>
                              Items Subtotal: {formatTaka(lot.subtotalCost)} · Shipping:{" "}
                              {formatTaka(lot.shippingCost)} · Other:{" "}
                              {formatTaka(lot.otherCost)}
                              {lot.note ? ` · Note: ${lot.note}` : ""}
                            </div>
                            <table className="adm-table" style={{ fontSize: 13 }}>
                              <thead>
                                <tr>
                                  <th>Product</th>
                                  <th>Size</th>
                                  <th>SKU</th>
                                  <th>Qty</th>
                                  <th>Unit Cost</th>
                                  <th>Line Cost</th>
                                </tr>
                              </thead>
                              <tbody>
                                {lot.items.map((item) => (
                                  <tr key={item.id}>
                                    <td>{item.productNameSnapshot}</td>
                                    <td>{item.sizeSnapshot}</td>
                                    <td style={{ fontSize: 12 }}>{item.skuSnapshot}</td>
                                    <td>{item.quantity}</td>
                                    <td>{formatTaka(item.unitCost)}</td>
                                    <td>{formatTaka(item.lineCost)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

