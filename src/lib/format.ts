import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShippingArea,
} from "@/db/schema";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "unpaid",
  "pending_verification",
  "paid",
  "failed",
  "refunded",
];

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  "cod",
  "bkash",
  "nagad",
  "rocket",
  "upay",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "#d9c28f",
  confirmed: "#60a5fa",
  processing: "#a78bfa",
  shipped: "#38bdf8",
  delivered: "#34d399",
  cancelled: "#f87171",
  returned: "#fb923c",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  pending_verification: "Pending Verification",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, string> = {
  unpaid: "#94a3b8",
  pending_verification: "#d9c28f",
  paid: "#34d399",
  failed: "#f87171",
  refunded: "#fb923c",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on Delivery",
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  upay: "Upay",
};

export const PAYMENT_METHOD_BRAND_COLORS: Partial<Record<PaymentMethod, string>> = {
  bkash: "#ee2c7d",
  nagad: "#f47a38",
  rocket: "#bd6fc9",
  upay: "#f7c500",
};

export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "processing", "shipped", "delivered", "cancelled"],
  confirmed: ["processing", "shipped", "delivered", "cancelled"],
  processing: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: ["pending"],
  returned: ["pending"],
};

export const AREA_LABELS: Record<ShippingArea, string> = {
  dhaka: "Inside Dhaka",
  out: "Outside Dhaka",
};

export function formatTaka(amount: number): string {
  return `\u09F3 ${Number(amount || 0).toLocaleString("en-US")}`;
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function normalizeBdPhone(phone: string): string {
  const stripped = phone.replace(/[\s-]/g, "");
  if (stripped.startsWith("+88")) return stripped.slice(3);
  if (stripped.startsWith("880")) return stripped.slice(2);
  return stripped;
}

export function isValidBdPhone(phone: string): boolean {
  return /^(?:\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ""));
}

export function generateOrderNumber(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `NQ${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${rand}`;
}

export function getEffectivePrice(price: number, discountPrice?: number | null): number {
  if (discountPrice != null && discountPrice > 0 && discountPrice < price) {
    return discountPrice;
  }
  return price;
}
