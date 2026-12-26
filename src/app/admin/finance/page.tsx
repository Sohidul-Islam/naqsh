"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ExpenseCategory } from "@/db/schema";
import { BrandLoader } from "@/components/BrandLoader";
import { formatDateTime, formatTaka } from "@/lib/format";
import type { BusinessExpenseDTO, FinanceSummaryDTO } from "@/lib/types";

type RangeKey = "all" | "30d" | "90d" | "7d";

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  marketing: "Marketing / Promotion",
  packaging: "Packaging",
  delivery: "Delivery / Courier",
  operations: "Operations",
  investment: "Capital Investment",
  other: "Other",
};

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "all", label: "All Time" },
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "7d", label: "Last 7 Days" },
];

export default function AdminFinancePage() {
  const [range, setRange] = useState<RangeKey>("all");
  const [summary, setSummary] = useState<FinanceSummaryDTO | null>(null);
  const [expenses, setExpenses] = useState<BusinessExpenseDTO[]>([]);
  const [catFilter, setCatFilter] = useState<"" | ExpenseCategory>("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("marketing");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const expQs = new URLSearchParams();
      if (catFilter) expQs.set("category", catFilter);
      if (search.trim()) expQs.set("search", search.trim());

      const [finRes, expRes] = await Promise.all([
        fetch(`/api/admin/finance?range=${range}`),
        fetch(`/api/admin/expenses?${expQs.toString()}`),
      ]);
      const finJson = (await finRes.json()) as {
        ok: boolean;
        data?: FinanceSummaryDTO;
        error?: string;
      };
      if (!finRes.ok || !finJson.ok || !finJson.data) {
        throw new Error(finJson.error || "Failed to load finance summary");
      }
      setSummary(finJson.data);

      const expJson = (await expRes.json()) as {
        ok: boolean;
        data?: { items: BusinessExpenseDTO[] };
      };
      if (expRes.ok && expJson.ok && expJson.data) {
        setExpenses(expJson.data.items);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load finance data");
    } finally {
      setLoading(false);
    }
  }, [range, catFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          amount: Number(amount),
          expenseDate,
          note: note.trim(),
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to add expense");
      } else {
        setSuccess("Expense recorded.");
        setTitle("");
        setAmount("");
        setNote("");
        void load();
      }
    } catch {
      setError("Network error while adding expense.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm("Delete this expense entry?")) return;
    setError("");
    setSuccess("");
    const res = await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || "Failed to delete expense");
    } else {
      setSuccess("Expense deleted.");
      void load();
    }
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Profit, Loss &amp; Expenses</h1>
          <p className="adm-sub">
            Track revenue, product cost (COGS), promo discounts, expenses, investment, and net profit.
          </p>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.key}
              type="button"
              className={`adm-btn sm ${range === r.key ? "primary" : ""}`}
              onClick={() => setRange(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      {loading && !summary ? (
        <BrandLoader variant="section" label="Calculating profit & loss" />
      ) : summary ? (
        <>
          <div className="adm-grid-kpi">
            <div className="adm-card">
              <div className="adm-kpi-label">Net Product Revenue</div>
              <div className="adm-kpi-val">{formatTaka(summary.netProductRevenue)}</div>
              <div className="adm-kpi-sub">
                Gross: {formatTaka(summary.grossSales)} · Discounts: -{formatTaka(summary.promoDiscounts)}
              </div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">COGS (Product Cost)</div>
              <div className="adm-kpi-val">{formatTaka(summary.totalCogs)}</div>
              <div className="adm-kpi-sub">{summary.orderCount} active orders</div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Gross Profit</div>
              <div
                className="adm-kpi-val"
                style={{ color: summary.grossProfit >= 0 ? "#34d399" : "#fca5a5" }}
              >
                {formatTaka(summary.grossProfit)}
              </div>
              <div className="adm-kpi-sub">Margin: {summary.grossMarginPct}%</div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Operating &amp; Promo Expenses</div>
              <div className="adm-kpi-val" style={{ color: "#fca5a5" }}>
                {formatTaka(summary.operatingExpenses)}
              </div>
              <div className="adm-kpi-sub">Excl. capital investment</div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Net Profit / Loss</div>
              <div
                className="adm-kpi-val"
                style={{ color: summary.netProfit >= 0 ? "#34d399" : "#fca5a5" }}
              >
                {summary.netProfit >= 0 ? "+" : ""}
                {formatTaka(summary.netProfit)}
              </div>
              <div className="adm-kpi-sub">Net Margin: {summary.netMarginPct}%</div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Total Investment</div>
              <div className="adm-kpi-val">{formatTaka(summary.totalInvestment)}</div>
              <div className="adm-kpi-sub">
                Lots: {formatTaka(summary.lotInvestment)} · Capital:{" "}
                {formatTaka(summary.capitalExpenses)}
              </div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Current Inventory Value</div>
              <div className="adm-kpi-val">{formatTaka(summary.inventoryCostValue)}</div>
              <div className="adm-kpi-sub">
                Potential Retail: {formatTaka(summary.inventoryRetailValue)}
              </div>
            </div>
            <div className="adm-card">
              <div className="adm-kpi-label">Payment Collection</div>
              <div className="adm-kpi-val">{formatTaka(summary.paidRevenue)}</div>
              <div className="adm-kpi-sub">
                Unpaid: {formatTaka(summary.unpaidReceivable)} · Lost (C/R):{" "}
                {formatTaka(summary.lostRevenue)}
              </div>
            </div>
          </div>

          <div className="adm-card" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <h2 className="adm-section-title" style={{ margin: 0 }}>
                Expense Breakdown by Category
              </h2>
              <Link href="/admin/lots" className="adm-btn sm">
                View Purchase Lots
              </Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 145px), 1fr))", gap: 10 }}>
              {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                <div
                  key={cat}
                  style={{
                    background: "#050e0d",
                    border: "1px solid rgba(240,233,216,.1)",
                    borderRadius: 8,
                    padding: "10px 12px",
                  }}
                >
                  <div style={{ fontSize: 11, opacity: 0.65, textTransform: "uppercase", letterSpacing: ".06em" }}>
                    {CATEGORY_LABELS[cat]}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 600, color: "#d9c28f", marginTop: 4 }}>
                    {formatTaka(summary.expensesByCategory[cat] ?? 0)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}

      <div className="adm-grid-2">
        <div className="adm-card">
          <h2 className="adm-section-title">Expense &amp; Investment Ledger</h2>
          <div className="adm-toolbar">
            <input
              type="search"
              className="adm-input"
              style={{ maxWidth: 220 }}
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="adm-select"
              style={{ maxWidth: 190 }}
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as "" | ExpenseCategory)}
            >
              <option value="">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          {expenses.length === 0 ? (
            <p style={{ fontSize: 13, opacity: 0.65 }}>No expenses recorded yet.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td style={{ fontSize: 12 }}>{formatDateTime(ex.expenseDate)}</td>
                      <td>
                        <strong>{ex.title}</strong>
                        {ex.note && (
                          <div style={{ fontSize: 12, opacity: 0.6 }}>{ex.note}</div>
                        )}
                      </td>
                      <td>
                        <span className="adm-badge" style={{ color: "#d9c28f" }}>
                          {ex.category}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatTaka(ex.amount)}</td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn sm danger"
                          onClick={() => void handleDeleteExpense(ex.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form className="adm-card" onSubmit={handleAddExpense}>
          <h2 className="adm-section-title">Record Expense / Investment</h2>
          <div className="adm-field">
            <label>Title *</label>
            <input
              className="adm-input"
              placeholder="e.g. Facebook Eid Ad Campaign"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Category</label>
              <select
                className="adm-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              >
                {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label>Amount (BDT) *</label>
              <input
                type="number"
                className="adm-input"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="adm-field">
            <label>Date</label>
            <input
              type="date"
              className="adm-input"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>
          <div className="adm-field">
            <label>Note (optional)</label>
            <textarea
              className="adm-textarea"
              placeholder="Details, campaign name, or invoice ref"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button type="submit" className="adm-btn primary" disabled={saving}>
            {saving ? "Saving..." : "+ Record Entry"}
          </button>
        </form>
      </div>
    </div>
  );
}

