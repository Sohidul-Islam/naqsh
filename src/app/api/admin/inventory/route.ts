import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { inventoryActionSchema } from "@/lib/validators";
import {
  adjustInventory,
  listInventory,
  setInventoryExact,
  toggleVariantActive,
  type InventoryStockFilter,
} from "@/services/inventoryService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const status: InventoryStockFilter | undefined =
      statusParam === "out_of_stock" ||
      statusParam === "low_stock" ||
      statusParam === "in_stock" ||
      statusParam === "all"
        ? statusParam
        : undefined;

    const data = await listInventory({
      search: sp.get("search") || undefined,
      status,
      size: sp.get("size") || undefined,
      lowStockOnly: sp.get("lowStock") === "true",
    });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/inventory error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load inventory" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = inventoryActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid inventory action" },
        { status: 400 }
      );
    }

    const adminId = Number(auth.session.sub);
    const payload = parsed.data;

    if (payload.mode === "set") {
      const result = await setInventoryExact({
        variantId: payload.variantId,
        quantity: payload.quantity,
        reason: payload.reason,
        adminId,
      });
      return NextResponse.json({ ok: true, data: result });
    }

    if (payload.mode === "toggle_active") {
      const result = await toggleVariantActive({
        variantId: payload.variantId,
        isActive: payload.isActive,
      });
      return NextResponse.json({ ok: true, data: result });
    }

    const result = await adjustInventory({
      variantId: payload.variantId,
      delta: payload.delta,
      reason: payload.reason,
      adminId,
    });
    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update inventory";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
