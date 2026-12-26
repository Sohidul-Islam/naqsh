"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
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
    outOfStockCount: number;
    lowStockCount: number;
  };
  finance: {
    netRevenue: number;
    totalCogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    totalLotInvestment: number;
    totalInvestment: number;
    promoDiscounts: number;
    paidRevenue: number;
    unpaidReceivable: number;
    inventoryCostValue: number;
  };
  statusBreakdown: Array<{ status: OrderStatus; count: number }>;
  paymentBreakdown: Array<{ status: PaymentStatus; count: number; total: number }>;
  bestSellers: Array<{
    productId: number | null;
    name: string;
    unitsSold: number;
    revenue: number;
    estimatedProfit: number;
  }>;
  outOfStockVariants: Array<{
    id: number;
    productId: number;
    productName: string;
    size: string;
    sku: string;
    stockQty: number;
  }>;
  lowStockVariants: Array<{
    id: number;
    productId: number;
    productName: string;
    size: string;
    sku: string;
    stockQty: number;
    lowStockThreshold: number;
  }>;
  mostReturnedProducts: Array<{
    productId: number | null;
    name: string;
    returnedQty: number;
    totalOrderedQty: number;
    returnRatePct: number;
  }>;
  slowMovingProducts: Array<{
    productId: number;
    name: string;
    price: number;
    unitsSold: number;
    totalStock: number;
  }>;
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
    return <BrandLoader variant="section" label="Loading dashboard" />;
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
          <p className="adm-sub">Complete overview of sales, profit/loss, stock alerts &amp; analytics.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/admin/lots" className="adm-btn">
            + Purchase Lot
          </Link>
          <Link href="/admin/finance" className="adm-btn">
            Profit &amp; Loss
          </Link>
          <Link href="/admin/products/new" className="adm-btn primary">
            + Add Product
          </Link>
        </div>
      </div>

      <div className="adm-grid-kpi">
        <div className="adm-card">
          <div className="adm-kpi-label">Net Revenue</div>
          <div className="adm-kpi-val">{formatTaka(data.finance.netRevenue)}</div>
          <div className="adm-kpi-sub">
            Discounts: -{formatTaka(data.finance.promoDiscounts)}
          </div>
        </div>
        <Link
          href="/admin/finance"
          className="adm-card"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="adm-kpi-label">Net Profit / Loss</div>
          <div
            className="adm-kpi-val"
            style={{ color: data.finance.netProfit >= 0 ? "#34d399" : "#fca5a5" }}
          >
            {data.finance.netProfit >= 0 ? "+" : ""}
            {formatTaka(data.finance.netProfit)}
          </div>
          <div className="adm-kpi-sub">
            Gross: {formatTaka(data.finance.grossProfit)} · Exp: {formatTaka(data.finance.operatingExpenses)}
          </div>
        </Link>
        <Link
          href="/admin/lots"
          className="adm-card"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="adm-kpi-label">Total Investment</div>
          <div className="adm-kpi-val">{formatTaka(data.finance.totalInvestment)}</div>
          <div className="adm-kpi-sub">
            Lots: {formatTaka(data.finance.totalLotInvestment)} · Stock Cost: {formatTaka(data.finance.inventoryCostValue)}
          </div>
        </Link>
        <Link
          href="/admin/orders"
          className="adm-card"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="adm-kpi-label">Total Orders</div>
          <div className="adm-kpi-val">{data.kpis.totalOrders}</div>
          <div className="adm-kpi-sub">{data.kpis.pendingOrders} pending confirmation</div>
        </Link>
        <Link
          href="/admin/inventory?status=out_of_stock"
          className="adm-card"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="adm-kpi-label">Stock Alerts</div>
          <div
            className="adm-kpi-val"
            style={{ color: data.kpis.outOfStockCount > 0 ? "#fca5a5" : "#d9c28f" }}
          >
            {data.kpis.outOfStockCount} out / {data.kpis.lowStockCount} low
          </div>
          <div className="adm-kpi-sub">Click to manage sizes</div>
        </Link>
        <div className="adm-card">
          <div className="adm-kpi-label">Catalog &amp; Customers</div>
          <div className="adm-kpi-val">{data.kpis.totalProducts}</div>
          <div className="adm-kpi-sub">
            {data.kpis.totalCategories} categories · {data.kpis.totalCustomers} customers
          </div>
        </div>
      </div>

      {(data.statusBreakdown.length > 0 || data.paymentBreakdown.length > 0) && (
        <div className="adm-grid-2" style={{ marginBottom: 18 }}>
          <div className="adm-card">
            <h2 className="adm-section-title">Order Status Breakdown</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {data.statusBreakdown.map((s) => (
                <div
                  key={s.status}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    background: "#050e0d",
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(240,233,216,.1)",
                  }}
                >
                  <OrderStatusBadge status={s.status} />
                  <strong>{s.count}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="adm-card">
            <h2 className="adm-section-title">Payment Status Breakdown</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {data.paymentBreakdown.map((p) => (
                <div
                  key={p.status}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    background: "#050e0d",
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(240,233,216,.1)",
                  }}
                >
                  <PaymentStatusBadge status={p.status} />
                  <span style={{ fontSize: 12 }}>
                    <strong>{p.count}</strong> ({formatTaka(p.total)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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

      <div className="adm-grid-2" style={{ marginBottom: 18 }}>
        <div className="adm-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 className="adm-section-title" style={{ margin: 0 }}>
              Best-Selling Products
            </h2>
            <Link href="/admin/products" className="adm-btn sm">
              All Products
            </Link>
          </div>
          {data.bestSellers.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No completed sales yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Units</th>
                    <th>Revenue</th>
                    <th>Est. Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bestSellers.map((p, idx) => (
                    <tr key={`${p.productId ?? p.name}-${idx}`}>
                      <td>
                        {p.productId ? (
                          <Link
                            href={`/admin/products/${p.productId}`}
                            style={{ color: "#f0e9d8", textDecoration: "none", fontWeight: 500 }}
                          >
                            {p.name}
                          </Link>
                        ) : (
                          p.name
                        )}
                      </td>
                      <td><strong>{p.unitsSold}</strong></td>
                      <td>{formatTaka(p.revenue)}</td>
                      <td style={{ color: p.estimatedProfit >= 0 ? "#34d399" : "#fca5a5" }}>
                        {formatTaka(p.estimatedProfit)}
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
              Out-of-Stock &amp; Low-Stock Sizes
            </h2>
            <Link href="/admin/inventory?status=out_of_stock" className="adm-btn sm">
              Restock
            </Link>
          </div>
          {data.outOfStockVariants.length === 0 && data.lowStockVariants.length === 0 ? (
            <p style={{ fontSize: 13, color: "#34d399" }}>
              All active sizes are well stocked!
            </p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Size</th>
                    <th>SKU</th>
                    <th>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {data.outOfStockVariants.map((v) => (
                    <tr key={`out-${v.id}`}>
                      <td>
                        <Link
                          href={`/admin/products/${v.productId}`}
                          style={{ color: "#f0e9d8", textDecoration: "none" }}
                        >
                          {v.productName}
                        </Link>
                      </td>
                      <td><span className="adm-badge" style={{ color: "#fca5a5" }}>{v.size}</span></td>
                      <td style={{ fontSize: 12 }}>{v.sku}</td>
                      <td><strong style={{ color: "#fca5a5" }}>0 (Out)</strong></td>
                    </tr>
                  ))}
                  {data.lowStockVariants.map((v) => (
                    <tr key={`low-${v.id}`}>
                      <td>
                        <Link
                          href={`/admin/products/${v.productId}`}
                          style={{ color: "#f0e9d8", textDecoration: "none" }}
                        >
                          {v.productName}
                        </Link>
                      </td>
                      <td><span className="adm-badge" style={{ color: "#d9c28f" }}>{v.size}</span></td>
                      <td style={{ fontSize: 12 }}>{v.sku}</td>
                      <td><strong style={{ color: "#d9c28f" }}>{v.stockQty} left</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="adm-grid-2" style={{ marginBottom: 18 }}>
        <div className="adm-card">
          <h2 className="adm-section-title">Most Returned / Cancelled Products</h2>
          {data.mostReturnedProducts.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No returns or cancellations recorded yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Returned / Cancelled</th>
                    <th>Total Ordered</th>
                    <th>Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.mostReturnedProducts.map((p, idx) => (
                    <tr key={`${p.productId ?? p.name}-${idx}`}>
                      <td>{p.name}</td>
                      <td style={{ color: "#fca5a5", fontWeight: 600 }}>{p.returnedQty}</td>
                      <td>{p.totalOrderedQty}</td>
                      <td>{p.returnRatePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="adm-card">
          <h2 className="adm-section-title">Slow-Moving / Unsold Products</h2>
          {data.slowMovingProducts.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No published products found.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Sold</th>
                    <th>Stock</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slowMovingProducts.map((p) => (
                    <tr key={p.productId}>
                      <td>
                        <Link
                          href={`/admin/products/${p.productId}`}
                          style={{ color: "#f0e9d8", textDecoration: "none" }}
                        >
                          {p.name}
                        </Link>
                      </td>
                      <td style={{ color: p.unitsSold === 0 ? "#fca5a5" : "#d9c28f" }}>
                        {p.unitsSold}
                      </td>
                      <td>{p.totalStock}</td>
                      <td>{formatTaka(p.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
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
          <h2 className="adm-section-title">Quick Actions</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            <Link href="/admin/lots" className="adm-btn">Purchase Lots</Link>
            <Link href="/admin/finance" className="adm-btn">Profit &amp; Loss</Link>
            <Link href="/admin/inventory" className="adm-btn">Size Inventory</Link>
            <Link href="/admin/coupons" className="adm-btn">Coupons &amp; Promos</Link>
            <Link href="/admin/banners" className="adm-btn">Banners</Link>
            <Link href="/admin/settings" className="adm-btn">Delivery &amp; Settings</Link>
          </div>
          <hr className="adm-divider" />
          <div style={{ fontSize: 12, opacity: 0.7, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <span>Paid Collected: <strong style={{ color: "#34d399" }}>{formatTaka(data.finance.paidRevenue)}</strong></span>
            <span>Unpaid Receivable: <strong style={{ color: "#d9c28f" }}>{formatTaka(data.finance.unpaidReceivable)}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}
