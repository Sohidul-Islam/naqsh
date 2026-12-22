import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateOrderStatusSchema } from "@/lib/validators";
import { updateOrderStatus } from "@/services/orderService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid status update" },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatus({
      orderId: numericId,
      toStatus: parsed.data.status,
      note: parsed.data.note,
      force: parsed.data.force,
      adminId: Number(auth.session.sub),
    });

    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update order status";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
