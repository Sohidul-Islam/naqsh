import { NextRequest, NextResponse } from "next/server";
import type { LotStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { createLotSchema } from "@/lib/validators";
import { createLot, listLots } from "@/services/lotService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const status: LotStatus | undefined =
      statusParam === "ordered" ||
      statusParam === "received" ||
      statusParam === "cancelled"
        ? statusParam
        : undefined;

    const data = await listLots({
      search: sp.get("search") || undefined,
      status,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/lots error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load purchase lots" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createLotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid lot data" },
        { status: 400 }
      );
    }

    const created = await createLot(parsed.data, Number(auth.session.sub));
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create lot";
    const isConflict = /unique|duplicate/i.test(message);
    return NextResponse.json(
      { ok: false, error: isConflict ? "Lot code already exists." : message },
      { status: isConflict ? 409 : 400 }
    );
  }
}

