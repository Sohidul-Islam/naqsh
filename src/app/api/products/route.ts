import { NextRequest, NextResponse } from "next/server";
import { listCachedStoreProducts } from "@/services/productService";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const sortParam = sp.get("sort");
    const sort =
      sortParam === "price_asc" ||
      sortParam === "price_desc" ||
      sortParam === "featured" ||
      sortParam === "name" ||
      sortParam === "newest"
        ? sortParam
        : "featured";

    const rawMin = sp.get("minPrice");
    const rawMax = sp.get("maxPrice");
    const minPrice = rawMin && Number(rawMin) > 0 ? Number(rawMin) : undefined;
    const maxPrice = rawMax && Number(rawMax) > 0 ? Number(rawMax) : undefined;

    const data = await listCachedStoreProducts({
      search: sp.get("search") || undefined,
      categorySlug: sp.get("category") || undefined,
      minPrice,
      maxPrice,
      size: sp.get("size") || undefined,
      inStockOnly: sp.get("inStock") === "true",
      publishedOnly: true,
      featuredOnly: sp.get("featured") === "true",
      sort,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 12),
    });

    return NextResponse.json(
      { ok: true, data },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load products" },
      { status: 500 }
    );
  }
}
