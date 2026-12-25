import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { categorySchema } from "@/lib/validators";
import {
  createCategory,
  listAdminCategories,
  listCategories,
} from "@/services/categoryService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    if (sp.has("page") || sp.has("search") || sp.has("active")) {
      const activeParam = sp.get("active");
      const isActive =
        activeParam === "true" ? true : activeParam === "false" ? false : undefined;
      const data = await listAdminCategories({
        search: sp.get("search") || undefined,
        isActive,
        page: Number(sp.get("page") || 1),
        pageSize: Number(sp.get("pageSize") || 20),
      });
      return NextResponse.json({ ok: true, data });
    }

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
