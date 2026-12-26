import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteExpense } from "@/services/financeService";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid expense ID" }, { status: 400 });
  }

  const deleted = await deleteExpense(numericId);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Expense not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

