import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getFinanceSummary, type FinanceRange } from "@/services/financeService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawRange = request.nextUrl.searchParams.get("range");
    const range: FinanceRange =
      rawRange === "7d" || rawRange === "30d" || rawRange === "90d" || rawRange === "all"
        ? rawRange
        : "all";

    const data = await getFinanceSummary(range);
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/finance error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load finance summary" },
      { status: 500 }
    );
  }
}

