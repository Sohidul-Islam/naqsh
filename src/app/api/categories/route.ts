import { NextResponse } from "next/server";
import { listCategories } from "@/services/categoryService";

export async function GET() {
  try {
    const categories = await listCategories({ activeOnly: true });
    return NextResponse.json({ ok: true, data: categories });
  } catch (err) {
    console.error("GET /api/categories error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load categories" },
      { status: 500 }
    );
  }
}
