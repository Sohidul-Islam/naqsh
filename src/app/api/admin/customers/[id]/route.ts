import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getCustomerDetail } from "@/services/customerService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid customer ID" }, { status: 400 });
  }

  const data = await getCustomerDetail(numericId);
  if (!data) {
    return NextResponse.json({ ok: false, error: "Customer not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data });
}
