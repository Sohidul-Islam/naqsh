"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { ALLOWED_STATUS_TRANSITIONS, ORDER_STATUSES } from "@/lib/format";
import type { StorefrontSettings } from "@/lib/types";

export default function AdminOrderStatusesPage() {
  const [settings, setSettings] = useState<StorefrontSettings | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/settings").then((r) => r.json()),
      fetch("/api/admin/dashboard").then((r) => r.json()),
    ])
      .then(([setRes, dashRes]) => {
        if (setRes.ok && setRes.data) setSettings(setRes.data);
        if (dashRes.ok && dashRes.data?.statusBreakdown) {
          const map: Record<string, number> = {};
          for (const row of dashRes.data.statusBreakdown) {
            map[row.status] = row.count;
          }
          setCounts(map);
        }
      })
      .catch(() => setError("Failed to load status configuration."))
      .finally(() => setLoading(false));
  }, []);

  const updateField = (
    status: OrderStatus,
    field: "label" | "color" | "description",
    value: string
  ) => {
    if (!settings) return;
    setSettings({
      ...settings,
      orderStatusConfig: {
        ...settings.orderStatusConfig,
        [status]: {
          ...settings.orderStatusConfig[status],
          [field]: value,
        },
      },
    });
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatusConfig: settings.orderStatusConfig }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) setError(json.error || "Failed to save");
      else setSuccess("Order status configuration saved.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) return <BrandLoader variant="section" label="Loading statuses" />;

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Order Statuses</h1>
          <p className="adm-sub">Configure status labels, colors, descriptions, and view workflow transitions.</p>
        </div>
        <button type="button" className="adm-btn primary" onClick={() => void handleSave()} disabled={saving}>
          {saving ? "Saving..." : "Save Configuration"}
        </button>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Status Key</th>
                <th>Display Label</th>
                <th>Color</th>
                <th>Description</th>
                <th>Allowed Next Steps</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              {ORDER_STATUSES.map((s) => {
                const cfg = settings.orderStatusConfig[s];
                return (
                  <tr key={s}>
                    <td>
                      <code style={{ color: cfg.color }}>{s}</code>
                    </td>
                    <td>
                      <input
                        className="adm-input"
                        style={{ minWidth: 130 }}
                        value={cfg.label}
                        onChange={(e) => updateField(s, "label", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="color"
                        value={cfg.color}
                        onChange={(e) => updateField(s, "color", e.target.value)}
                        style={{ width: 42, height: 34, background: "none", border: 0, cursor: "pointer" }}
                      />
                    </td>
                    <td>
                      <input
                        className="adm-input"
                        style={{ minWidth: 220 }}
                        value={cfg.description}
                        onChange={(e) => updateField(s, "description", e.target.value)}
                      />
                    </td>
                    <td style={{ fontSize: 12, opacity: 0.75 }}>
                      {ALLOWED_STATUS_TRANSITIONS[s].length > 0
                        ? ALLOWED_STATUS_TRANSITIONS[s].join(", ")
                        : "Terminal"}
                    </td>
                    <td>
                      <Link
                        href={`/admin/orders?status=${s}`}
                        className="adm-btn sm"
                      >
                        {counts[s] ?? 0}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
