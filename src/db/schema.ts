import {
  pgTable,
  pgEnum,
  serial,
  text,
  integer,
  boolean,
  real,
  timestamp,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "pending_verification",
  "paid",
  "failed",
  "refunded",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "bkash",
  "nagad",
  "rocket",
  "upay",
]);

export const shippingAreaEnum = pgEnum("shipping_area", ["dhaka", "out"]);

export const productImageKindEnum = pgEnum("product_image_kind", [
  "standard",
  "cutout",
  "hd",
  "gallery",
]);

export const bannerPlacementEnum = pgEnum("banner_placement", [
  "hero",
  "drop",
  "promo",
]);

export const couponTypeEnum = pgEnum("coupon_type", ["percent", "fixed"]);

export const lotStatusEnum = pgEnum("lot_status", [
  "ordered",
  "received",
  "cancelled",
]);

export const expenseCategoryEnum = pgEnum("expense_category", [
  "marketing",
  "packaging",
  "delivery",
  "operations",
  "investment",
  "other",
]);

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    description: text("description").notNull().default(""),
    discountType: couponTypeEnum("discount_type").notNull().default("percent"),
    discountValue: integer("discount_value").notNull(),
    minOrderAmount: integer("min_order_amount").notNull().default(0),
    maxDiscountAmount: integer("max_discount_amount"),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("coupons_active_code_idx").on(table.isActive, table.code)]
);

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("categories_active_sort_idx").on(table.isActive, table.sortOrder)]
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").notNull().unique(),
    type: text("type").notNull().default("Panjabi"),
    description: text("description").notNull().default(""),
    price: integer("price").notNull(),
    costPrice: integer("cost_price").notNull().default(0),
    discountPrice: integer("discount_price"),
    isPublished: boolean("is_published").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    heroOrder: integer("hero_order"),
    specs: jsonb("specs").$type<[string, string][]>().notNull().default([]),
    headOffset: real("head_offset").notNull().default(0.03),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("products_published_featured_idx").on(table.isPublished, table.isFeatured),
    index("products_hero_order_idx").on(table.heroOrder),
  ]
);

export const productCategories = pgTable(
  "product_categories",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.categoryId] }),
    index("product_categories_category_idx").on(table.categoryId),
  ]
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    kind: productImageKindEnum("kind").notNull().default("gallery"),
    altText: text("alt_text").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("product_images_product_sort_idx").on(table.productId, table.sortOrder)]
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    size: text("size").notNull(),
    color: text("color").notNull().default("Default"),
    priceOverride: integer("price_override"),
    costOverride: integer("cost_override"),
    stockQty: integer("stock_qty").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("product_variants_product_idx").on(table.productId),
    uniqueIndex("product_variants_unique_combo_idx").on(
      table.productId,
      table.size,
      table.color
    ),
  ]
);

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull().unique(),
    email: text("email"),
    defaultAddress: text("default_address"),
    defaultArea: shippingAreaEnum("default_area").default("dhaka"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("customers_name_idx").on(table.name)]
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull().unique(),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerEmail: text("customer_email"),
    shippingAddress: text("shipping_address").notNull(),
    shippingArea: shippingAreaEnum("shipping_area").notNull(),
    billingName: text("billing_name"),
    billingPhone: text("billing_phone"),
    billingEmail: text("billing_email"),
    billingAddress: text("billing_address"),
    couponId: integer("coupon_id").references(() => coupons.id, {
      onDelete: "set null",
    }),
    couponCode: text("coupon_code"),
    couponDiscount: integer("coupon_discount").notNull().default(0),
    orderNote: text("order_note"),
    subtotal: integer("subtotal").notNull(),
    discountTotal: integer("discount_total").notNull().default(0),
    shippingFee: integer("shipping_fee").notNull(),
    totalAmount: integer("total_amount").notNull(),
    orderStatus: orderStatusEnum("order_status").notNull().default("pending"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("orders_status_created_idx").on(table.orderStatus, table.createdAt),
    index("orders_phone_idx").on(table.customerPhone),
    index("orders_customer_idx").on(table.customerId),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    skuSnapshot: text("sku_snapshot").notNull(),
    sizeSnapshot: text("size_snapshot").notNull(),
    colorSnapshot: text("color_snapshot").notNull().default("Default"),
    imageUrlSnapshot: text("image_url_snapshot"),
    unitPrice: integer("unit_price").notNull(),
    unitCost: integer("unit_cost").notNull().default(0),
    quantity: integer("quantity").notNull(),
    lineTotal: integer("line_total").notNull(),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)]
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: orderStatusEnum("from_status"),
    toStatus: orderStatusEnum("to_status").notNull(),
    note: text("note"),
    changedByAdminId: integer("changed_by_admin_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("order_status_history_order_idx").on(table.orderId)]
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    method: paymentMethodEnum("method").notNull(),
    amount: integer("amount").notNull(),
    senderPhone: text("sender_phone"),
    trxId: text("trx_id"),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    verifiedByAdminId: integer("verified_by_admin_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("payments_order_idx").on(table.orderId),
    index("payments_trx_idx").on(table.trxId),
  ]
);

export const inventoryLogs = pgTable(
  "inventory_logs",
  {
    id: serial("id").primaryKey(),
    variantId: integer("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    previousQty: integer("previous_qty").notNull(),
    newQty: integer("new_qty").notNull(),
    reason: text("reason").notNull(),
    referenceOrderId: integer("reference_order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    actorAdminId: integer("actor_admin_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("inventory_logs_variant_created_idx").on(table.variantId, table.createdAt)]
);

export const banners = pgTable(
  "banners",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    description: text("description").notNull().default(""),
    imageUrl: text("image_url"),
    ctaText: text("cta_text").notNull().default(""),
    ctaLink: text("cta_link").notNull().default("/shop"),
    placement: bannerPlacementEnum("placement").notNull().default("hero"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("banners_placement_active_sort_idx").on(table.placement, table.isActive, table.sortOrder)]
);

export const stockLots = pgTable(
  "stock_lots",
  {
    id: serial("id").primaryKey(),
    lotCode: text("lot_code").notNull().unique(),
    title: text("title").notNull(),
    supplierName: text("supplier_name").notNull().default(""),
    purchaseDate: timestamp("purchase_date", { withTimezone: true })
      .defaultNow()
      .notNull(),
    shippingCost: integer("shipping_cost").notNull().default(0),
    otherCost: integer("other_cost").notNull().default(0),
    totalQuantity: integer("total_quantity").notNull().default(0),
    subtotalCost: integer("subtotal_cost").notNull().default(0),
    totalCost: integer("total_cost").notNull().default(0),
    status: lotStatusEnum("status").notNull().default("received"),
    note: text("note").notNull().default(""),
    createdByAdminId: integer("created_by_admin_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("stock_lots_status_date_idx").on(table.status, table.purchaseDate),
  ]
);

export const stockLotItems = pgTable(
  "stock_lot_items",
  {
    id: serial("id").primaryKey(),
    lotId: integer("lot_id")
      .notNull()
      .references(() => stockLots.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    skuSnapshot: text("sku_snapshot").notNull().default(""),
    sizeSnapshot: text("size_snapshot").notNull().default(""),
    quantity: integer("quantity").notNull(),
    unitCost: integer("unit_cost").notNull().default(0),
    lineCost: integer("line_cost").notNull().default(0),
  },
  (table) => [
    index("stock_lot_items_lot_idx").on(table.lotId),
    index("stock_lot_items_variant_idx").on(table.variantId),
  ]
);

export const businessExpenses = pgTable(
  "business_expenses",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    category: expenseCategoryEnum("category").notNull().default("other"),
    amount: integer("amount").notNull(),
    expenseDate: timestamp("expense_date", { withTimezone: true })
      .defaultNow()
      .notNull(),
    note: text("note").notNull().default(""),
    createdByAdminId: integer("created_by_admin_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("business_expenses_date_idx").on(table.expenseDate),
    index("business_expenses_cat_idx").on(table.category),
  ]
);

export const storeSettings = pgTable("store_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
export type ShippingArea = (typeof shippingAreaEnum.enumValues)[number];
export type ProductImageKind = (typeof productImageKindEnum.enumValues)[number];
export type BannerPlacement = (typeof bannerPlacementEnum.enumValues)[number];
export type CouponType = (typeof couponTypeEnum.enumValues)[number];
export type LotStatus = (typeof lotStatusEnum.enumValues)[number];
export type ExpenseCategory = (typeof expenseCategoryEnum.enumValues)[number];
