import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb, getHttpDb, schema } from "@/db";
import type { LotStatus } from "@/db/schema";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import type { PaginatedResult, StockLotDTO, StockLotItemDTO } from "@/lib/types";

export interface CreateLotInput {
  lotCode?: string;
  title: string;
  supplierName?: string;
  purchaseDate?: string;
  shippingCost?: number;
  otherCost?: number;
  status?: "ordered" | "received";
  note?: string;
  syncProductCost?: boolean;
  items: Array<{
    variantId: number;
    quantity: number;
    unitCost: number;
  }>;
}

function generateLotCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(100 + Math.random() * 900);
  return `LOT-${y}${m}${d}-${rand}`;
}

export async function listLots(options: {
  search?: string;
  status?: LotStatus;
  page?: number;
  pageSize?: number;
} = {}): Promise<
  PaginatedResult<StockLotDTO> & {
    summary: {
      totalLots: number;
      receivedLots: number;
      totalInvested: number;
      totalUnitsPurchased: number;
      avgLandedUnitCost: number;
    };
  }
> {
  const db = getHttpDb();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  const conditions: SQL[] = [];

  if (options.status) {
    conditions.push(eq(schema.stockLots.status, options.status));
  }
  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.stockLots.lotCode, q),
        ilike(schema.stockLots.title, q),
        ilike(schema.stockLots.supplierName, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRows, summaryRows, lotRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.stockLots)
      .where(whereClause),
    db
      .select({
        totalLots: sql<number>`count(*)::int`,
        receivedLots: sql<number>`count(*) filter (where ${schema.stockLots.status} = 'received')::int`,
        totalInvested: sql<number>`coalesce(sum(case when ${schema.stockLots.status} != 'cancelled' then ${schema.stockLots.totalCost} else 0 end), 0)::int`,
        totalUnitsPurchased: sql<number>`coalesce(sum(case when ${schema.stockLots.status} = 'received' then ${schema.stockLots.totalQuantity} else 0 end), 0)::int`,
        receivedInvested: sql<number>`coalesce(sum(case when ${schema.stockLots.status} = 'received' then ${schema.stockLots.totalCost} else 0 end), 0)::int`,
      })
      .from(schema.stockLots),
    db
      .select()
      .from(schema.stockLots)
      .where(whereClause)
      .orderBy(desc(schema.stockLots.purchaseDate), desc(schema.stockLots.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  const lotIds = lotRows.map((l) => l.id);
  const itemRows =
    lotIds.length > 0
      ? await db
          .select()
          .from(schema.stockLotItems)
          .where(inArray(schema.stockLotItems.lotId, lotIds))
          .orderBy(asc(schema.stockLotItems.id))
      : [];

  const itemsByLot = new Map<number, StockLotItemDTO[]>();
  for (const row of itemRows) {
    const arr = itemsByLot.get(row.lotId) ?? [];
    arr.push(row);
    itemsByLot.set(row.lotId, arr);
  }

  const s = summaryRows[0] ?? {
    totalLots: 0,
    receivedLots: 0,
    totalInvested: 0,
    totalUnitsPurchased: 0,
    receivedInvested: 0,
  };
  const total = countRows[0]?.count ?? 0;

  return {
    summary: {
      totalLots: s.totalLots,
      receivedLots: s.receivedLots,
      totalInvested: s.totalInvested,
      totalUnitsPurchased: s.totalUnitsPurchased,
      avgLandedUnitCost:
        s.totalUnitsPurchased > 0
          ? Math.round(s.receivedInvested / s.totalUnitsPurchased)
          : 0,
    },
    items: lotRows.map((l) => ({
      ...l,
      purchaseDate: l.purchaseDate.toISOString(),
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
      items: itemsByLot.get(l.id) ?? [],
    })),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function createLot(input: CreateLotInput, adminId: number): Promise<StockLotDTO> {
  const db = getDb();
  const status = input.status ?? "received";
  const shippingCost = Math.max(0, Math.floor(input.shippingCost ?? 0));
  const otherCost = Math.max(0, Math.floor(input.otherCost ?? 0));
  const syncProductCost = input.syncProductCost !== false;

  const purchaseDate =
    input.purchaseDate && input.purchaseDate.trim()
      ? new Date(input.purchaseDate)
      : new Date();
  if (Number.isNaN(purchaseDate.getTime())) {
    throw new Error("Invalid purchase date.");
  }

  const createdId = await db.transaction(async (tx) => {
    let lotCode = input.lotCode?.trim().toUpperCase() || generateLotCode();
    if (!input.lotCode?.trim()) {
      for (let i = 0; i < 5; i++) {
        const exists = await tx
          .select({ id: schema.stockLots.id })
          .from(schema.stockLots)
          .where(eq(schema.stockLots.lotCode, lotCode))
          .limit(1);
        if (exists.length === 0) break;
        lotCode = generateLotCode();
      }
    }

    const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
    const variantRows = await tx
      .select({
        id: schema.productVariants.id,
        productId: schema.productVariants.productId,
        sku: schema.productVariants.sku,
        size: schema.productVariants.size,
        stockQty: schema.productVariants.stockQty,
        productName: schema.products.name,
        productCostPrice: schema.products.costPrice,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
      .where(inArray(schema.productVariants.id, variantIds));

    const variantMap = new Map(variantRows.map((v) => [v.id, v]));

    let totalQuantity = 0;
    let subtotalCost = 0;
    const prepared = input.items.map((item) => {
      const v = variantMap.get(item.variantId);
      if (!v) {
        throw new Error(`Variant ID ${item.variantId} was not found.`);
      }
      const qty = Math.max(1, Math.floor(item.quantity));
      const unitCost = Math.max(0, Math.floor(item.unitCost));
      const lineCost = qty * unitCost;
      totalQuantity += qty;
      subtotalCost += lineCost;
      return {
        variant: v,
        quantity: qty,
        unitCost,
        lineCost,
      };
    });

    const totalCost = subtotalCost + shippingCost + otherCost;
    const extraPerUnit =
      totalQuantity > 0 ? Math.round((shippingCost + otherCost) / totalQuantity) : 0;

    const [lot] = await tx
      .insert(schema.stockLots)
      .values({
        lotCode,
        title: input.title.trim(),
        supplierName: input.supplierName?.trim() ?? "",
        purchaseDate,
        shippingCost,
        otherCost,
        totalQuantity,
        subtotalCost,
        totalCost,
        status,
        note: input.note?.trim() ?? "",
        createdByAdminId: adminId,
      })
      .returning();

    const runningStock = new Map<number, number>();
    for (const v of variantRows) {
      runningStock.set(v.id, v.stockQty);
    }

    for (const p of prepared) {
      await tx.insert(schema.stockLotItems).values({
        lotId: lot.id,
        productId: p.variant.productId,
        variantId: p.variant.id,
        productNameSnapshot: p.variant.productName,
        skuSnapshot: p.variant.sku,
        sizeSnapshot: p.variant.size,
        quantity: p.quantity,
        unitCost: p.unitCost,
        lineCost: p.lineCost,
      });

      if (status === "received") {
        const prevQty = runningStock.get(p.variant.id) ?? p.variant.stockQty;
        const nextQty = prevQty + p.quantity;
        runningStock.set(p.variant.id, nextQty);

        await tx
          .update(schema.productVariants)
          .set({
            stockQty: nextQty,
            updatedAt: new Date(),
          })
          .where(eq(schema.productVariants.id, p.variant.id));

        const landedUnitCost = p.unitCost + extraPerUnit;
        if (syncProductCost || p.variant.productCostPrice === 0) {
          await tx
            .update(schema.products)
            .set({
              costPrice: landedUnitCost,
              updatedAt: new Date(),
            })
            .where(eq(schema.products.id, p.variant.productId));
        }

        await tx.insert(schema.inventoryLogs).values({
          variantId: p.variant.id,
          delta: p.quantity,
          previousQty: prevQty,
          newQty: nextQty,
          reason: `Lot ${lot.lotCode} received`,
          actorAdminId: adminId,
        });
      }
    }

    return lot.id;
  });

  if (status === "received") {
    invalidateCacheTag(CACHE_TAGS.products);
  }

  const created = await getLotById(createdId);
  if (!created) throw new Error("Failed to load created lot");
  return created;
}

export async function getLotById(id: number): Promise<StockLotDTO | null> {
  const db = getHttpDb();
  const [lot] = await db
    .select()
    .from(schema.stockLots)
    .where(eq(schema.stockLots.id, id))
    .limit(1);
  if (!lot) return null;

  const items = await db
    .select()
    .from(schema.stockLotItems)
    .where(eq(schema.stockLotItems.lotId, id))
    .orderBy(asc(schema.stockLotItems.id));

  return {
    ...lot,
    purchaseDate: lot.purchaseDate.toISOString(),
    createdAt: lot.createdAt.toISOString(),
    updatedAt: lot.updatedAt.toISOString(),
    items,
  };
}

export async function updateLotStatus(
  lotId: number,
  nextStatus: LotStatus,
  adminId: number
): Promise<StockLotDTO> {
  const db = getDb();
  let stockChanged = false;

  await db.transaction(async (tx) => {
    const [lot] = await tx
      .select()
      .from(schema.stockLots)
      .where(eq(schema.stockLots.id, lotId))
      .limit(1);
    if (!lot) throw new Error("Lot not found.");
    if (lot.status === nextStatus) return;

    const items = await tx
      .select()
      .from(schema.stockLotItems)
      .where(eq(schema.stockLotItems.lotId, lotId));

    const extraPerUnit =
      lot.totalQuantity > 0
        ? Math.round((lot.shippingCost + lot.otherCost) / lot.totalQuantity)
        : 0;

    if (lot.status !== "received" && nextStatus === "received") {
      for (const item of items) {
        if (!item.variantId) continue;
        const [variant] = await tx
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.id, item.variantId))
          .limit(1);
        if (!variant) continue;

        const nextQty = variant.stockQty + item.quantity;
        await tx
          .update(schema.productVariants)
          .set({ stockQty: nextQty, updatedAt: new Date() })
          .where(eq(schema.productVariants.id, variant.id));

        if (item.productId) {
          await tx
            .update(schema.products)
            .set({ costPrice: item.unitCost + extraPerUnit, updatedAt: new Date() })
            .where(eq(schema.products.id, item.productId));
        }

        await tx.insert(schema.inventoryLogs).values({
          variantId: variant.id,
          delta: item.quantity,
          previousQty: variant.stockQty,
          newQty: nextQty,
          reason: `Lot ${lot.lotCode} received`,
          actorAdminId: adminId,
        });
        stockChanged = true;
      }
    } else if (lot.status === "received" && nextStatus !== "received") {
      for (const item of items) {
        if (!item.variantId) continue;
        const [variant] = await tx
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.id, item.variantId))
          .limit(1);
        if (!variant) continue;

        const nextQty = Math.max(0, variant.stockQty - item.quantity);
        const appliedDelta = nextQty - variant.stockQty;
        await tx
          .update(schema.productVariants)
          .set({ stockQty: nextQty, updatedAt: new Date() })
          .where(eq(schema.productVariants.id, variant.id));

        await tx.insert(schema.inventoryLogs).values({
          variantId: variant.id,
          delta: appliedDelta,
          previousQty: variant.stockQty,
          newQty: nextQty,
          reason: `Lot ${lot.lotCode} ${nextStatus}`,
          actorAdminId: adminId,
        });
        stockChanged = true;
      }
    }

    await tx
      .update(schema.stockLots)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(schema.stockLots.id, lotId));
  });

  if (stockChanged) {
    invalidateCacheTag(CACHE_TAGS.products);
  }

  const updated = await getLotById(lotId);
  if (!updated) throw new Error("Lot not found after update.");
  return updated;
}

export async function deleteLot(lotId: number): Promise<boolean> {
  const db = getDb();
  const [lot] = await db
    .select({ id: schema.stockLots.id, status: schema.stockLots.status })
    .from(schema.stockLots)
    .where(eq(schema.stockLots.id, lotId))
    .limit(1);

  if (!lot) return false;
  if (lot.status === "received") {
    throw new Error("Cancel a received lot before deleting it so stock is reversed safely.");
  }

  const deleted = await db
    .delete(schema.stockLots)
    .where(eq(schema.stockLots.id, lotId))
    .returning({ id: schema.stockLots.id });
  return deleted.length > 0;
}

