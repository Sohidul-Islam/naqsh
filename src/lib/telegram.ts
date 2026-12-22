import type { PaymentMethod, ShippingArea } from "@/db/schema";
import { AREA_LABELS, PAYMENT_METHOD_LABELS, formatTaka } from "./format";

export interface TelegramOrderLine {
  name: string;
  size: string;
  qty: number;
  unitPrice: number;
}

export interface TelegramOrderPayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  shippingArea: ShippingArea;
  orderNote?: string | null;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  senderPhone?: string | null;
  trxId?: string | null;
  lines: TelegramOrderLine[];
}

export async function sendOrderTelegramNotification(
  order: TelegramOrderPayload
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const rawIds = process.env.TELEGRAM_CHAT_ID?.trim() || "";
  const chatIds = rawIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (!token || chatIds.length === 0) {
    return false;
  }

  const itemLines = order.lines.map(
    (l) =>
      `\u2022 ${l.name} (${l.size}) \u00D7 ${l.qty} = ${formatTaka(l.qty * l.unitPrice)}`
  );

  const payLine =
    order.paymentMethod === "cod"
      ? `\uD83D\uDCB5 Cash on Delivery: collect ${formatTaka(order.totalAmount)}`
      : `\uD83D\uDCB3 ${PAYMENT_METHOD_LABELS[order.paymentMethod]}: paid from ${order.senderPhone || "-"}, TrxID ${order.trxId || "-"}\n   \u27A1\uFE0F Check this payment in your ${PAYMENT_METHOD_LABELS[order.paymentMethod]} app (${formatTaka(order.totalAmount)})`;

  const text = [
    `\uD83D\uDECD NEW ORDER ${order.orderNumber}`,
    `\uD83D\uDC64 ${order.customerName}, ${order.customerPhone}`,
    `\uD83D\uDCCD ${order.shippingAddress} (${AREA_LABELS[order.shippingArea]})`,
    "",
    ...itemLines,
    `Subtotal ${formatTaka(order.subtotal)} + Delivery ${formatTaka(order.shippingFee)}`,
    `\uD83D\uDCB0 TOTAL ${formatTaka(order.totalAmount)}`,
    payLine,
    order.orderNote ? `\uD83D\uDCDD ${order.orderNote}` : null,
  ]
    .filter((x): x is string => x !== null)
    .join("\n");

  const results = await Promise.all(
    chatIds.map((chatId) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
        }),
      })
        .then((r) => r.ok)
        .catch(() => false)
    )
  );

  return results.some(Boolean);
}
