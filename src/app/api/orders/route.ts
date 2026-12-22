import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { createOrderSchema } from "@/lib/validators";
import { createOrder } from "@/services/orderService";

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Database is not configured yet. Please contact support." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Please check your order details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const result = await createOrder({
      ...parsed.data,
      email: parsed.data.email || undefined,
      note: parsed.data.note || undefined,
      sender: parsed.data.sender || undefined,
      trx: parsed.data.trx || undefined,
    });

    return NextResponse.json({ ok: true, data: result }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to place order.";
    const isClientError =
      /out of stock|only \d+ left|no longer available|not available|insufficient stock/i.test(
        message
      );
    return NextResponse.json(
      { ok: false, error: message },
      { status: isClientError ? 409 : 500 }
    );
  }
}
