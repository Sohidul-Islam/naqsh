"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { OrderStatus, PaymentStatus, ShippingArea } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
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
  const [editTrxId, setEditTrxId] = useState("");
  const [editSenderPhone, setEditSenderPhone] = useState("");
  const [forceTransition, setForceTransition] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [editingDetails, setEditingDetails] = useState(false);
  const [dCustomerName, setDCustomerName] = useState("");
  const [dCustomerPhone, setDCustomerPhone] = useState("");
  const [dCustomerEmail, setDCustomerEmail] = useState("");
  const [dShippingAddress, setDShippingAddress] = useState("");
  const [dShippingArea, setDShippingArea] = useState<ShippingArea>("dhaka");
  const [dShippingFee, setDShippingFee] = useState("0");
  const [dOrderNote, setDOrderNote] = useState("");
  const [dBillingName, setDBillingName] = useState("");
  const [dBillingPhone, setDBillingPhone] = useState("");
  const [dBillingEmail, setDBillingEmail] = useState("");
  const [dBillingAddress, setDBillingAddress] = useState("");

  const syncDetailsForm = (o: OrderDetailDTO) => {
    setDCustomerName(o.customerName);
    setDCustomerPhone(o.customerPhone);
    setDCustomerEmail(o.customerEmail || "");
    setDShippingAddress(o.shippingAddress);
    setDShippingArea(o.shippingArea);
    setDShippingFee(String(o.shippingFee));
    setDOrderNote(o.orderNote || "");
    setDBillingName(o.billingName || o.customerName);
    setDBillingPhone(o.billingPhone || o.customerPhone);
    setDBillingEmail(o.billingEmail || o.customerEmail || "");
    setDBillingAddress(o.billingAddress || o.shippingAddress);
    setEditTrxId(o.payments[0]?.trxId || "");
    setEditSenderPhone(o.payments[0]?.senderPhone || "");
  };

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
      syncDetailsForm(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!order) return;
    const allowed = forceTransition
      ? ORDER_STATUSES
      : ALLOWED_STATUS_TRANSITIONS[order.orderStatus] ?? [];
    if (allowed.length > 0 && !allowed.includes(nextStatus)) {
      setNextStatus(allowed[0]);
    }
  }, [order, forceTransition, nextStatus]);

  const applyStatusChange = async (targetStatus: OrderStatus, noteOverride?: string, force = forceTransition) => {
    if (!order) return;
    setError("");
    setSuccess("");
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          note: noteOverride?.trim() || undefined,
          force,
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
        const nextAllowed = ALLOWED_STATUS_TRANSITIONS[json.data.orderStatus] ?? [];
        setNextStatus(nextAllowed[0] ?? json.data.orderStatus);
        setNextPaymentStatus(json.data.paymentStatus);
        syncDetailsForm(json.data);
        setStatusNote("");
        setSuccess(`Order status updated to ${ORDER_STATUS_LABELS[json.data.orderStatus]}.`);
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyStatusChange(nextStatus, statusNote, forceTransition);
  };

  const handleDetailsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError("");
    setSuccess("");
    setUpdating(true);
    try {
      const payload = {
        customerName: dCustomerName.trim(),
        customerPhone: dCustomerPhone.trim(),
        customerEmail: dCustomerEmail.trim() || null,
        shippingAddress: dShippingAddress.trim(),
        shippingArea: dShippingArea,
        shippingFee: Number(dShippingFee),
        orderNote: dOrderNote.trim() || null,
        billingName: dBillingName.trim() || null,
        billingPhone: dBillingPhone.trim() || null,
        billingEmail: dBillingEmail.trim() || null,
        billingAddress: dBillingAddress.trim() || null,
      };
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: OrderDetailDTO;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Could not update order details.");
      } else {
        setOrder(json.data);
        syncDetailsForm(json.data);
        setEditingDetails(false);
        setSuccess("Billing & delivery information updated.");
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
        body: JSON.stringify({
          status: nextPaymentStatus,
          trxId: editTrxId.trim() || undefined,
          senderPhone: editSenderPhone.trim() || undefined,
        }),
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
        syncDetailsForm(json.data);
        setSuccess("Payment status updated.");
      }
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <BrandLoader variant="section" label="Loading order" />;
  if (!order) return <div className="adm-alert err">{error || "Order not found."}</div>;

  const payment = order.payments[0];
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] ?? [];
  const waPhone = order.customerPhone.replace(/\D/g, "");
  const waIntl = waPhone.startsWith("88") ? waPhone : `88${waPhone}`;
  const trackingUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.customerPhone)}`
      : `/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.customerPhone)}`;
  const waMessage = `Assalamu Alaikum ${order.customerName}, your NAQSH order ${order.orderNumber} status is now: ${ORDER_STATUS_LABELS[order.orderStatus]}. Track here: ${trackingUrl}`;
  const quickStatusLabels: Partial<Record<OrderStatus, string>> = {
    confirmed: "Confirm",
    processing: "Processing",
    shipped: "Ship",
    delivered: "Mark Delivered",
    cancelled: "Cancel",
    returned: "Mark Returned",
    pending: "Reopen Pending",
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Order {order.orderNumber}</h1>
          <p className="adm-sub">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="adm-no-print" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
          <a
            href={`https://wa.me/${waIntl}?text=${encodeURIComponent(waMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="adm-btn sm"
          >
            WhatsApp Customer
          </a>
          <button
            type="button"
            className="adm-btn sm"
            onClick={() => window.print()}
          >
            Print Invoice
          </button>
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
              {(order.couponDiscount > 0 || order.discountTotal > 0) && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#34d399" }}>
                  <span>
                    {order.couponCode ? `Coupon (${order.couponCode})` : "Discounts"}
                  </span>
                  <span>-{formatTaka(order.couponDiscount || order.discountTotal)}</span>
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <h2 className="adm-section-title" style={{ margin: 0 }}>Delivery &amp; Billing</h2>
              <button
                type="button"
                className="adm-btn sm"
                onClick={() => {
                  syncDetailsForm(order);
                  setEditingDetails((prev) => !prev);
                }}
              >
                {editingDetails ? "Cancel" : "Edit"}
              </button>
            </div>

            {!editingDetails ? (
              <>
                <p style={{ fontSize: 12, opacity: 0.6, marginBottom: 4 }}>Delivery Information</p>
                <p style={{ fontSize: 14, marginBottom: 4 }}>
                  <strong>{order.customerName}</strong>
                </p>
                <p style={{ fontSize: 14, opacity: 0.8 }}>{order.customerPhone}</p>
                {order.customerEmail && (
                  <p style={{ fontSize: 14, opacity: 0.8 }}>{order.customerEmail}</p>
                )}
                <p style={{ fontSize: 14, opacity: 0.85, marginTop: 6 }}>{order.shippingAddress}</p>
                <p style={{ fontSize: 13, color: "#d9c28f", marginTop: 4 }}>
                  {AREA_LABELS[order.shippingArea]} · {formatTaka(order.shippingFee)}
                </p>
                {order.orderNote && (
                  <p style={{ fontSize: 13, opacity: 0.8, marginTop: 8 }}>
                    <span style={{ opacity: 0.6 }}>Note: </span>
                    {order.orderNote}
                  </p>
                )}
                <hr className="adm-divider" />
                <p style={{ fontSize: 12, opacity: 0.6, marginBottom: 4 }}>Billing Information</p>
                <p style={{ fontSize: 14, marginBottom: 4 }}>
                  <strong>{order.billingName || order.customerName}</strong>
                </p>
                <p style={{ fontSize: 14, opacity: 0.8 }}>
                  {order.billingPhone || order.customerPhone}
                </p>
                {(order.billingEmail || order.customerEmail) && (
                  <p style={{ fontSize: 14, opacity: 0.8 }}>
                    {order.billingEmail || order.customerEmail}
                  </p>
                )}
                <p style={{ fontSize: 14, opacity: 0.85, marginTop: 6 }}>
                  {order.billingAddress || order.shippingAddress}
                </p>
              </>
            ) : (
              <form onSubmit={handleDetailsUpdate} style={{ display: "grid", gap: 10 }}>
                <p style={{ fontSize: 12, opacity: 0.65, margin: 0 }}>Delivery</p>
                <div className="adm-field">
                  <label>Customer Name</label>
                  <input className="adm-input" value={dCustomerName} onChange={(e) => setDCustomerName(e.target.value)} required />
                </div>
                <div className="adm-field">
                  <label>Customer Phone</label>
                  <input className="adm-input" value={dCustomerPhone} onChange={(e) => setDCustomerPhone(e.target.value)} required />
                </div>
                <div className="adm-field">
                  <label>Customer Email</label>
                  <input type="email" className="adm-input" value={dCustomerEmail} onChange={(e) => setDCustomerEmail(e.target.value)} />
                </div>
                <div className="adm-field">
                  <label>Shipping Address</label>
                  <textarea className="adm-textarea" value={dShippingAddress} onChange={(e) => setDShippingAddress(e.target.value)} required />
                </div>
                <div className="adm-form-grid">
                  <div className="adm-field">
                    <label>Delivery Area</label>
                    <select className="adm-select" value={dShippingArea} onChange={(e) => setDShippingArea(e.target.value as ShippingArea)}>
                      <option value="dhaka">Inside Dhaka</option>
                      <option value="out">Outside Dhaka</option>
                    </select>
                  </div>
                  <div className="adm-field">
                    <label>Delivery Fee (BDT)</label>
                    <input type="number" min={0} className="adm-input" value={dShippingFee} onChange={(e) => setDShippingFee(e.target.value)} />
                  </div>
                </div>
                <div className="adm-field">
                  <label>Order Note</label>
                  <input className="adm-input" value={dOrderNote} onChange={(e) => setDOrderNote(e.target.value)} />
                </div>
                <hr className="adm-divider" />
                <p style={{ fontSize: 12, opacity: 0.65, margin: 0 }}>Billing</p>
                <div className="adm-field">
                  <label>Billing Name</label>
                  <input className="adm-input" value={dBillingName} onChange={(e) => setDBillingName(e.target.value)} />
                </div>
                <div className="adm-field">
                  <label>Billing Phone</label>
                  <input className="adm-input" value={dBillingPhone} onChange={(e) => setDBillingPhone(e.target.value)} />
                </div>
                <div className="adm-field">
                  <label>Billing Email</label>
                  <input type="email" className="adm-input" value={dBillingEmail} onChange={(e) => setDBillingEmail(e.target.value)} />
                </div>
                <div className="adm-field">
                  <label>Billing Address</label>
                  <textarea className="adm-textarea" value={dBillingAddress} onChange={(e) => setDBillingAddress(e.target.value)} />
                </div>
                <button type="submit" className="adm-btn primary" disabled={updating}>
                  Save Billing &amp; Delivery
                </button>
              </form>
            )}
          </div>

          <div className="adm-card adm-no-print" style={{ marginBottom: 18 }}>
            <h2 className="adm-section-title">Update Order Status</h2>
            {allowedNext.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {allowedNext.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`adm-btn sm ${s === "delivered" ? "primary" : s === "cancelled" || s === "returned" ? "danger" : ""}`}
                    disabled={updating}
                    onClick={() => void applyStatusChange(s, statusNote || undefined, false)}
                  >
                    {quickStatusLabels[s] ?? ORDER_STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            )}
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

          <div className="adm-card adm-no-print">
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
              <div className="adm-field">
                <label>Sender Phone (optional)</label>
                <input
                  className="adm-input"
                  value={editSenderPhone}
                  onChange={(e) => setEditSenderPhone(e.target.value)}
                />
              </div>
              <div className="adm-field">
                <label>Transaction ID (optional)</label>
                <input
                  className="adm-input"
                  value={editTrxId}
                  onChange={(e) => setEditTrxId(e.target.value.toUpperCase())}
                />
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
