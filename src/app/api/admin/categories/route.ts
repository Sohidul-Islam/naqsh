import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { categorySchema } from "@/lib/validators";
import { createCategory, listCategories } from "@/services/categoryService";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await listCategories({ activeOnly: false });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/categories error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load categories" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid category data" },
        { status: 400 }
      );
    }

    const created = await createCategory(parsed.data);
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create category";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
