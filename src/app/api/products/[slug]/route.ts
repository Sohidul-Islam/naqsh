import { NextRequest, NextResponse } from "next/server";
import { getProductBySlug } from "@/services/productService";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug, { publishedOnly: true });
    if (!product) {
      return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: product });
  } catch (err) {
    console.error("GET /api/products/[slug] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load product" },
      { status: 500 }
    );
  }
}
