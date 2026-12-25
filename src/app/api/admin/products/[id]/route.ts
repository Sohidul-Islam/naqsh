import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { productUpdateSchema } from "@/lib/validators";
import {
  deleteProduct,
  getProductById,
  updateProduct,
} from "@/services/productService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
  }

  const product = await getProductById(numericId);
  if (!product) {
    return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: product });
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
    return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = productUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid product update" },
        { status: 400 }
      );
    }

    const updated = await updateProduct(numericId, parsed.data);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update product";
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
    return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
  }

  const deleted = await deleteProduct(numericId);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
