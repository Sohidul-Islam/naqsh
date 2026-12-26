import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, getHttpDb, schema } from "@/db";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";

export type InventoryStockFilter = "all" | "out_of_stock" | "low_stock" | "in_stock";

export async function listInventory(options: {
  search?: string;
  status?: InventoryStockFilter;
  size?: string;
  lowStockOnly?: boolean;
} = {}) {
  const db = getHttpDb();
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

  if (options.size?.trim()) {
    conditions.push(eq(schema.productVariants.size, options.size.trim()));
  }

  const effectiveStatus: InventoryStockFilter =
    options.status ?? (options.lowStockOnly ? "low_stock" : "all");

  if (effectiveStatus === "out_of_stock") {
    conditions.push(sql`${schema.productVariants.stockQty} <= 0`);
  } else if (effectiveStatus === "low_stock") {
    conditions.push(
      sql`${schema.productVariants.stockQty} > 0 AND ${schema.productVariants.stockQty} <= ${schema.productVariants.lowStockThreshold}`
    );
  } else if (effectiveStatus === "in_stock") {
    conditions.push(
      sql`${schema.productVariants.stockQty} > ${schema.productVariants.lowStockThreshold}`
    );
  }

  const [variants, allVariantsForSummary, logs] = await Promise.all([
    db
      .select({
        id: schema.productVariants.id,
        productId: schema.productVariants.productId,
        productName: schema.products.name,
        productSlug: schema.products.slug,
        productPublished: schema.products.isPublished,
        productPrice: schema.products.price,
        productDiscountPrice: schema.products.discountPrice,
        productCostPrice: schema.products.costPrice,
        sku: schema.productVariants.sku,
        size: schema.productVariants.size,
        color: schema.productVariants.color,
        priceOverride: schema.productVariants.priceOverride,
        costOverride: schema.productVariants.costOverride,
        stockQty: schema.productVariants.stockQty,
        lowStockThreshold: schema.productVariants.lowStockThreshold,
        isActive: schema.productVariants.isActive,
        updatedAt: schema.productVariants.updatedAt,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(
        asc(schema.productVariants.stockQty),
        asc(schema.products.name),
        asc(schema.productVariants.size)
      ),
    db
      .select({
        size: schema.productVariants.size,
        stockQty: schema.productVariants.stockQty,
        lowStockThreshold: schema.productVariants.lowStockThreshold,
        isActive: schema.productVariants.isActive,
        costOverride: schema.productVariants.costOverride,
        priceOverride: schema.productVariants.priceOverride,
        productCostPrice: schema.products.costPrice,
        productPrice: schema.products.price,
        productDiscountPrice: schema.products.discountPrice,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id)),
    db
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
      .limit(50),
  ]);

  let totalUnits = 0;
  let outOfStockCount = 0;
  let lowStockCount = 0;
  let inStockCount = 0;
  let inventoryCostValue = 0;
  let inventoryRetailValue = 0;
  const sizeSet = new Set<string>();

  for (const r of allVariantsForSummary) {
    sizeSet.add(r.size);
    const qty = Math.max(0, r.stockQty);
    const effCost = r.costOverride ?? r.productCostPrice ?? 0;
    const effPrice = r.priceOverride ?? r.productDiscountPrice ?? r.productPrice ?? 0;
    totalUnits += qty;
    inventoryCostValue += qty * effCost;
    inventoryRetailValue += qty * effPrice;
    if (r.stockQty <= 0) {
      outOfStockCount += 1;
    } else if (r.stockQty <= r.lowStockThreshold) {
      lowStockCount += 1;
    } else {
      inStockCount += 1;
    }
  }

  return {
    summary: {
      totalVariants: allVariantsForSummary.length,
      totalUnits,
      outOfStockCount,
      lowStockCount,
      inStockCount,
      inventoryCostValue,
      inventoryRetailValue,
    },
    availableSizes: Array.from(sizeSet),
    variants: variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      productName: v.productName,
      productSlug: v.productSlug,
      productPublished: v.productPublished,
      sku: v.sku,
      size: v.size,
      color: v.color,
      stockQty: v.stockQty,
      lowStockThreshold: v.lowStockThreshold,
      isActive: v.isActive,
      effectiveCost: v.costOverride ?? v.productCostPrice ?? 0,
      effectivePrice: v.priceOverride ?? v.productDiscountPrice ?? v.productPrice ?? 0,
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

export async function setInventoryExact(params: {
  variantId: number;
  quantity: number;
  reason: string;
  adminId: number;
}) {
  const db = getDb();
  if (params.quantity < 0) {
    throw new Error("Quantity cannot be negative.");
  }

  return db.transaction(async (tx) => {
    const [variant] = await tx
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.id, params.variantId))
      .limit(1);

    if (!variant) {
      throw new Error("Variant not found");
    }

    const delta = params.quantity - variant.stockQty;
    await tx
      .update(schema.productVariants)
      .set({ stockQty: params.quantity, updatedAt: new Date() })
      .where(eq(schema.productVariants.id, params.variantId));

    const [log] = await tx
      .insert(schema.inventoryLogs)
      .values({
        variantId: params.variantId,
        delta,
        previousQty: variant.stockQty,
        newQty: params.quantity,
        reason: params.reason,
        actorAdminId: params.adminId,
      })
      .returning();

    invalidateCacheTag(CACHE_TAGS.products);
    return {
      variantId: params.variantId,
      previousQty: variant.stockQty,
      newQty: params.quantity,
      delta,
      logId: log.id,
    };
  });
}

export async function toggleVariantActive(params: {
  variantId: number;
  isActive: boolean;
}) {
  const db = getDb();
  const [updated] = await db
    .update(schema.productVariants)
    .set({ isActive: params.isActive, updatedAt: new Date() })
    .where(eq(schema.productVariants.id, params.variantId))
    .returning({
      id: schema.productVariants.id,
      isActive: schema.productVariants.isActive,
    });

  if (!updated) {
    throw new Error("Variant not found");
  }
  invalidateCacheTag(CACHE_TAGS.products);
  return updated;
}
