import React from "react";
import { CartProvider } from "@/components/store/CartProvider";
import { StoreShell } from "@/components/store/StoreShell";
import { getStoreSettings } from "@/services/settingsService";

export const dynamic = "force-dynamic";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getStoreSettings();
  return (
    <CartProvider>
      <StoreShell settings={settings}>{children}</StoreShell>
    </CartProvider>
  );
}
