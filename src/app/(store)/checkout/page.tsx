import React from "react";
import type { Metadata } from "next";
import { CheckoutClient } from "@/components/store/CheckoutClient";
import { getStoreSettings } from "@/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout | NAQSH",
  description:
    "Secure checkout for your NAQSH order: Cash on Delivery, bKash, Nagad, Rocket and Upay.",
};

export default async function CheckoutPage() {
  const settings = await getStoreSettings();
  return <CheckoutClient settings={settings} />;
}
