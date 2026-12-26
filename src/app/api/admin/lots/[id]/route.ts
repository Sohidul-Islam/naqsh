import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateLotStatusSchema } from "@/lib/validators";
import { deleteLot, getLotById, updateLotStatus } from "@/services/lotService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const lotId = Number(id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid lot ID" }, { status: 400 });
  }

  const lot = await getLotById(lotId);
  if (!lot) {
    return NextResponse.json({ ok: false, error: "Lot not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: lot });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const lotId = Number(id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid lot ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = updateLotStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid status" },
        { status: 400 }
      );
    }

    const updated = await updateLotStatus(
      lotId,
      parsed.data.status,
      Number(auth.session.sub)
    );
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update lot";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const lotId = Number(id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid lot ID" }, { status: 400 });
  }

  try {
    const deleted = await deleteLot(lotId);
    if (!deleted) {
      return NextResponse.json({ ok: false, error: "Lot not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete lot";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

