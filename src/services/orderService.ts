import {
  and,
  asc,
  desc,
  eq,
  ilike,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { OrderStatus, PaymentMethod, PaymentStatus, ShippingArea } from "@/db/schema";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import {
  ALLOWED_STATUS_TRANSITIONS,
  AREA_LABELS,
  PAYMENT_METHOD_LABELS,
  formatTaka,
  generateOrderNumber,
  getEffectivePrice,
  normalizeBdPhone,
} from "@/lib/format";
import { sendOrderTelegramNotification } from "@/lib/telegram";
import type { OrderDetailDTO, PaginatedResult } from "@/lib/types";
import { getStoreSettings } from "./settingsService";

export interface CreateOrderInput {
  name: string;
  phone: string;
  email?: string;
  address: string;
  area: ShippingArea;
  note?: string;
  pay: PaymentMethod;
  sender?: string;
  trx?: string;
  items: Array<{
    productId: number;
    variantId?: number;
    size: string;
    color?: string;
    qty: number;
  }>;
}

export interface CreateOrderResult {
  order: OrderDetailDTO;
  telegramSent: boolean;
  whatsappUrl: string;
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const db = getDb();
  const settings = await getStoreSettings();
  const normalizedPhone = normalizeBdPhone(input.phone);
  const normalizedSender = input.sender ? normalizeBdPhone(input.sender) : null;
  const normalizedTrx = input.trx ? input.trx.trim().toUpperCase() : null;

  const orderId = await db.transaction(async (tx) => {
    let subtotal = 0;
    let discountTotal = 0;

    const preparedItems: Array<{
      productId: number;
      variantId: number;
      productNameSnapshot: string;
      skuSnapshot: string;
      sizeSnapshot: string;
      colorSnapshot: string;
      imageUrlSnapshot: string | null;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      previousQty: number;
      newQty: number;
    }> = [];

    for (const item of input.items) {
      const [product] = await tx
        .select()
        .from(schema.products)
        .where(
          and(
            eq(schema.products.id, item.productId),
            eq(schema.products.isPublished, true)
          )
        )
        .limit(1);

      if (!product) {
        throw new Error("One of the selected products is no longer available.");
      }

      const variantConditions = [
        eq(schema.productVariants.productId, product.id),
        eq(schema.productVariants.isActive, true),
      ];
      if (item.variantId) {
        variantConditions.push(eq(schema.productVariants.id, item.variantId));
      } else {
        variantConditions.push(eq(schema.productVariants.size, item.size));
      }

      const [variant] = await tx
        .select()
        .from(schema.productVariants)
        .where(and(...variantConditions))
        .limit(1);

      if (!variant) {
        throw new Error(`Selected size (${item.size}) is not available for ${product.name}.`);
      }

      if (variant.stockQty < item.qty) {
        throw new Error(
          variant.stockQty <= 0
            ? `${product.name} (${variant.size}) is out of stock.`
            : `Only ${variant.stockQty} left for ${product.name} (${variant.size}).`
        );
      }

      const [stdImg] = await tx
        .select({ url: schema.productImages.url })
        .from(schema.productImages)
        .where(eq(schema.productImages.productId, product.id))
        .orderBy(asc(schema.productImages.sortOrder))
        .limit(1);

      const basePrice = variant.priceOverride ?? product.price;
      const effectivePrice =
        variant.priceOverride != null
          ? variant.priceOverride
          : getEffectivePrice(product.price, product.discountPrice);

      const lineTotal = effectivePrice * item.qty;
      subtotal += lineTotal;
      if (basePrice > effectivePrice) {
        discountTotal += (basePrice - effectivePrice) * item.qty;
      }

      preparedItems.push({
        productId: product.id,
        variantId: variant.id,
        productNameSnapshot: product.name,
        skuSnapshot: variant.sku,
        sizeSnapshot: variant.size,
        colorSnapshot: variant.color,
        imageUrlSnapshot: stdImg?.url ?? null,
        unitPrice: effectivePrice,
        quantity: item.qty,
        lineTotal,
        previousQty: variant.stockQty,
        newQty: variant.stockQty - item.qty,
      });
    }

    const shippingFee =
      input.area === "dhaka" ? settings.delivery.dhaka : settings.delivery.out;
    const totalAmount = subtotal + shippingFee;

    // Upsert customer by phone
    const [existingCustomer] = await tx
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.phone, normalizedPhone))
      .limit(1);

    let customerId: number;
    if (existingCustomer) {
      customerId = existingCustomer.id;
      await tx
        .update(schema.customers)
        .set({
          name: input.name,
          email: input.email || existingCustomer.email,
          defaultAddress: input.address,
          defaultArea: input.area,
          updatedAt: new Date(),
        })
        .where(eq(schema.customers.id, existingCustomer.id));
    } else {
      const [createdCustomer] = await tx
        .insert(schema.customers)
        .values({
          name: input.name,
          phone: normalizedPhone,
          email: input.email || null,
          defaultAddress: input.address,
          defaultArea: input.area,
        })
        .returning({ id: schema.customers.id });
      customerId = createdCustomer.id;
    }

    // Generate unique order number
    let orderNumber = generateOrderNumber();
    for (let i = 0; i < 5; i++) {
      const exists = await tx
        .select({ id: schema.orders.id })
        .from(schema.orders)
        .where(eq(schema.orders.orderNumber, orderNumber))
        .limit(1);
      if (exists.length === 0) break;
      orderNumber = generateOrderNumber();
    }

    const initialPaymentStatus: PaymentStatus =
      input.pay === "cod" ? "unpaid" : "pending_verification";

    const [createdOrder] = await tx
      .insert(schema.orders)
      .values({
        orderNumber,
        customerId,
        customerName: input.name,
        customerPhone: normalizedPhone,
        customerEmail: input.email || null,
        shippingAddress: input.address,
        shippingArea: input.area,
        orderNote: input.note || null,
        subtotal,
        discountTotal,
        shippingFee,
        totalAmount,
        orderStatus: "pending",
        paymentStatus: initialPaymentStatus,
        paymentMethod: input.pay,
      })
      .returning({ id: schema.orders.id });

    // Order items + atomic stock deduction + inventory logs
    for (const item of preparedItems) {
      await tx.insert(schema.orderItems).values({
        orderId: createdOrder.id,
        productId: item.productId,
        variantId: item.variantId,
        productNameSnapshot: item.productNameSnapshot,
        skuSnapshot: item.skuSnapshot,
        sizeSnapshot: item.sizeSnapshot,
        colorSnapshot: item.colorSnapshot,
        imageUrlSnapshot: item.imageUrlSnapshot,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      });

      const updatedVariant = await tx
        .update(schema.productVariants)
        .set({
          stockQty: sql`${schema.productVariants.stockQty} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.productVariants.id, item.variantId),
            sql`${schema.productVariants.stockQty} >= ${item.quantity}`
          )
        )
        .returning({ id: schema.productVariants.id });

      if (updatedVariant.length === 0) {
        throw new Error(
          `Insufficient stock while placing order for ${item.productNameSnapshot} (${item.sizeSnapshot}).`
        );
      }

      await tx.insert(schema.inventoryLogs).values({
        variantId: item.variantId,
        delta: -item.quantity,
        previousQty: item.previousQty,
        newQty: item.newQty,
        reason: `Order ${orderNumber}`,
        referenceOrderId: createdOrder.id,
      });
    }

    // Status history
    await tx.insert(schema.orderStatusHistory).values({
      orderId: createdOrder.id,
      fromStatus: null,
      toStatus: "pending",
      note: "Order placed by customer",
    });

    // Payment record
    await tx.insert(schema.payments).values({
      orderId: createdOrder.id,
      method: input.pay,
      amount: totalAmount,
      senderPhone: normalizedSender,
      trxId: normalizedTrx,
      status: initialPaymentStatus,
    });

    return createdOrder.id;
  });

  const order = await getOrderById(orderId);
  if (!order) throw new Error("Failed to load placed order");
  invalidateCacheTag(CACHE_TAGS.products);

  // Telegram notification (non-blocking failure)
  const telegramSent = await sendOrderTelegramNotification({
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    shippingAddress: order.shippingAddress,
    shippingArea: order.shippingArea,
    orderNote: order.orderNote,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    senderPhone: order.payments[0]?.senderPhone,
    trxId: order.payments[0]?.trxId,
    lines: order.items.map((l) => ({
      name: l.productNameSnapshot,
      size: l.sizeSnapshot,
      qty: l.quantity,
      unitPrice: l.unitPrice,
    })),
  });

  const waLines = [
    `New NAQSH order ${order.orderNumber}`,
    ...order.items.map(
      (l) =>
        `- ${l.productNameSnapshot} (${l.sizeSnapshot}) x ${l.quantity}: ${formatTaka(l.lineTotal)}`
    ),
    `Subtotal: ${formatTaka(order.subtotal)}`,
    `Delivery: ${formatTaka(order.shippingFee)}`,
    `Total: ${formatTaka(order.totalAmount)}`,
    `Payment: ${PAYMENT_METHOD_LABELS[order.paymentMethod]}${
      order.paymentMethod !== "cod"
        ? ` | paid from ${order.payments[0]?.senderPhone || "-"} | TrxID ${order.payments[0]?.trxId || "-"}`
        : " (on delivery)"
    }`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Address: ${order.shippingAddress} (${AREA_LABELS[order.shippingArea]})`,
    order.orderNote ? `Note: ${order.orderNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappUrl = `https://wa.me/${settings.contact.whatsapp}?text=${encodeURIComponent(waLines)}`;

  return { order, telegramSent, whatsappUrl };
}

export async function getOrderById(id: number): Promise<OrderDetailDTO | null> {
  const db = getDb();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id))
    .limit(1);
  if (!order) return null;

  const [items, history, paymentRows] = await Promise.all([
    db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, id))
      .orderBy(asc(schema.orderItems.id)),
    db
      .select()
      .from(schema.orderStatusHistory)
      .where(eq(schema.orderStatusHistory.orderId, id))
      .orderBy(desc(schema.orderStatusHistory.createdAt), desc(schema.orderStatusHistory.id)),
    db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, id))
      .orderBy(desc(schema.payments.createdAt)),
  ]);

  return {
    ...order,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items,
    statusHistory: history.map((h) => ({
      ...h,
      createdAt: h.createdAt.toISOString(),
    })),
    payments: paymentRows.map((p) => ({
      id: p.id,
      method: p.method,
      amount: p.amount,
      senderPhone: p.senderPhone,
      trxId: p.trxId,
      status: p.status,
      verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

export async function trackOrder(
  orderNumber: string,
  phone: string
): Promise<OrderDetailDTO | null> {
  const db = getDb();
  const normalizedPhone = normalizeBdPhone(phone);
  const [order] = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.orderNumber, orderNumber.trim().toUpperCase()),
        eq(schema.orders.customerPhone, normalizedPhone)
      )
    )
    .limit(1);
  if (!order) return null;
  return getOrderById(order.id);
}

export async function listOrders(options: {
  search?: string;
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
  page?: number;
  pageSize?: number;
} = {}): Promise<PaginatedResult<typeof schema.orders.$inferSelect>> {
  const db = getDb();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  const conditions: SQL[] = [];

  if (options.orderStatus) {
    conditions.push(eq(schema.orders.orderStatus, options.orderStatus));
  }
  if (options.paymentStatus) {
    conditions.push(eq(schema.orders.paymentStatus, options.paymentStatus));
  }
  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.orders.orderNumber, q),
        ilike(schema.orders.customerName, q),
        ilike(schema.orders.customerPhone, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.orders)
    .where(whereClause);

  const total = countRow?.count ?? 0;
  const items = await db
    .select()
    .from(schema.orders)
    .where(whereClause)
    .orderBy(desc(schema.orders.createdAt), desc(schema.orders.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function updateOrderStatus(params: {
  orderId: number;
  toStatus: OrderStatus;
  note?: string;
  adminId: number;
  force?: boolean;
}): Promise<OrderDetailDTO> {
  const db = getDb();

  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, params.orderId))
      .limit(1);

    if (!order) throw new Error("Order not found");
    if (order.orderStatus === params.toStatus) return;

    const allowed = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] ?? [];
    if (!params.force && !allowed.includes(params.toStatus)) {
      throw new Error(
        `Cannot transition order from "${order.orderStatus}" to "${params.toStatus}".`
      );
    }

    await tx
      .update(schema.orders)
      .set({ orderStatus: params.toStatus, updatedAt: new Date() })
      .where(eq(schema.orders.id, params.orderId));

    await tx.insert(schema.orderStatusHistory).values({
      orderId: params.orderId,
      fromStatus: order.orderStatus,
      toStatus: params.toStatus,
      note: params.note || `Updated to ${params.toStatus}`,
      changedByAdminId: params.adminId,
    });
  });

  const updated = await getOrderById(params.orderId);
  if (!updated) throw new Error("Order not found after update");
  return updated;
}

export async function updatePaymentStatus(params: {
  orderId: number;
  status: PaymentStatus;
  adminId: number;
  trxId?: string;
  senderPhone?: string;
}): Promise<OrderDetailDTO> {
  const db = getDb();

  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, params.orderId))
      .limit(1);
    if (!order) throw new Error("Order not found");

    await tx
      .update(schema.orders)
      .set({ paymentStatus: params.status, updatedAt: new Date() })
      .where(eq(schema.orders.id, params.orderId));

    const [payment] = await tx
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, params.orderId))
      .orderBy(desc(schema.payments.createdAt))
      .limit(1);

    if (payment) {
      await tx
        .update(schema.payments)
        .set({
          status: params.status,
          trxId: params.trxId !== undefined ? params.trxId : payment.trxId,
          senderPhone:
            params.senderPhone !== undefined ? params.senderPhone : payment.senderPhone,
          verifiedByAdminId: params.status === "paid" ? params.adminId : payment.verifiedByAdminId,
          verifiedAt: params.status === "paid" ? new Date() : payment.verifiedAt,
        })
        .where(eq(schema.payments.id, payment.id));
    }
  });

  const updated = await getOrderById(params.orderId);
  if (!updated) throw new Error("Order not found after payment update");
  return updated;
}
