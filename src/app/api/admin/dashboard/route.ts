import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDashboardStats } from "@/services/dashboardService";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await getDashboardStats();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/dashboard error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load dashboard stats" },
      { status: 500 }
    );
  }
}
