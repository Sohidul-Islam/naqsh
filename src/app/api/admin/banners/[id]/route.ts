import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { bannerSchema } from "@/lib/validators";
import { deleteBanner, updateBanner } from "@/services/bannerService";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid banner ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = bannerSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid banner update" },
        { status: 400 }
      );
    }

    const updated = await updateBanner(numericId, parsed.data);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Banner not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update banner";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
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
    return NextResponse.json({ ok: false, error: "Invalid banner ID" }, { status: 400 });
  }

  const deleted = await deleteBanner(numericId);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Banner not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
