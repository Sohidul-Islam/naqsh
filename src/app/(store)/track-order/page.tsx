import React, { Suspense } from "react";
import type { Metadata } from "next";
import { TrackOrderClient } from "@/components/store/TrackOrderClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Order | NAQSH",
  description: "Track your NAQSH order status and delivery updates.",
};

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="track-page" style={{ textAlign: "center" }}>
          Loading order tracker...
        </div>
      }
    >
      <TrackOrderClient />
    </Suspense>
  );
}
