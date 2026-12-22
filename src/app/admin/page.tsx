"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/StatusBadge";
import { formatDateTime, formatTaka } from "@/lib/format";

interface DashboardData {
  kpis: {
    totalOrders: number;
    pendingOrders: number;
    totalRevenue: number;
    totalProducts: number;
    totalCategories: number;
    totalCustomers: number;
  };
  recentOrders: Array<{
    id: number;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    totalAmount: number;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    createdAt: string;
  }>;
  latestProducts: Array<{
    id: number;
    name: string;
    slug: string;
    price: number;
    discountPrice: number | null;
    isPublished: boolean;
    createdAt: string;
  }>;
  salesOverview: Array<{
    day: string;
    orders: number;
    revenue: number;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then(async (r) => {
        const json = (await r.json()) as {
          ok: boolean;
          data?: DashboardData;
          error?: string;
        };
        if (!r.ok || !json.ok || !json.data) {
          throw new Error(json.error || "Failed to load dashboard");
        }
        setData(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Error"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p style={{ opacity: 0.7 }}>Loading dashboard overview...</p>;
  }

  if (error || !data) {
    return <div className="adm-alert err">{error || "Could not load dashboard."}</div>;
  }

  const maxRev = Math.max(1, ...data.salesOverview.map((d) => d.revenue));

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Dashboard</h1>
          <p className="adm-sub">Overview of NAQSH store performance and activity.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/admin/products/new" className="adm-btn primary">
            + Add Product
          </Link>
          <Link href="/admin/orders" className="adm-btn">
            View Orders
          </Link>
        </div>
      </div>

      <div className="adm-grid-kpi">
        <div className="adm-card">
          <div className="adm-kpi-label">Total Revenue</div>
          <div className="adm-kpi-val">{formatTaka(data.kpis.totalRevenue)}</div>
          <div className="adm-kpi-sub">Excluding cancelled/returned</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Total Orders</div>
          <div className="adm-kpi-val">{data.kpis.totalOrders}</div>
          <div className="adm-kpi-sub">{data.kpis.pendingOrders} pending confirmation</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Products</div>
          <div className="adm-kpi-val">{data.kpis.totalProducts}</div>
          <div className="adm-kpi-sub">{data.kpis.totalCategories} categories</div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Customers</div>
          <div className="adm-kpi-val">{data.kpis.totalCustomers}</div>
          <div className="adm-kpi-sub">Unique phone records</div>
        </div>
      </div>

      <div className="adm-card" style={{ marginBottom: 20 }}>
        <h2 className="adm-section-title">Sales Overview (Last 14 Days)</h2>
        {data.salesOverview.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.65 }}>No sales data recorded yet.</p>
        ) : (
          <div className="adm-bars">
            {data.salesOverview.map((d) => {
              const pct = Math.max(6, Math.round((d.revenue / maxRev) * 100));
              return (
                <div
                  className="adm-bar-col"
                  key={d.day}
                  title={`${d.day}: ${d.orders} orders · ${formatTaka(d.revenue)}`}
                >
                  <div className="adm-bar" style={{ height: `${pct}%` }} />
                  <span className="adm-bar-lbl">{d.day.slice(5)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="adm-grid-2">
        <div className="adm-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 className="adm-section-title" style={{ margin: 0 }}>
              Recent Orders
            </h2>
            <Link href="/admin/orders" className="adm-btn sm">
              All Orders
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No orders placed yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link
                          href={`/admin/orders/${o.id}`}
                          style={{ color: "#d9c28f", textDecoration: "none", fontWeight: 500 }}
                        >
                          {o.orderNumber}
                        </Link>
                        <div style={{ fontSize: 11, opacity: 0.55 }}>
                          {formatDateTime(o.createdAt)}
                        </div>
                      </td>
                      <td>
                        {o.customerName}
                        <div style={{ fontSize: 12, opacity: 0.6 }}>{o.customerPhone}</div>
                      </td>
                      <td>{formatTaka(o.totalAmount)}</td>
                      <td>
                        <OrderStatusBadge status={o.orderStatus} />
                      </td>
                      <td>
                        <PaymentStatusBadge status={o.paymentStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="adm-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 className="adm-section-title" style={{ margin: 0 }}>
              Latest Products
            </h2>
            <Link href="/admin/products" className="adm-btn sm">
              Manage
            </Link>
          </div>
          {data.latestProducts.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No products created yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Price</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {data.latestProducts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link
                          href={`/admin/products/${p.id}`}
                          style={{ color: "#f0e9d8", textDecoration: "none", fontWeight: 500 }}
                        >
                          {p.name}
                        </Link>
                      </td>
                      <td>{formatTaka(p.discountPrice ?? p.price)}</td>
                      <td>
                        <span
                          className="adm-badge"
                          style={{ color: p.isPublished ? "#34d399" : "#94a3b8" }}
                        >
                          {p.isPublished ? "Live" : "Draft"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
