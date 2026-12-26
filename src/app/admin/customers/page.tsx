"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ShippingArea } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { OrderStatusBadge } from "@/components/admin/StatusBadge";
import { AREA_LABELS, formatDateTime, formatTaka } from "@/lib/format";
import type { PaginatedResult } from "@/lib/types";
import type { OrderStatus } from "@/db/schema";

interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  defaultAddress: string | null;
  defaultArea: ShippingArea | null;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

interface CustomerDetail extends CustomerRow {
  orders: Array<{
    id: number;
    orderNumber: string;
    totalAmount: number;
    orderStatus: OrderStatus;
    createdAt: string;
  }>;
}

export default function AdminCustomersPage() {
  const [data, setData] = useState<PaginatedResult<CustomerRow> | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<CustomerDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/admin/customers?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<CustomerRow>;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load customers");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCustomer = async (id: number) => {
    const res = await fetch(`/api/admin/customers/${id}`);
    const json = (await res.json()) as { ok: boolean; data?: CustomerDetail };
    if (json.ok && json.data) setSelected(json.data);
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Customers</h1>
          <p className="adm-sub">Customer directory, order counts, and lifetime value.</p>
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
            style={{ maxWidth: 320 }}
            placeholder="Search name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="adm-btn">
            Search
          </button>
        </form>

        {loading ? (
          <BrandLoader variant="compact" label="Loading customers" />
        ) : !data || data.items.length === 0 ? (
          <p style={{ opacity: 0.7 }}>No customers yet.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Area</th>
                  <th>Orders</th>
                  <th>Total Spent</th>
                  <th>Joined</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      {c.email && <div style={{ fontSize: 12, opacity: 0.6 }}>{c.email}</div>}
                    </td>
                    <td>{c.phone}</td>
                    <td>{c.defaultArea ? AREA_LABELS[c.defaultArea] : "-"}</td>
                    <td>{c.orderCount}</td>
                    <td>{formatTaka(c.totalSpent)}</td>
                    <td style={{ fontSize: 13 }}>{formatDateTime(c.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="adm-btn sm"
                        onClick={() => void openCustomer(c.id)}
                      >
                        Orders
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="adm-modal-ov" onClick={() => setSelected(null)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="adm-section-title">{selected.name}</h3>
            <p style={{ fontSize: 14, opacity: 0.8 }}>
              {selected.phone}
              {selected.email ? ` · ${selected.email}` : ""}
            </p>
            {selected.defaultAddress && (
              <p style={{ fontSize: 13, opacity: 0.65, marginTop: 4 }}>
                {selected.defaultAddress}
              </p>
            )}
            <hr className="adm-divider" />
            {selected.orders.length === 0 ? (
              <p style={{ fontSize: 13, opacity: 0.7 }}>No orders.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <Link
                            href={`/admin/orders/${o.id}`}
                            style={{ color: "#d9c28f", textDecoration: "none" }}
                          >
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td>{formatTaka(o.totalAmount)}</td>
                        <td>
                          <OrderStatusBadge status={o.orderStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
              <button type="button" className="adm-btn" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
