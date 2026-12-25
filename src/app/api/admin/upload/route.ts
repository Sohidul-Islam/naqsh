import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getUploadMode,
  isUploadConfigured,
  uploadImageToExternalServer,
} from "@/lib/upload";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    data: { configured: isUploadConfigured(), mode: getUploadMode() },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file") ?? formData.get("image");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Please attach an image file." },
        { status: 400 }
      );
    }

    const result = await uploadImageToExternalServer(file);
    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
