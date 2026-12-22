import { desc, gte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

export async function getDashboardStats() {
  const db = getDb();
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [
    orderSummaryRows,
    productCountRows,
    categoryCountRows,
    customerCountRows,
    statusBreakdownRows,
    recentOrders,
    latestProducts,
    salesRows,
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
    },
    statusBreakdown: statusBreakdownRows,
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
