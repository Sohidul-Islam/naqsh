import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { getHttpDb, schema } from "@/db";

export async function listCustomers(options: {
  search?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const db = getHttpDb();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  const whereClause = options.search?.trim()
    ? or(
        ilike(schema.customers.name, `%${options.search.trim()}%`),
        ilike(schema.customers.phone, `%${options.search.trim()}%`),
        ilike(schema.customers.email, `%${options.search.trim()}%`)
      )
    : undefined;

  const [[countRow], rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.customers)
      .where(whereClause),
    db
      .select({
        id: schema.customers.id,
        name: schema.customers.name,
        phone: schema.customers.phone,
        email: schema.customers.email,
        defaultAddress: schema.customers.defaultAddress,
        defaultArea: schema.customers.defaultArea,
        createdAt: schema.customers.createdAt,
        orderCount: sql<number>`count(${schema.orders.id})::int`,
        totalSpent: sql<number>`coalesce(sum(case when ${schema.orders.orderStatus} not in ('cancelled', 'returned') then ${schema.orders.totalAmount} else 0 end), 0)::int`,
      })
      .from(schema.customers)
      .leftJoin(schema.orders, eq(schema.customers.id, schema.orders.customerId))
      .where(whereClause)
      .groupBy(schema.customers.id)
      .orderBy(desc(schema.customers.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  const total = countRow?.count ?? 0;
  return {
    items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getCustomerDetail(id: number) {
  const db = getHttpDb();
  const [customer] = await db
    .select()
    .from(schema.customers)
    .where(eq(schema.customers.id, id))
    .limit(1);
  if (!customer) return null;

  const orders = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.customerId, id))
    .orderBy(desc(schema.orders.createdAt));

  return {
    ...customer,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    orders: orders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    })),
  };
}
