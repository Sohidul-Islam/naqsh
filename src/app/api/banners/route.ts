import { NextRequest, NextResponse } from "next/server";
import type { BannerPlacement } from "@/db/schema";
import { listBanners } from "@/services/bannerService";

export async function GET(request: NextRequest) {
  try {
    const placementParam = request.nextUrl.searchParams.get("placement");
    const placement: BannerPlacement | undefined =
      placementParam === "hero" || placementParam === "drop" || placementParam === "promo"
        ? placementParam
        : undefined;
    const banners = await listBanners({ activeOnly: true, placement });
    return NextResponse.json({ ok: true, data: banners });
  } catch (err) {
    console.error("GET /api/banners error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load banners" },
      { status: 500 }
    );
  }
}
