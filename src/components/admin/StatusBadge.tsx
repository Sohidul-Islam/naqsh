"use client";

import React from "react";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className="adm-badge"
      style={{ color: ORDER_STATUS_COLORS[status] ?? "#d9c28f" }}
    >
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className="adm-badge"
      style={{ color: PAYMENT_STATUS_COLORS[status] ?? "#94a3b8" }}
    >
      {PAYMENT_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function ActiveBadge({ active, trueLabel = "Active", falseLabel = "Inactive" }: { active: boolean; trueLabel?: string; falseLabel?: string }) {
  return (
    <span
      className="adm-badge"
      style={{ color: active ? "#34d399" : "#94a3b8" }}
    >
      {active ? trueLabel : falseLabel}
    </span>
  );
}
