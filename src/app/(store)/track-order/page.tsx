import React, { Suspense } from "react";
import type { Metadata } from "next";
import { BrandLoader } from "@/components/BrandLoader";
import { TrackOrderClient } from "@/components/store/TrackOrderClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Order | NAQSH",
  description: "Track your NAQSH order status and delivery updates.",
};

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={<BrandLoader variant="section" label="Loading order tracker" />}
    >
      <TrackOrderClient />
    </Suspense>
  );
}
