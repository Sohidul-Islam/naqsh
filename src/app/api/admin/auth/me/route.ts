import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { passwordChangeSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, data: auth.session });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = passwordChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const db = getDb();
    const adminId = Number(auth.session.sub);
    const [admin] = await db
      .select()
      .from(schema.adminUsers)
      .where(eq(schema.adminUsers.id, adminId))
      .limit(1);

    if (!admin) {
      return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
    }

    const ok = await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { ok: false, error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await db
      .update(schema.adminUsers)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(schema.adminUsers.id, adminId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/admin/auth/me error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update password" },
      { status: 500 }
    );
  }
}
