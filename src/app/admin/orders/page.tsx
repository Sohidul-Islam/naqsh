"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/StatusBadge";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  formatDateTime,
  formatTaka,
} from "@/lib/format";
import type { PaginatedResult } from "@/lib/types";

interface OrderRow {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export default function AdminOrdersPage() {
  const [data, setData] = useState<PaginatedResult<OrderRow> | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (search.trim()) qs.set("search", search.trim());
      if (status) qs.set("status", status);
      if (paymentStatus) qs.set("paymentStatus", paymentStatus);
      const res = await fetch(`/api/admin/orders?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<OrderRow>;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load orders");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Orders</h1>
          <p className="adm-sub">Manage customer orders, payments, and fulfillment status.</p>
        </div>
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
            placeholder="Order #, name, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="adm-select"
            style={{ maxWidth: 180 }}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Order Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            style={{ maxWidth: 190 }}
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Payment Statuses</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <button type="submit" className="adm-btn">
            Filter
          </button>
        </form>

        {loading ? (
          <BrandLoader variant="compact" label="Loading orders" />
        ) : !data || data.items.length === 0 ? (
          <p style={{ opacity: 0.7 }}>No orders found.</p>
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Total</th>
                    <th>Order Status</th>
                    <th>Payment</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link
                          href={`/admin/orders/${o.id}`}
                          style={{ color: "#d9c28f", textDecoration: "none", fontWeight: 500 }}
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td>
                        {o.customerName}
                        <div style={{ fontSize: 12, opacity: 0.6 }}>{o.customerPhone}</div>
                      </td>
                      <td style={{ fontSize: 13 }}>{formatDateTime(o.createdAt)}</td>
                      <td>{PAYMENT_METHOD_LABELS[o.paymentMethod]}</td>
                      <td>{formatTaka(o.totalAmount)}</td>
                      <td>
                        <OrderStatusBadge status={o.orderStatus} />
                      </td>
                      <td>
                        <PaymentStatusBadge status={o.paymentStatus} />
                      </td>
                      <td>
                        <Link href={`/admin/orders/${o.id}`} className="adm-btn sm">
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.totalPages > 1 && (
              <div className="adm-pager">
                <span>
                  Page {data.page} of {data.totalPages} ({data.total} orders)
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
    </div>
  );
}
