import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { couponSchema } from "@/lib/validators";
import { createCoupon, listCoupons } from "@/services/couponService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const activeParam = sp.get("active");
    const isActive =
      activeParam === "true" ? true : activeParam === "false" ? false : undefined;

    const data = await listCoupons({
      search: sp.get("search") || undefined,
      isActive,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    });

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/coupons error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load coupons" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Invalid coupon data",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const created = await createCoupon({
      ...parsed.data,
      startsAt: parsed.data.startsAt || null,
      expiresAt: parsed.data.expiresAt || null,
    });
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create coupon";
    const isConflict = /unique|duplicate/i.test(message);
    return NextResponse.json(
      { ok: false, error: isConflict ? "Coupon code already exists." : message },
      { status: isConflict ? 409 : 500 }
    );
  }
}
