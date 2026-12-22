"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/StatusBadge";
import {
  ALLOWED_STATUS_TRANSITIONS,
  AREA_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  formatDateTime,
  formatTaka,
} from "@/lib/format";
import type { OrderDetailDTO } from "@/lib/types";

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [nextStatus, setNextStatus] = useState<OrderStatus>("confirmed");
  const [statusNote, setStatusNote] = useState("");
  const [nextPaymentStatus, setNextPaymentStatus] = useState<PaymentStatus>("paid");
  const [forceTransition, setForceTransition] = useState(false);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${params.id}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: OrderDetailDTO;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Order not found");
      }
      setOrder(json.data);
      const allowed = ALLOWED_STATUS_TRANSITIONS[json.data.orderStatus];
      setNextStatus(allowed[0] ?? json.data.orderStatus);
      setNextPaymentStatus(json.data.paymentStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError("");
    setSuccess("");
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          note: statusNote.trim() || undefined,
          force: forceTransition,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: OrderDetailDTO;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Could not update order status.");
      } else {
        setOrder(json.data);
        setStatusNote("");
        setSuccess("Order status updated.");
      }
    } finally {
      setUpdating(false);
    }
  };

  const handlePaymentUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError("");
    setSuccess("");
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextPaymentStatus }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: OrderDetailDTO;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Could not update payment status.");
      } else {
        setOrder(json.data);
        setSuccess("Payment status updated.");
      }
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <p style={{ opacity: 0.7 }}>Loading order...</p>;
  if (!order) return <div className="adm-alert err">{error || "Order not found."}</div>;

  const payment = order.payments[0];
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] ?? [];

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Order {order.orderNumber}</h1>
          <p className="adm-sub">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
          <Link href="/admin/orders" className="adm-btn sm">
            &larr; Orders
          </Link>
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-grid-2">
        <div>
          <div className="adm-card" style={{ marginBottom: 18 }}>
            <h2 className="adm-section-title">Ordered Items (Snapshot)</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>SKU</th>
                    <th>Size / Color</th>
                    <th>Price</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {item.imageUrlSnapshot && (
                            <img
                              className="adm-thumb"
                              src={item.imageUrlSnapshot}
                              alt=""
                            />
                          )}
                          <strong>{item.productNameSnapshot}</strong>
                        </div>
                      </td>
                      <td style={{ fontSize: 12 }}>{item.skuSnapshot}</td>
                      <td>
                        {item.sizeSnapshot} · {item.colorSnapshot}
                      </td>
                      <td>{formatTaka(item.unitPrice)}</td>
                      <td>{item.quantity}</td>
                      <td>{formatTaka(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <hr className="adm-divider" />
            <div style={{ display: "grid", gap: 6, fontSize: 14, maxWidth: 320, marginLeft: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ opacity: 0.7 }}>Subtotal</span>
                <span>{formatTaka(order.subtotal)}</span>
              </div>
              {order.discountTotal > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#34d399" }}>
                  <span>Discounts</span>
                  <span>-{formatTaka(order.discountTotal)}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ opacity: 0.7 }}>Shipping ({AREA_LABELS[order.shippingArea]})</span>
                <span>{formatTaka(order.shippingFee)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, fontWeight: 600, color: "#d9c28f", paddingTop: 8, borderTop: "1px solid rgba(240,233,216,.12)" }}>
                <span>Total</span>
                <span>{formatTaka(order.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="adm-card">
            <h2 className="adm-section-title">Order Status History</h2>
            <div style={{ display: "grid", gap: 12 }}>
              {order.statusHistory.map((h) => (
                <div
                  key={h.id}
                  style={{
                    paddingBottom: 10,
                    borderBottom: "1px solid rgba(240,233,216,.08)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <OrderStatusBadge status={h.toStatus} />
                    <span style={{ fontSize: 12, opacity: 0.55 }}>
                      {formatDateTime(h.createdAt)}
                    </span>
                  </div>
                  {h.note && <p style={{ fontSize: 13, marginTop: 6, opacity: 0.8 }}>{h.note}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="adm-card" style={{ marginBottom: 18 }}>
            <h2 className="adm-section-title">Customer &amp; Shipping</h2>
            <p style={{ fontSize: 14, marginBottom: 6 }}>
              <strong>{order.customerName}</strong>
            </p>
            <p style={{ fontSize: 14, opacity: 0.8 }}>{order.customerPhone}</p>
            {order.customerEmail && (
              <p style={{ fontSize: 14, opacity: 0.8 }}>{order.customerEmail}</p>
            )}
            <hr className="adm-divider" />
            <p style={{ fontSize: 14, opacity: 0.85 }}>{order.shippingAddress}</p>
            <p style={{ fontSize: 13, color: "#d9c28f", marginTop: 4 }}>
              {AREA_LABELS[order.shippingArea]}
            </p>
            {order.orderNote && (
              <>
                <hr className="adm-divider" />
                <p style={{ fontSize: 12, opacity: 0.6 }}>Customer Note:</p>
                <p style={{ fontSize: 14 }}>{order.orderNote}</p>
              </>
            )}
          </div>

          <div className="adm-card" style={{ marginBottom: 18 }}>
            <h2 className="adm-section-title">Update Order Status</h2>
            <form onSubmit={handleStatusUpdate}>
              <div className="adm-field">
                <label>Next Status</label>
                <select
                  className="adm-select"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                >
                  {(forceTransition ? ORDER_STATUSES : allowedNext.length ? allowedNext : [order.orderStatus]).map(
                    (s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_LABELS[s]}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div className="adm-field">
                <label>Note (optional)</label>
                <input
                  className="adm-input"
                  placeholder="e.g. Dispatched via Steadfast"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                />
              </div>
              <label className="adm-check-row" style={{ marginBottom: 12, fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={forceTransition}
                  onChange={(e) => setForceTransition(e.target.checked)}
                />
                Override allowed workflow transitions
              </label>
              <button
                type="submit"
                className="adm-btn primary"
                style={{ width: "100%" }}
                disabled={updating}
              >
                Update Order Status
              </button>
            </form>
          </div>

          <div className="adm-card">
            <h2 className="adm-section-title">Payment Record</h2>
            <div style={{ fontSize: 14, display: "grid", gap: 6, marginBottom: 14 }}>
              <div>
                Method: <strong>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</strong>
              </div>
              <div>
                Amount: <strong>{formatTaka(order.totalAmount)}</strong>
              </div>
              {payment?.senderPhone && <div>Sender: {payment.senderPhone}</div>}
              {payment?.trxId && (
                <div>
                  TrxID: <strong style={{ color: "#d9c28f" }}>{payment.trxId}</strong>
                </div>
              )}
              {payment?.verifiedAt && (
                <div style={{ fontSize: 12, opacity: 0.65 }}>
                  Verified: {formatDateTime(payment.verifiedAt)}
                </div>
              )}
            </div>
            <form onSubmit={handlePaymentUpdate}>
              <div className="adm-field">
                <label>Payment Status</label>
                <select
                  className="adm-select"
                  value={nextPaymentStatus}
                  onChange={(e) => setNextPaymentStatus(e.target.value as PaymentStatus)}
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PAYMENT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="adm-btn"
                style={{ width: "100%" }}
                disabled={updating}
              >
                Update Payment Status
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
