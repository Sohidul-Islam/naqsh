import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { couponUpdateSchema } from "@/lib/validators";
import { deleteCoupon, getCouponById, updateCoupon } from "@/services/couponService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid coupon ID" }, { status: 400 });
  }

  const coupon = await getCouponById(numericId);
  if (!coupon) {
    return NextResponse.json({ ok: false, error: "Coupon not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: coupon });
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
    return NextResponse.json({ ok: false, error: "Invalid coupon ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = couponUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid coupon update" },
        { status: 400 }
      );
    }

    const updated = await updateCoupon(numericId, {
      ...parsed.data,
      startsAt:
        parsed.data.startsAt === undefined ? undefined : parsed.data.startsAt || null,
      expiresAt:
        parsed.data.expiresAt === undefined ? undefined : parsed.data.expiresAt || null,
    });
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Coupon not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update coupon";
    const isConflict = /unique|duplicate/i.test(message);
    return NextResponse.json(
      { ok: false, error: isConflict ? "Coupon code already exists." : message },
      { status: isConflict ? 409 : 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid coupon ID" }, { status: 400 });
  }

  const deleted = await deleteCoupon(numericId);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Coupon not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
