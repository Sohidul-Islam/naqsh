import { NextRequest, NextResponse } from "next/server";
import type { ExpenseCategory } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { createExpenseSchema } from "@/lib/validators";
import { createExpense, listExpenses } from "@/services/financeService";

const VALID_CATEGORIES = new Set<ExpenseCategory>([
  "marketing",
  "packaging",
  "delivery",
  "operations",
  "investment",
  "other",
]);

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const catParam = sp.get("category") as ExpenseCategory | null;
    const category = catParam && VALID_CATEGORIES.has(catParam) ? catParam : undefined;

    const data = await listExpenses({
      search: sp.get("search") || undefined,
      category,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 25),
    });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/expenses error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load expenses" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid expense data" },
        { status: 400 }
      );
    }

    const created = await createExpense(parsed.data, Number(auth.session.sub));
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to add expense";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

