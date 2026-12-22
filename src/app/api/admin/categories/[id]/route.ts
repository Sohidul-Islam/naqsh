import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { categorySchema } from "@/lib/validators";
import {
  deleteCategory,
  getCategoryById,
  updateCategory,
} from "@/services/categoryService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid category ID" }, { status: 400 });
  }

  const category = await getCategoryById(numericId);
  if (!category) {
    return NextResponse.json({ ok: false, error: "Category not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: category });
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
    return NextResponse.json({ ok: false, error: "Invalid category ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = categorySchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid category update" },
        { status: 400 }
      );
    }

    const updated = await updateCategory(numericId, parsed.data);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Category not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update category";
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
    return NextResponse.json({ ok: false, error: "Invalid category ID" }, { status: 400 });
  }

  const deleted = await deleteCategory(numericId);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Category not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
