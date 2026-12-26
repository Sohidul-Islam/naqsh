import { asc, desc, eq, gte, sql } from "drizzle-orm";
import { getHttpDb, schema } from "@/db";
import { getFinanceSummary } from "./financeService";

export async function getDashboardStats() {
  const db = getHttpDb();
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [
    orderSummaryRows,
    productCountRows,
    categoryCountRows,
    customerCountRows,
    statusBreakdownRows,
    paymentBreakdownRows,
    recentOrders,
    latestProducts,
    salesRows,
    finance,
    bestSellerRows,
    outOfStockCountRows,
    lowStockCountRows,
    outOfStockVariants,
    lowStockVariants,
    mostReturnedRows,
    slowMovingRows,
  ] = await Promise.all([
    db
      .select({
        totalOrders: sql<number>`count(*)::int`,
        pendingOrders: sql<number>`count(*) filter (where ${schema.orders.orderStatus} = 'pending')::int`,
        totalRevenue: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
      })
      .from(schema.orders),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.products),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.categories),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.customers),
    db
      .select({
        status: schema.orders.orderStatus,
        count: sql<number>`count(*)::int`,
      })
      .from(schema.orders)
      .groupBy(schema.orders.orderStatus),
    db
      .select({
        status: schema.orders.paymentStatus,
        count: sql<number>`count(*)::int`,
        total: sql<number>`coalesce(sum(${schema.orders.totalAmount}), 0)::int`,
      })
      .from(schema.orders)
      .groupBy(schema.orders.paymentStatus),
    db
      .select()
      .from(schema.orders)
      .orderBy(desc(schema.orders.createdAt))
      .limit(8),
    db
      .select({
        id: schema.products.id,
        name: schema.products.name,
        slug: schema.products.slug,
        price: schema.products.price,
        discountPrice: schema.products.discountPrice,
        isPublished: schema.products.isPublished,
        createdAt: schema.products.createdAt,
      })
      .from(schema.products)
      .orderBy(desc(schema.products.createdAt))
      .limit(6),
    db
      .select({
        day: sql<string>`to_char(${schema.orders.createdAt}, 'YYYY-MM-DD')`,
        orders: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
      })
      .from(schema.orders)
      .where(gte(schema.orders.createdAt, fourteenDaysAgo))
      .groupBy(sql`to_char(${schema.orders.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${schema.orders.createdAt}, 'YYYY-MM-DD')`),
    getFinanceSummary("all"),
    db
      .select({
        productId: schema.orderItems.productId,
        name: sql<string>`max(${schema.orderItems.productNameSnapshot})`,
        unitsSold: sql<number>`coalesce(sum(${schema.orderItems.quantity}), 0)::int`,
        revenue: sql<number>`coalesce(sum(${schema.orderItems.lineTotal}), 0)::int`,
        cogs: sql<number>`coalesce(sum(${schema.orderItems.quantity} * coalesce(nullif(${schema.orderItems.unitCost}, 0), ${schema.products.costPrice}, 0)), 0)::int`,
      })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
      .leftJoin(schema.products, eq(schema.orderItems.productId, schema.products.id))
      .where(sql`${schema.orders.orderStatus} not in ('cancelled', 'returned')`)
      .groupBy(schema.orderItems.productId)
      .orderBy(desc(sql`sum(${schema.orderItems.quantity})`))
      .limit(6),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.productVariants)
      .where(
        sql`${schema.productVariants.isActive} = true AND ${schema.productVariants.stockQty} <= 0`
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.productVariants)
      .where(
        sql`${schema.productVariants.isActive} = true AND ${schema.productVariants.stockQty} > 0 AND ${schema.productVariants.stockQty} <= ${schema.productVariants.lowStockThreshold}`
      ),
    db
      .select({
        id: schema.productVariants.id,
        productId: schema.productVariants.productId,
        productName: schema.products.name,
        size: schema.productVariants.size,
        sku: schema.productVariants.sku,
        stockQty: schema.productVariants.stockQty,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
      .where(
        sql`${schema.productVariants.isActive} = true AND ${schema.productVariants.stockQty} <= 0`
      )
      .orderBy(asc(schema.products.name), asc(schema.productVariants.size))
      .limit(10),
    db
      .select({
        id: schema.productVariants.id,
        productId: schema.productVariants.productId,
        productName: schema.products.name,
        size: schema.productVariants.size,
        sku: schema.productVariants.sku,
        stockQty: schema.productVariants.stockQty,
        lowStockThreshold: schema.productVariants.lowStockThreshold,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
      .where(
        sql`${schema.productVariants.isActive} = true AND ${schema.productVariants.stockQty} > 0 AND ${schema.productVariants.stockQty} <= ${schema.productVariants.lowStockThreshold}`
      )
      .orderBy(asc(schema.productVariants.stockQty), asc(schema.products.name))
      .limit(8),
    db
      .select({
        productId: schema.orderItems.productId,
        name: sql<string>`max(${schema.orderItems.productNameSnapshot})`,
        returnedQty: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} in ('cancelled', 'returned') then ${schema.orderItems.quantity} else 0 end), 0)::int`,
        totalOrderedQty: sql<number>`coalesce(sum(${schema.orderItems.quantity}), 0)::int`,
      })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
      .groupBy(schema.orderItems.productId)
      .having(
        sql`coalesce(sum(case when ${schema.orders.orderStatus} in ('cancelled', 'returned') then ${schema.orderItems.quantity} else 0 end), 0) > 0`
      )
      .orderBy(
        desc(
          sql`coalesce(sum(case when ${schema.orders.orderStatus} in ('cancelled', 'returned') then ${schema.orderItems.quantity} else 0 end), 0)`
        )
      )
      .limit(6),
    db
      .select({
        productId: schema.products.id,
        name: schema.products.name,
        price: sql<number>`coalesce(${schema.products.discountPrice}, ${schema.products.price})::int`,
        unitsSold: sql<number>`coalesce((
          select sum(oi.quantity)::int
          from order_items oi
          inner join orders o on o.id = oi.order_id
          where oi.product_id = "products"."id"
            and o.order_status not in ('cancelled', 'returned')
        ), 0)::int`,
        totalStock: sql<number>`coalesce((
          select sum(pv.stock_qty)::int
          from product_variants pv
          where pv.product_id = "products"."id"
            and pv.is_active = true
        ), 0)::int`,
      })
      .from(schema.products)
      .where(eq(schema.products.isPublished, true))
      .orderBy(
        asc(
          sql`coalesce((
            select sum(oi.quantity)::int
            from order_items oi
            inner join orders o on o.id = oi.order_id
            where oi.product_id = "products"."id"
              and o.order_status not in ('cancelled', 'returned')
          ), 0)`
        ),
        asc(schema.products.name)
      )
      .limit(6),
  ]);

  const summary = orderSummaryRows[0] ?? {
    totalOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  };

  return {
    kpis: {
      totalOrders: summary.totalOrders,
      pendingOrders: summary.pendingOrders,
      totalRevenue: summary.totalRevenue,
      totalProducts: productCountRows[0]?.count ?? 0,
      totalCategories: categoryCountRows[0]?.count ?? 0,
      totalCustomers: customerCountRows[0]?.count ?? 0,
      outOfStockCount: outOfStockCountRows[0]?.count ?? 0,
      lowStockCount: lowStockCountRows[0]?.count ?? 0,
    },
    finance: {
      netRevenue: finance.netProductRevenue,
      totalCogs: finance.totalCogs,
      grossProfit: finance.grossProfit,
      operatingExpenses: finance.operatingExpenses,
      netProfit: finance.netProfit,
      totalLotInvestment: finance.lotInvestment,
      totalInvestment: finance.totalInvestment,
      promoDiscounts: finance.promoDiscounts,
      paidRevenue: finance.paidRevenue,
      unpaidReceivable: finance.unpaidReceivable,
      inventoryCostValue: finance.inventoryCostValue,
    },
    statusBreakdown: statusBreakdownRows,
    paymentBreakdown: paymentBreakdownRows,
    bestSellers: bestSellerRows.map((r) => ({
      productId: r.productId,
      name: r.name,
      unitsSold: r.unitsSold,
      revenue: r.revenue,
      estimatedProfit: r.revenue - r.cogs,
    })),
    outOfStockVariants,
    lowStockVariants,
    mostReturnedProducts: mostReturnedRows.map((r) => ({
      productId: r.productId,
      name: r.name,
      returnedQty: r.returnedQty,
      totalOrderedQty: r.totalOrderedQty,
      returnRatePct:
        r.totalOrderedQty > 0
          ? Math.round((r.returnedQty / r.totalOrderedQty) * 1000) / 10
          : 0,
    })),
    slowMovingProducts: slowMovingRows,
    recentOrders: recentOrders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    })),
    latestProducts: latestProducts.map((p) => ({
      ...p,
      createdAt: p.createdAt.toISOString(),
    })),
    salesOverview: salesRows,
  };
}
