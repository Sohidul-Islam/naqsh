import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { inventoryAdjustSchema } from "@/lib/validators";
import { adjustInventory, listInventory } from "@/services/inventoryService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listInventory({
      search: sp.get("search") || undefined,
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
    const parsed = inventoryAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid adjustment" },
        { status: 400 }
      );
    }

    const result = await adjustInventory({
      ...parsed.data,
      adminId: Number(auth.session.sub),
    });
    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to adjust stock";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
