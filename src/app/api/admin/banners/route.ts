import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { bannerSchema } from "@/lib/validators";
import { createBanner, listBanners } from "@/services/bannerService";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await listBanners({ activeOnly: false });
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/banners error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load banners" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = bannerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid banner data" },
        { status: 400 }
      );
    }

    const created = await createBanner({
      ...parsed.data,
      imageUrl: parsed.data.imageUrl || null,
    });
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create banner";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
