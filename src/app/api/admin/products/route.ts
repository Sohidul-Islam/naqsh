import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { productSchema } from "@/lib/validators";
import { createProduct, listProducts } from "@/services/productService";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listProducts({
      search: sp.get("search") || undefined,
      categorySlug: sp.get("category") || undefined,
      publishedOnly: false,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
      sort: "newest",
    });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/products error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Invalid product data",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const created = await createProduct(parsed.data);
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create product";
    const isConflict = /unique|duplicate/i.test(message);
    return NextResponse.json(
      { ok: false, error: isConflict ? "SKU or slug already exists." : message },
      { status: isConflict ? 409 : 500 }
    );
  }
}
