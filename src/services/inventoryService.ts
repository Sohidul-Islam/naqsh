import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";

export async function listInventory(options: {
  search?: string;
  lowStockOnly?: boolean;
} = {}) {
  const db = getDb();
  const conditions: SQL[] = [];

  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.products.name, q),
        ilike(schema.productVariants.sku, q),
        ilike(schema.productVariants.size, q),
        ilike(schema.productVariants.color, q)
      )!
    );
  }

  if (options.lowStockOnly) {
    conditions.push(
      sql`${schema.productVariants.stockQty} <= ${schema.productVariants.lowStockThreshold}`
    );
  }

  const variants = await db
    .select({
      id: schema.productVariants.id,
      productId: schema.productVariants.productId,
      productName: schema.products.name,
      productSlug: schema.products.slug,
      sku: schema.productVariants.sku,
      size: schema.productVariants.size,
      color: schema.productVariants.color,
      stockQty: schema.productVariants.stockQty,
      lowStockThreshold: schema.productVariants.lowStockThreshold,
      isActive: schema.productVariants.isActive,
      updatedAt: schema.productVariants.updatedAt,
    })
    .from(schema.productVariants)
    .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(schema.productVariants.stockQty), asc(schema.products.name));

  const logs = await db
    .select({
      id: schema.inventoryLogs.id,
      variantId: schema.inventoryLogs.variantId,
      sku: schema.productVariants.sku,
      productName: schema.products.name,
      size: schema.productVariants.size,
      delta: schema.inventoryLogs.delta,
      previousQty: schema.inventoryLogs.previousQty,
      newQty: schema.inventoryLogs.newQty,
      reason: schema.inventoryLogs.reason,
      createdAt: schema.inventoryLogs.createdAt,
    })
    .from(schema.inventoryLogs)
    .innerJoin(
      schema.productVariants,
      eq(schema.inventoryLogs.variantId, schema.productVariants.id)
    )
    .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
    .orderBy(desc(schema.inventoryLogs.createdAt))
    .limit(30);

  return {
    variants: variants.map((v) => ({
      ...v,
      updatedAt: v.updatedAt.toISOString(),
    })),
    logs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function adjustInventory(params: {
  variantId: number;
  delta: number;
  reason: string;
  adminId: number;
}) {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [variant] = await tx
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.id, params.variantId))
      .limit(1);

    if (!variant) {
      throw new Error("Variant not found");
    }

    const newQty = variant.stockQty + params.delta;
    if (newQty < 0) {
      throw new Error(`Stock cannot go below zero (current: ${variant.stockQty}).`);
    }

    await tx
      .update(schema.productVariants)
      .set({ stockQty: newQty, updatedAt: new Date() })
      .where(eq(schema.productVariants.id, params.variantId));

    const [log] = await tx
      .insert(schema.inventoryLogs)
      .values({
        variantId: params.variantId,
        delta: params.delta,
        previousQty: variant.stockQty,
        newQty,
        reason: params.reason,
        actorAdminId: params.adminId,
      })
      .returning();

    invalidateCacheTag(CACHE_TAGS.products);
    return {
      variantId: params.variantId,
      previousQty: variant.stockQty,
      newQty,
      logId: log.id,
    };
  });
}
