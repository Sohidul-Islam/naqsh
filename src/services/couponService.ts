import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, getHttpDb, isDatabaseConfigured, schema, type DbTransaction } from "@/db";
import type { CouponType } from "@/db/schema";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import { formatTaka } from "@/lib/format";
import type { CouponDTO, CouponValidationResult, PaginatedResult } from "@/lib/types";

export interface CouponInput {
  code: string;
  description: string;
  discountType: CouponType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
}

function serializeCoupon(row: typeof schema.coupons.$inferSelect): CouponDTO {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    discountType: row.discountType,
    discountValue: row.discountValue,
    minOrderAmount: row.minOrderAmount,
    maxDiscountAmount: row.maxDiscountAmount,
    usageLimit: row.usageLimit,
    usedCount: row.usedCount,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export async function listCoupons(options: {
  search?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
} = {}): Promise<PaginatedResult<CouponDTO>> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  if (!isDatabaseConfigured()) {
    return { items: [], total: 0, page, pageSize, totalPages: 0 };
  }

  const db = getHttpDb();
  const conditions: SQL[] = [];
  if (options.isActive !== undefined) {
    conditions.push(eq(schema.coupons.isActive, options.isActive));
  }
  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.coupons.code, q),
        ilike(schema.coupons.description, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [[countRow], rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.coupons)
      .where(whereClause),
    db
      .select()
      .from(schema.coupons)
      .where(whereClause)
      .orderBy(desc(schema.coupons.createdAt), desc(schema.coupons.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  const total = countRow?.count ?? 0;
  return {
    items: rows.map(serializeCoupon),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getCouponById(id: number): Promise<CouponDTO | null> {
  const db = getHttpDb();
  const [row] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.id, id))
    .limit(1);
  return row ? serializeCoupon(row) : null;
}

export async function createCoupon(input: CouponInput): Promise<CouponDTO> {
  const db = getDb();
  const normalizedCode = input.code.trim().toUpperCase();

  const [created] = await db
    .insert(schema.coupons)
    .values({
      code: normalizedCode,
      description: input.description,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minOrderAmount: input.minOrderAmount,
      maxDiscountAmount:
        input.discountType === "percent" ? (input.maxDiscountAmount ?? null) : null,
      usageLimit: input.usageLimit ?? null,
      startsAt: parseOptionalDate(input.startsAt),
      expiresAt: parseOptionalDate(input.expiresAt),
      isActive: input.isActive,
    })
    .returning();

  invalidateCacheTag(CACHE_TAGS.coupons);
  return serializeCoupon(created);
}

export async function updateCoupon(
  id: number,
  input: Partial<CouponInput>
): Promise<CouponDTO | null> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.id, id))
    .limit(1);
  if (!existing) return null;

  const nextType = input.discountType ?? existing.discountType;
  const nextValue = input.discountValue ?? existing.discountValue;
  if (nextType === "percent" && nextValue > 100) {
    throw new Error("Percentage discount cannot exceed 100%");
  }

  const updates: Partial<typeof schema.coupons.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (input.code !== undefined) updates.code = input.code.trim().toUpperCase();
  if (input.description !== undefined) updates.description = input.description;
  if (input.discountType !== undefined) updates.discountType = input.discountType;
  if (input.discountValue !== undefined) updates.discountValue = input.discountValue;
  if (input.minOrderAmount !== undefined) updates.minOrderAmount = input.minOrderAmount;
  if (input.maxDiscountAmount !== undefined) {
    updates.maxDiscountAmount = nextType === "percent" ? (input.maxDiscountAmount ?? null) : null;
  } else if (nextType === "fixed") {
    updates.maxDiscountAmount = null;
  }
  if (input.usageLimit !== undefined) updates.usageLimit = input.usageLimit ?? null;
  if (input.startsAt !== undefined) updates.startsAt = parseOptionalDate(input.startsAt);
  if (input.expiresAt !== undefined) updates.expiresAt = parseOptionalDate(input.expiresAt);
  if (input.isActive !== undefined) updates.isActive = input.isActive;

  const [updated] = await db
    .update(schema.coupons)
    .set(updates)
    .where(eq(schema.coupons.id, id))
    .returning();

  invalidateCacheTag(CACHE_TAGS.coupons);
  return updated ? serializeCoupon(updated) : null;
}

export async function deleteCoupon(id: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(schema.coupons)
    .where(eq(schema.coupons.id, id))
    .returning({ id: schema.coupons.id });
  invalidateCacheTag(CACHE_TAGS.coupons);
  return deleted.length > 0;
}

export async function validateCouponForSubtotal(
  rawCode: string,
  subtotal: number,
  tx?: DbTransaction
): Promise<CouponValidationResult> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discountAmount: 0, message: "Enter a coupon code." };
  }

  const client = tx ?? getHttpDb();
  const [row] = await client
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.code, code))
    .limit(1);

  if (!row) {
    return { valid: false, discountAmount: 0, message: "Invalid coupon code." };
  }
  if (!row.isActive) {
    return { valid: false, discountAmount: 0, message: "This coupon is currently inactive." };
  }

  const now = new Date();
  if (row.startsAt && now < row.startsAt) {
    return { valid: false, discountAmount: 0, message: "This coupon is not active yet." };
  }
  if (row.expiresAt && now > row.expiresAt) {
    return { valid: false, discountAmount: 0, message: "This coupon has expired." };
  }
  if (row.usageLimit != null && row.usedCount >= row.usageLimit) {
    return { valid: false, discountAmount: 0, message: "This coupon has reached its usage limit." };
  }
  if (subtotal < row.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Minimum order of ${formatTaka(row.minOrderAmount)} required for this coupon.`,
    };
  }

  let discountAmount = 0;
  if (row.discountType === "percent") {
    discountAmount = Math.round((subtotal * row.discountValue) / 100);
    if (row.maxDiscountAmount != null && row.maxDiscountAmount > 0) {
      discountAmount = Math.min(discountAmount, row.maxDiscountAmount);
    }
  } else {
    discountAmount = row.discountValue;
  }

  discountAmount = Math.max(0, Math.min(discountAmount, subtotal));

  return {
    valid: true,
    coupon: serializeCoupon(row),
    discountAmount,
    message: `Coupon ${row.code} applied (-${formatTaka(discountAmount)}).`,
  };
}
