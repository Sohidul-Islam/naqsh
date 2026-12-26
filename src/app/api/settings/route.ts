import { NextResponse } from "next/server";
import { getStoreSettings } from "@/services/settingsService";

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json(
      {
        ok: true,
        data: {
          delivery: settings.delivery,
          payment: settings.payment,
          contact: settings.contact,
          campaign: settings.campaign,
          announcements: settings.announcements,
          orderStatusConfig: settings.orderStatusConfig,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load settings" },
      { status: 500 }
    );
  }
}
