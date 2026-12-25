import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { trackOrderQuerySchema } from "@/lib/validators";
import { trackOrder } from "@/services/orderService";

export async function GET(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Database is not configured yet." },
        { status: 503 }
      );
    }

    const parsed = trackOrderQuerySchema.safeParse({
      orderNumber: request.nextUrl.searchParams.get("orderNumber") || "",
      phone: request.nextUrl.searchParams.get("phone") || "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid lookup details" },
        { status: 400 }
      );
    }

    const order = await trackOrder(parsed.data.orderNumber, parsed.data.phone);
    if (!order) {
      return NextResponse.json(
        { ok: false, error: "No order found matching that order number and phone." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        shippingAddress: order.shippingAddress,
        shippingArea: order.shippingArea,
        billingName: order.billingName,
        billingPhone: order.billingPhone,
        billingEmail: order.billingEmail,
        billingAddress: order.billingAddress,
        subtotal: order.subtotal,
        discountTotal: order.discountTotal,
        couponCode: order.couponCode,
        couponDiscount: order.couponDiscount,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        createdAt: order.createdAt,
        items: order.items,
        statusHistory: order.statusHistory.map((h) => ({
          id: h.id,
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          createdAt: h.createdAt,
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/orders/track error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to track order" },
      { status: 500 }
    );
  }
}
