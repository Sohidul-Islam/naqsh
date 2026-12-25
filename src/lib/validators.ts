import { z } from "zod";
import { isValidBdPhone } from "./format";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password is required"),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional(),
  description: z.string().trim().max(500).default(""),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const productVariantInputSchema = z.object({
  id: z.number().int().positive().optional(),
  sku: z.string().trim().min(2).max(60),
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().min(1).max(50).default("Default"),
  priceOverride: z.coerce.number().int().min(1).max(500000).nullable().optional(),
  costOverride: z.coerce.number().int().min(0).max(500000).nullable().optional(),
  stockQty: z.coerce.number().int().min(0).max(100000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000).default(5),
  isActive: z.boolean().default(true),
});

export const productImageInputSchema = z.object({
  id: z.number().int().positive().optional(),
  url: z.string().trim().min(1, "Image URL is required").max(1500),
  kind: z.enum(["standard", "cutout", "hd", "gallery"]).default("gallery"),
  altText: z.string().trim().max(200).default(""),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  metadata: z.record(z.unknown()).optional(),
});

export const productSpecSchema = z.tuple([
  z.string().trim().min(1).max(60),
  z.string().trim().min(1).max(200),
]);

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Product name is required").max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
      .optional(),
    sku: z.string().trim().min(2, "SKU is required").max(60),
    type: z.string().trim().min(1).max(100).default("Panjabi"),
    description: z.string().trim().max(3000).default(""),
    price: z.coerce.number().int().min(1, "Price must be positive").max(500000),
    costPrice: z.coerce.number().int().min(0, "Cost cannot be negative").max(500000).default(0),
    discountPrice: z.coerce.number().int().min(1).max(500000).nullable().optional(),
    isPublished: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    heroOrder: z.coerce.number().int().min(1).max(20).nullable().optional(),
    headOffset: z.coerce.number().min(0).max(0.5).default(0.03),
    specs: z.array(productSpecSchema).default([]),
    categoryIds: z.array(z.coerce.number().int().positive()).default([]),
    images: z.array(productImageInputSchema).default([]),
    variants: z.array(productVariantInputSchema).min(1, "Add at least one variant"),
  })
  .superRefine((data, ctx) => {
    if (data.discountPrice != null && data.discountPrice >= data.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountPrice"],
        message: "Discount price must be lower than the regular price",
      });
    }
  });

export const productUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Product name is required").max(120).optional(),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
      .optional(),
    sku: z.string().trim().min(2, "SKU is required").max(60).optional(),
    type: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(3000).optional(),
    price: z.coerce.number().int().min(1, "Price must be positive").max(500000).optional(),
    costPrice: z.coerce.number().int().min(0, "Cost cannot be negative").max(500000).optional(),
    discountPrice: z.coerce.number().int().min(1).max(500000).nullable().optional(),
    isPublished: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    heroOrder: z.coerce.number().int().min(1).max(20).nullable().optional(),
    headOffset: z.coerce.number().min(0).max(0.5).optional(),
    specs: z.array(productSpecSchema).optional(),
    categoryIds: z.array(z.coerce.number().int().positive()).optional(),
    images: z.array(productImageInputSchema).optional(),
    variants: z.array(productVariantInputSchema).min(1, "Add at least one variant").optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.price != null &&
      data.discountPrice != null &&
      data.discountPrice >= data.price
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountPrice"],
        message: "Discount price must be lower than the regular price",
      });
    }
  });

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Coupon code must be at least 2 characters")
      .max(40)
      .transform((v) => v.toUpperCase())
      .refine(
        (v) => /^[A-Z0-9_-]+$/.test(v),
        "Coupon code may only contain letters, numbers, hyphens, and underscores"
      ),
    description: z.string().trim().max(300).default(""),
    discountType: z.enum(["percent", "fixed"]).default("percent"),
    discountValue: z.coerce.number().int().min(1, "Discount value must be positive").max(500000),
    minOrderAmount: z.coerce.number().int().min(0).max(500000).default(0),
    maxDiscountAmount: z.coerce.number().int().min(1).max(500000).nullable().optional(),
    usageLimit: z.coerce.number().int().min(1).max(1000000).nullable().optional(),
    startsAt: z.string().trim().nullable().optional().or(z.literal("")),
    expiresAt: z.string().trim().nullable().optional().or(z.literal("")),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percent" && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100%",
      });
    }
    if (data.startsAt && data.expiresAt) {
      const s = new Date(data.startsAt).getTime();
      const e = new Date(data.expiresAt).getTime();
      if (Number.isFinite(s) && Number.isFinite(e) && e <= s) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["expiresAt"],
          message: "Expiry date must be after start date",
        });
      }
    }
  });

export const couponUpdateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .transform((v) => v.toUpperCase())
      .refine(
        (v) => /^[A-Z0-9_-]+$/.test(v),
        "Coupon code may only contain letters, numbers, hyphens, and underscores"
      )
      .optional(),
    description: z.string().trim().max(300).optional(),
    discountType: z.enum(["percent", "fixed"]).optional(),
    discountValue: z.coerce.number().int().min(1).max(500000).optional(),
    minOrderAmount: z.coerce.number().int().min(0).max(500000).optional(),
    maxDiscountAmount: z.coerce.number().int().min(1).max(500000).nullable().optional(),
    usageLimit: z.coerce.number().int().min(1).max(1000000).nullable().optional(),
    startsAt: z.string().trim().nullable().optional().or(z.literal("")),
    expiresAt: z.string().trim().nullable().optional().or(z.literal("")),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.discountType === "percent" &&
      data.discountValue != null &&
      data.discountValue > 100
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100%",
      });
    }
  });

export const validateCouponSchema = z.object({
  code: z.string().trim().min(1, "Enter a coupon code").max(40),
  subtotal: z.coerce.number().int().min(0, "Invalid subtotal").max(10000000),
});

export const updateOrderDetailsSchema = z.object({
  customerName: z.string().trim().min(2).max(80).optional(),
  customerPhone: z
    .string()
    .trim()
    .refine(isValidBdPhone, "Enter a valid Bangladesh mobile number")
    .optional(),
  customerEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .nullable()
    .optional()
    .or(z.literal("")),
  shippingAddress: z.string().trim().min(5).max(350).optional(),
  shippingArea: z.enum(["dhaka", "out"]).optional(),
  shippingFee: z.coerce.number().int().min(0).max(10000).optional(),
  orderNote: z.string().trim().max(300).nullable().optional().or(z.literal("")),
  billingName: z.string().trim().max(80).nullable().optional().or(z.literal("")),
  billingPhone: z
    .string()
    .trim()
    .refine((v) => !v || isValidBdPhone(v), "Enter a valid billing mobile number")
    .nullable()
    .optional()
    .or(z.literal("")),
  billingEmail: z
    .string()
    .trim()
    .email("Enter a valid billing email address")
    .nullable()
    .optional()
    .or(z.literal("")),
  billingAddress: z.string().trim().max(350).nullable().optional().or(z.literal("")),
});

export const checkoutItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive().optional(),
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().max(50).optional(),
  qty: z.coerce.number().int().min(1).max(20),
});

export const createOrderSchema = z
  .object({
    name: z.string().trim().min(2, "Full name is required").max(80),
    phone: z
      .string()
      .trim()
      .refine(isValidBdPhone, "Enter a valid Bangladesh mobile number"),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .optional()
      .or(z.literal("")),
    address: z.string().trim().min(8, "Please provide a complete delivery address").max(350),
    area: z.enum(["dhaka", "out"]),
    note: z.string().trim().max(300).optional().or(z.literal("")),
    couponCode: z.string().trim().max(40).optional().or(z.literal("")),
    billingSameAsDelivery: z.boolean().default(true),
    billingName: z.string().trim().max(80).optional().or(z.literal("")),
    billingPhone: z.string().trim().max(25).optional().or(z.literal("")),
    billingEmail: z
      .string()
      .trim()
      .email("Enter a valid billing email address")
      .optional()
      .or(z.literal("")),
    billingAddress: z.string().trim().max(350).optional().or(z.literal("")),
    pay: z.enum(["cod", "bkash", "nagad", "rocket", "upay"]),
    sender: z.string().trim().max(25).optional().or(z.literal("")),
    trx: z.string().trim().max(25).optional().or(z.literal("")),
    items: z.array(checkoutItemSchema).min(1, "Your bag is empty").max(20),
  })
  .superRefine((data, ctx) => {
    if (data.billingSameAsDelivery === false) {
      if (!data.billingName || data.billingName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingName"],
          message: "Billing full name is required",
        });
      }
      if (!data.billingPhone || !isValidBdPhone(data.billingPhone)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingPhone"],
          message: "Enter a valid billing mobile number",
        });
      }
      if (!data.billingAddress || data.billingAddress.trim().length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingAddress"],
          message: "Please provide a complete billing address",
        });
      }
    }
    if (data.pay !== "cod") {
      if (!data.sender || !isValidBdPhone(data.sender)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sender"],
          message: "Enter the valid mobile number you paid from",
        });
      }
      if (!data.trx || !/^[A-Za-z0-9]{6,20}$/.test(data.trx)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["trx"],
          message: "Enter a valid Transaction ID (6-20 letters/numbers)",
        });
      }
    }
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
  ]),
  note: z.string().trim().max(300).optional(),
  force: z.boolean().optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(["unpaid", "pending_verification", "paid", "failed", "refunded"]),
  trxId: z.string().trim().max(30).optional(),
  senderPhone: z.string().trim().max(25).optional(),
});

export const bannerSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(160),
  subtitle: z.string().trim().max(240).default(""),
  description: z.string().trim().max(600).default(""),
  imageUrl: z.string().trim().max(1500).nullable().optional(),
  ctaText: z.string().trim().max(80).default(""),
  ctaLink: z.string().trim().max(300).default("/shop"),
  placement: z.enum(["hero", "drop", "promo"]).default("hero"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const inventoryAdjustSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  delta: z.coerce.number().int().min(-10000).max(10000).refine((v) => v !== 0, {
    message: "Adjustment cannot be zero",
  }),
  reason: z.string().trim().min(2, "Provide a reason for this adjustment").max(200),
});

export const inventoryActionSchema = z.union([
  z.object({
    mode: z.literal("set"),
    variantId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().min(0).max(100000),
    reason: z.string().trim().min(2, "Provide a reason").max(200).default("Manual stock count"),
  }),
  z.object({
    mode: z.literal("toggle_active"),
    variantId: z.coerce.number().int().positive(),
    isActive: z.boolean(),
  }),
  z.object({
    mode: z.literal("delta").optional(),
    variantId: z.coerce.number().int().positive(),
    delta: z.coerce.number().int().min(-10000).max(10000).refine((v) => v !== 0, {
      message: "Adjustment cannot be zero",
    }),
    reason: z.string().trim().min(2, "Provide a reason for this adjustment").max(200),
  }),
]);

export const stockLotItemInputSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(100000),
  unitCost: z.coerce.number().int().min(0, "Unit cost cannot be negative").max(500000),
});

export const createLotSchema = z.object({
  lotCode: z.string().trim().max(40).optional().or(z.literal("")),
  title: z.string().trim().min(2, "Lot title is required").max(160),
  supplierName: z.string().trim().max(140).default(""),
  purchaseDate: z.string().trim().optional().or(z.literal("")),
  shippingCost: z.coerce.number().int().min(0).max(10000000).default(0),
  otherCost: z.coerce.number().int().min(0).max(10000000).default(0),
  status: z.enum(["ordered", "received"]).default("received"),
  note: z.string().trim().max(1000).default(""),
  syncProductCost: z.boolean().default(true),
  items: z.array(stockLotItemInputSchema).min(1, "Add at least one item to the lot").max(200),
});

export const updateLotStatusSchema = z.object({
  status: z.enum(["ordered", "received", "cancelled"]),
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(160),
  category: z
    .enum(["marketing", "packaging", "delivery", "operations", "investment", "other"])
    .default("other"),
  amount: z.coerce.number().int().min(1, "Amount must be positive").max(100000000),
  expenseDate: z.string().trim().optional().or(z.literal("")),
  note: z.string().trim().max(600).default(""),
});

export const settingsUpdateSchema = z.object({
  delivery: z
    .object({
      dhaka: z.coerce.number().int().min(0).max(5000),
      out: z.coerce.number().int().min(0).max(5000),
    })
    .optional(),
  payment: z
    .object({
      bkash: z.string().trim().max(30),
      nagad: z.string().trim().max(30),
      rocket: z.string().trim().max(30),
      upay: z.string().trim().max(30),
    })
    .optional(),
  contact: z
    .object({
      whatsapp: z.string().trim().max(30),
      phone: z.string().trim().max(30),
      email: z.string().trim().email(),
      careerEmail: z.string().trim().email(),
      ownerName: z.string().trim().max(80),
      facebookUrl: z.string().trim().url().or(z.literal("")).optional(),
    })
    .optional(),
  campaign: z
    .object({
      eidCountdownIso: z.string().trim().min(10).max(60),
      collectionLabel: z.string().trim().max(80),
      countdownNote: z.string().trim().max(240),
    })
    .optional(),
  announcements: z
    .object({
      enabled: z.boolean(),
      items: z.array(z.string().trim().min(1).max(160)).max(12),
      ctaText: z.string().trim().max(40).default(""),
      ctaLink: z.string().trim().max(200).default("/shop"),
      showCountdown: z.boolean().default(true),
    })
    .optional(),
  orderStatusConfig: z
    .record(
      z.object({
        label: z.string().trim().min(1).max(40),
        color: z.string().trim().min(4).max(20),
        description: z.string().trim().max(200),
      })
    )
    .optional(),
});

export const trackOrderQuerySchema = z.object({
  orderNumber: z.string().trim().min(4, "Order number is required").max(30),
  phone: z.string().trim().refine(isValidBdPhone, "Enter a valid mobile number"),
});
