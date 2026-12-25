import type {
  BannerPlacement,
  CouponType,
  ExpenseCategory,
  LotStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductImageKind,
  ShippingArea,
} from "@/db/schema";

export interface StorefrontSettings {
  delivery: {
    dhaka: number;
    out: number;
  };
  payment: {
    bkash: string;
    nagad: string;
    rocket: string;
    upay: string;
  };
  contact: {
    whatsapp: string;
    phone: string;
    email: string;
    careerEmail: string;
    ownerName: string;
    facebookUrl: string;
  };
  campaign: {
    eidCountdownIso: string;
    collectionLabel: string;
    countdownNote: string;
  };
  announcements: {
    enabled: boolean;
    items: string[];
    ctaText: string;
    ctaLink: string;
    showCountdown: boolean;
  };
  orderStatusConfig: Record<
    OrderStatus,
    { label: string; color: string; description: string }
  >;
}

export interface ProductImageDTO {
  id: number;
  url: string;
  kind: ProductImageKind;
  altText: string;
  sortOrder: number;
  metadata?: Record<string, unknown> | null;
}

export interface ProductVariantDTO {
  id: number;
  sku: string;
  size: string;
  color: string;
  priceOverride: number | null;
  costOverride: number | null;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface CategorySummaryDTO {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface ProductDTO {
  id: number;
  name: string;
  slug: string;
  sku: string;
  type: string;
  description: string;
  price: number;
  costPrice: number;
  discountPrice: number | null;
  isPublished: boolean;
  isFeatured: boolean;
  heroOrder: number | null;
  specs: [string, string][];
  headOffset: number;
  createdAt: string;
  updatedAt: string;
  standardImage: string | null;
  cutoutImage: string | null;
  hdImage: string | null;
  totalStock: number;
  images: ProductImageDTO[];
  variants: ProductVariantDTO[];
  categories: CategorySummaryDTO[];
}

export interface BannerDTO {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string | null;
  ctaText: string;
  ctaLink: string;
  placement: BannerPlacement;
  sortOrder: number;
  isActive: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrderItemDTO {
  id: number;
  productId: number | null;
  variantId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  colorSnapshot: string;
  imageUrlSnapshot: string | null;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryDTO {
  id: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedByAdminId: number | null;
  createdAt: string;
}

export interface PaymentRecordDTO {
  id: number;
  method: PaymentMethod;
  amount: number;
  senderPhone: string | null;
  trxId: string | null;
  status: PaymentStatus;
  verifiedAt: string | null;
  createdAt: string;
}

export interface CouponDTO {
  id: number;
  code: string;
  description: string;
  discountType: CouponType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: CouponDTO;
  discountAmount: number;
  message?: string;
}

export interface OrderDetailDTO {
  id: number;
  orderNumber: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  shippingArea: ShippingArea;
  billingName: string | null;
  billingPhone: string | null;
  billingEmail: string | null;
  billingAddress: string | null;
  couponId: number | null;
  couponCode: string | null;
  couponDiscount: number;
  orderNote: string | null;
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  totalAmount: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
  statusHistory: OrderStatusHistoryDTO[];
  payments: PaymentRecordDTO[];
}

export interface StockLotItemDTO {
  id: number;
  lotId: number;
  productId: number | null;
  variantId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  quantity: number;
  unitCost: number;
  lineCost: number;
}

export interface StockLotDTO {
  id: number;
  lotCode: string;
  title: string;
  supplierName: string;
  purchaseDate: string;
  shippingCost: number;
  otherCost: number;
  totalQuantity: number;
  subtotalCost: number;
  totalCost: number;
  status: LotStatus;
  note: string;
  createdByAdminId: number | null;
  createdAt: string;
  updatedAt: string;
  items: StockLotItemDTO[];
}

export interface BusinessExpenseDTO {
  id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  note: string;
  createdByAdminId: number | null;
  createdAt: string;
}

export interface FinanceSummaryDTO {
  range: "7d" | "30d" | "90d" | "all";
  orderCount: number;
  grossSales: number;
  promoDiscounts: number;
  shippingCollected: number;
  netProductRevenue: number;
  totalBilled: number;
  paidRevenue: number;
  unpaidReceivable: number;
  returnedCount: number;
  cancelledCount: number;
  lostRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  capitalExpenses: number;
  netProfit: number;
  netMarginPct: number;
  lotInvestment: number;
  lotUnits: number;
  totalInvestment: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  expensesByCategory: Record<ExpenseCategory, number>;
}
