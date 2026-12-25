import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateOrderDetailsSchema } from "@/lib/validators";
import { getOrderById, updateOrderDetails } from "@/services/orderService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  }

  const order = await getOrderById(numericId);
  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, data: order });
}

export async function PATCH(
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
    const parsed = updateOrderDetailsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const updated = await updateOrderDetails({
      orderId: numericId,
      data: parsed.data,
      adminId: Number(auth.session.sub),
    });

    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update order details";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
