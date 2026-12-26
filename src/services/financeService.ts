import { and, desc, eq, gte, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, getHttpDb, schema } from "@/db";
import type { ExpenseCategory } from "@/db/schema";
import type {
  BusinessExpenseDTO,
  FinanceSummaryDTO,
  PaginatedResult,
} from "@/lib/types";

export type FinanceRange = "7d" | "30d" | "90d" | "all";

function getRangeStart(range: FinanceRange): Date | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  start.setHours(0, 0, 0, 0);
  return start;
}

export async function getFinanceSummary(
  range: FinanceRange = "all"
): Promise<FinanceSummaryDTO> {
  const db = getHttpDb();
  const fromDate = getRangeStart(range);

  const orderCond = fromDate ? gte(schema.orders.createdAt, fromDate) : undefined;
  const expenseCond = fromDate ? gte(schema.businessExpenses.expenseDate, fromDate) : undefined;
  const lotCond = fromDate ? gte(schema.stockLots.purchaseDate, fromDate) : undefined;

  const [orderRows, cogsRows, expenseRows, lotRows, invRows] = await Promise.all([
    db
      .select({
        orderCount: sql<number>`count(*) filter (where ${schema.orders.orderStatus} not in ('cancelled', 'returned'))::int`,
        grossSales: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.subtotal} else 0 end), 0)::int`,
        promoDiscounts: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.couponDiscount} else 0 end), 0)::int`,
        shippingCollected: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.shippingFee} else 0 end), 0)::int`,
        netProductRevenue: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then greatest(0, ${schema.orders.subtotal} - ${schema.orders.couponDiscount}) else 0 end), 0)::int`,
        totalBilled: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
        paidRevenue: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') and ${schema.orders.paymentStatus} = 'paid' then ${schema.orders.totalAmount} else 0 end), 0)::int`,
        unpaidReceivable: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') and ${schema.orders.paymentStatus} in ('unpaid', 'pending_verification') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
        returnedCount: sql<number>`count(*) filter (where ${schema.orders.orderStatus} = 'returned')::int`,
        cancelledCount: sql<number>`count(*) filter (where ${schema.orders.orderStatus} = 'cancelled')::int`,
        lostRevenue: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} in ('cancelled', 'returned') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
      })
      .from(schema.orders)
      .where(orderCond),
    db
      .select({
        totalCogs: sql<number>`coalesce(sum(${schema.orderItems.quantity} * coalesce(nullif(${schema.orderItems.unitCost}, 0), ${schema.products.costPrice}, 0)), 0)::int`,
      })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
      .leftJoin(schema.products, eq(schema.orderItems.productId, schema.products.id))
      .where(
        and(
          sql`${schema.orders.orderStatus} not in ('cancelled', 'returned')`,
          orderCond
        )
      ),
    db
      .select({
        category: schema.businessExpenses.category,
        total: sql<number>`coalesce(sum(${schema.businessExpenses.amount}), 0)::int`,
      })
      .from(schema.businessExpenses)
      .where(expenseCond)
      .groupBy(schema.businessExpenses.category),
    db
      .select({
        lotInvestment: sql<number>`coalesce(sum(case when ${schema.stockLots.status} != 'cancelled' then ${schema.stockLots.totalCost} else 0 end), 0)::int`,
        lotUnits: sql<number>`coalesce(sum(case when ${schema.stockLots.status} = 'received' then ${schema.stockLots.totalQuantity} else 0 end), 0)::int`,
      })
      .from(schema.stockLots)
      .where(lotCond),
    db
      .select({
        inventoryCostValue: sql<number>`coalesce(sum(greatest(${schema.productVariants.stockQty}, 0) * coalesce(${schema.productVariants.costOverride}, ${schema.products.costPrice}, 0)), 0)::int`,
        inventoryRetailValue: sql<number>`coalesce(sum(greatest(${schema.productVariants.stockQty}, 0) * coalesce(${schema.productVariants.priceOverride}, ${schema.products.discountPrice}, ${schema.products.price})), 0)::int`,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
      .where(eq(schema.productVariants.isActive, true)),
  ]);

  const o = orderRows[0] ?? {
    orderCount: 0,
    grossSales: 0,
    promoDiscounts: 0,
    shippingCollected: 0,
    netProductRevenue: 0,
    totalBilled: 0,
    paidRevenue: 0,
    unpaidReceivable: 0,
    returnedCount: 0,
    cancelledCount: 0,
    lostRevenue: 0,
  };
  const totalCogs = cogsRows[0]?.totalCogs ?? 0;

  const expensesByCategory: Record<ExpenseCategory, number> = {
    marketing: 0,
    packaging: 0,
    delivery: 0,
    operations: 0,
    investment: 0,
    other: 0,
  };
  for (const row of expenseRows) {
    expensesByCategory[row.category] = row.total;
  }

  const capitalExpenses = expensesByCategory.investment;
  const operatingExpenses =
    expensesByCategory.marketing +
    expensesByCategory.packaging +
    expensesByCategory.delivery +
    expensesByCategory.operations +
    expensesByCategory.other;

  const grossProfit = o.netProductRevenue - totalCogs;
  const grossMarginPct =
    o.netProductRevenue > 0
      ? Math.round((grossProfit / o.netProductRevenue) * 1000) / 10
      : 0;
  const netProfit = grossProfit - operatingExpenses;
  const netMarginPct =
    o.netProductRevenue > 0
      ? Math.round((netProfit / o.netProductRevenue) * 1000) / 10
      : 0;

  const lotInvestment = lotRows[0]?.lotInvestment ?? 0;
  const lotUnits = lotRows[0]?.lotUnits ?? 0;

  return {
    range,
    orderCount: o.orderCount,
    grossSales: o.grossSales,
    promoDiscounts: o.promoDiscounts,
    shippingCollected: o.shippingCollected,
    netProductRevenue: o.netProductRevenue,
    totalBilled: o.totalBilled,
    paidRevenue: o.paidRevenue,
    unpaidReceivable: o.unpaidReceivable,
    returnedCount: o.returnedCount,
    cancelledCount: o.cancelledCount,
    lostRevenue: o.lostRevenue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    operatingExpenses,
    capitalExpenses,
    netProfit,
    netMarginPct,
    lotInvestment,
    lotUnits,
    totalInvestment: lotInvestment + capitalExpenses,
    inventoryCostValue: invRows[0]?.inventoryCostValue ?? 0,
    inventoryRetailValue: invRows[0]?.inventoryRetailValue ?? 0,
    expensesByCategory,
  };
}

export async function listExpenses(options: {
  search?: string;
  category?: ExpenseCategory;
  page?: number;
  pageSize?: number;
} = {}): Promise<PaginatedResult<BusinessExpenseDTO>> {
  const db = getHttpDb();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  const conditions: SQL[] = [];

  if (options.category) {
    conditions.push(eq(schema.businessExpenses.category, options.category));
  }
  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.businessExpenses.title, q),
        ilike(schema.businessExpenses.note, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRows, rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.businessExpenses)
      .where(whereClause),
    db
      .select()
      .from(schema.businessExpenses)
      .where(whereClause)
      .orderBy(desc(schema.businessExpenses.expenseDate), desc(schema.businessExpenses.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  const total = countRows[0]?.count ?? 0;
  return {
    items: rows.map((r) => ({
      ...r,
      expenseDate: r.expenseDate.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function createExpense(
  input: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    expenseDate?: string;
    note?: string;
  },
  adminId: number
): Promise<BusinessExpenseDTO> {
  const db = getDb();
  const expenseDate =
    input.expenseDate && input.expenseDate.trim()
      ? new Date(input.expenseDate)
      : new Date();
  if (Number.isNaN(expenseDate.getTime())) {
    throw new Error("Invalid expense date.");
  }

  const [created] = await db
    .insert(schema.businessExpenses)
    .values({
      title: input.title.trim(),
      category: input.category,
      amount: Math.max(1, Math.floor(input.amount)),
      expenseDate,
      note: input.note?.trim() ?? "",
      createdByAdminId: adminId,
    })
    .returning();

  return {
    ...created,
    expenseDate: created.expenseDate.toISOString(),
    createdAt: created.createdAt.toISOString(),
  };
}

export async function deleteExpense(id: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(schema.businessExpenses)
    .where(eq(schema.businessExpenses.id, id))
    .returning({ id: schema.businessExpenses.id });
  return deleted.length > 0;
}

