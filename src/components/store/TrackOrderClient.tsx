"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { OrderStatus, PaymentMethod, PaymentStatus, ShippingArea } from "@/db/schema";
import {
  AREA_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatDateTime,
  formatTaka,
} from "@/lib/format";
import { Ornament } from "./BrandSvgs";

interface TrackedOrder {
  orderNumber: string;
  customerName: string;
  shippingAddress?: string;
  shippingArea: ShippingArea;
  billingName?: string | null;
  billingPhone?: string | null;
  billingAddress?: string | null;
  subtotal: number;
  discountTotal?: number;
  couponCode?: string | null;
  couponDiscount?: number;
  shippingFee: number;
  totalAmount: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
  items: Array<{
    id: number;
    productNameSnapshot: string;
    sizeSnapshot: string;
    quantity: number;
    lineTotal: number;
    imageUrlSnapshot: string | null;
  }>;
  statusHistory: Array<{
    id: number;
    toStatus: OrderStatus;
    note: string | null;
    createdAt: string;
  }>;
}

const PROGRESS_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

export function TrackOrderClient() {
  const sp = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(sp.get("orderNumber") || "");
  const [phone, setPhone] = useState(sp.get("phone") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const performLookup = async (num: string, ph: string) => {
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(num.trim())}&phone=${encodeURIComponent(ph.trim())}`
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: TrackedOrder;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Order not found.");
      } else {
        setOrder(json.data);
      }
    } catch {
      setError("Could not reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialNum = sp.get("orderNumber");
    const initialPhone = sp.get("phone");
    if (initialNum && initialPhone) {
      void performLookup(initialNum, initialPhone);
    }
  }, [sp]);

  return (
    <div className="track-page">
      <div className="shop-head" style={{ marginBottom: 24 }}>
        <Ornament />
        <h1>Track Your Order</h1>
        <p>Enter your NAQSH order number and mobile number to see live status updates.</p>
      </div>

      <div className="track-card">
        <form
          className="track-form"
          onSubmit={(e) => {
            e.preventDefault();
            void performLookup(orderNumber, phone);
          }}
        >
          <div className="fld" style={{ marginBottom: 0 }}>
            <label htmlFor="t-num">Order number</label>
            <input
              id="t-num"
              placeholder="NQ261222-1234"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              required
            />
          </div>
          <div className="fld" style={{ marginBottom: 0 }}>
            <label htmlFor="t-phone">Mobile number</label>
            <input
              id="t-phone"
              type="tel"
              placeholder="01XXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <button className="btn gold" type="submit" disabled={loading}>
            {loading ? "Checking..." : "Track"}
          </button>
        </form>
        {error && (
          <p style={{ color: "#e6b3a4", marginTop: 14, fontSize: 14 }} role="status">
            {error}
          </p>
        )}
      </div>

      {order && (
        <div className="track-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              paddingBottom: 18,
              borderBottom: "1px solid var(--line)",
            }}
          >
            <div>
              <p style={{ fontSize: 12, letterSpacing: ".16em", color: "var(--gold)", textTransform: "uppercase" }}>
                Order {order.orderNumber}
              </p>
              <h2 style={{ fontSize: 28, marginTop: 4 }}>{order.customerName}</h2>
              <small style={{ opacity: 0.65 }}>
                Placed {formatDateTime(order.createdAt)} · {AREA_LABELS[order.shippingArea]}
              </small>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className="badge-pill">{ORDER_STATUS_LABELS[order.orderStatus]}</span>
              <span className="badge-pill" style={{ opacity: 0.8 }}>
                Payment: {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </span>
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            {order.orderStatus === "cancelled" || order.orderStatus === "returned" ? (
              <div className="track-alert">
                This order has been marked as{" "}
                <strong>{ORDER_STATUS_LABELS[order.orderStatus]}</strong>.
              </div>
            ) : (
              <ol className="track-stepper" aria-label="Order progress">
                {PROGRESS_STEPS.map((st, idx) => {
                  const currentIdx = PROGRESS_STEPS.indexOf(order.orderStatus);
                  const state =
                    idx < currentIdx ? "done" : idx === currentIdx ? "current" : "todo";
                  return (
                    <li key={st} className={`ts-step ${state}`}>
                      <span className="ts-dot" aria-hidden="true">
                        {state === "done" ? "\u2713" : idx + 1}
                      </span>
                      <span className="ts-lbl">{ORDER_STATUS_LABELS[st]}</span>
                    </li>
                  );
                })}
              </ol>
            )}

            <h3 style={{ fontSize: 14, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 10 }}>
              Items
            </h3>
            {order.items.map((item) => (
              <div className="oi" key={item.id}>
                <div className="th">
                  <img
                    src={item.imageUrlSnapshot || "/images/products/classic-green-std.jpg"}
                    alt=""
                  />
                  <b>{item.quantity}</b>
                </div>
                <div className="on">
                  {item.productNameSnapshot}
                  <small>Size {item.sizeSnapshot}</small>
                </div>
                <div className="op">{formatTaka(item.lineTotal)}</div>
              </div>
            ))}
            <div className="ot">
              <div>
                <span>Method</span>
                <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
              </div>
              <div>
                <span>Subtotal</span>
                <span>{formatTaka(order.subtotal)}</span>
              </div>
              {(order.couponDiscount || order.discountTotal || 0) > 0 && (
                <div style={{ color: "#34d399" }}>
                  <span>
                    {order.couponCode ? `Coupon (${order.couponCode})` : "Discount"}
                  </span>
                  <span>-{formatTaka(order.couponDiscount || order.discountTotal || 0)}</span>
                </div>
              )}
              <div>
                <span>Delivery</span>
                <span>{formatTaka(order.shippingFee)}</span>
              </div>
              <div className="gt">
                <span>Total</span>
                <span>
                  <small>BDT</small>
                  <b>{formatTaka(order.totalAmount)}</b>
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 28 }}>
            <h3 style={{ fontSize: 14, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--gold)" }}>
              Status Timeline
            </h3>
            <div className="track-timeline">
              {order.statusHistory.map((h) => (
                <div className="track-step" key={h.id}>
                  <strong>{ORDER_STATUS_LABELS[h.toStatus]}</strong>
                  {h.note && <p style={{ fontSize: 14, opacity: 0.8 }}>{h.note}</p>}
                  <small>{formatDateTime(h.createdAt)}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
