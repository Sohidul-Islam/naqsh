import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { settingsUpdateSchema } from "@/lib/validators";
import { getStoreSettings, updateStoreSettings } from "@/services/settingsService";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await getStoreSettings();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("GET /api/admin/settings error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    const current = await getStoreSettings();
    const updated = await updateStoreSettings({
      delivery: parsed.data.delivery,
      payment: parsed.data.payment,
      contact: parsed.data.contact
        ? {
            ...current.contact,
            ...parsed.data.contact,
            facebookUrl: parsed.data.contact.facebookUrl ?? current.contact.facebookUrl,
          }
        : undefined,
      campaign: parsed.data.campaign,
      announcements: parsed.data.announcements,
      orderStatusConfig: parsed.data.orderStatusConfig
        ? {
            ...current.orderStatusConfig,
            ...(parsed.data.orderStatusConfig as typeof current.orderStatusConfig),
          }
        : undefined,
    });
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update settings";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
