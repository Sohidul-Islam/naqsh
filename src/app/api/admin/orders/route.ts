import { NextRequest, NextResponse } from "next/server";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/format";
import { listOrders } from "@/services/orderService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const rawStatus = sp.get("status");
    const rawPayStatus = sp.get("paymentStatus");

    const orderStatus = ORDER_STATUSES.includes(rawStatus as OrderStatus)
      ? (rawStatus as OrderStatus)
      : undefined;
    const paymentStatus = PAYMENT_STATUSES.includes(rawPayStatus as PaymentStatus)
      ? (rawPayStatus as PaymentStatus)
      : undefined;

    const data = await listOrders({
      search: sp.get("search") || undefined,
      orderStatus,
      paymentStatus,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    });

    return NextResponse.json({
      ok: true,
      data: {
        ...data,
        items: data.items.map((o) => ({
          ...o,
          createdAt: o.createdAt.toISOString(),
          updatedAt: o.updatedAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/admin/orders error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load orders" },
      { status: 500 }
    );
  }
}
