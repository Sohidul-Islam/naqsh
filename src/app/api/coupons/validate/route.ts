import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { validateCouponSchema } from "@/lib/validators";
import { validateCouponForSubtotal } from "@/services/couponService";

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Database is not configured yet." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = validateCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid coupon request" },
        { status: 400 }
      );
    }

    const result = await validateCouponForSubtotal(parsed.data.code, parsed.data.subtotal);
    if (!result.valid) {
      return NextResponse.json(
        { ok: false, error: result.message || "Coupon is not valid", data: result },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    console.error("POST /api/coupons/validate error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to validate coupon" },
      { status: 500 }
    );
  }
}
