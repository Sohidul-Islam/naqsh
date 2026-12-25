"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { BannerDTO } from "@/lib/types";

export function CountdownDrop({
  targetIso,
  countdownNote,
  dropBanner,
}: {
  targetIso: string;
  countdownNote: string;
  dropBanner?: BannerDTO | null;
}) {
  const [timeLeft, setTimeLeft] = useState({ d: "00", h: "00", m: "00", s: "00" });

  useEffect(() => {
    const targetMs = new Date(targetIso).getTime();
    const tick = () => {
      const s = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      setTimeLeft({
        d: String(Math.floor(s / 86400)).padStart(2, "0"),
        h: String(Math.floor((s % 86400) / 3600)).padStart(2, "0"),
        m: String(Math.floor((s % 3600) / 60)).padStart(2, "0"),
        s: String(s % 60).padStart(2, "0"),
      });
    };
    tick();
    const id = window.setInterval(() => {
      if (!document.hidden) tick();
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  return (
    <section className="drop" id="drop" aria-label="Collection release announcement">
      <div className="drop-card">
        <div className="dr">
          <div className="dl">
            <span className="drop-eyb">Limited Seasonal Drop</span>
            <h2>{dropBanner?.title || "Order now before stock out!"}</h2>
            <p>
              {dropBanner?.description ||
                "The Eid-ul-Fitr 2027 Collection is here. Choose your Panjabi, pick your size and place your order today."}
            </p>
            <Link className="btn gold drop-btn" href={dropBanner?.ctaLink || "/shop"}>
              {dropBanner?.ctaText || "Shop the collection"}
            </Link>
          </div>
          <div className="dc">
            <div className="cd" role="timer" aria-label="Time left until Eid-ul-Fitr">
              <div>
                <b id="cd-d">{timeLeft.d}</b>
                <span>Days</span>
              </div>
              <div>
                <b id="cd-h">{timeLeft.h}</b>
                <span>Hours</span>
              </div>
              <div>
                <b id="cd-m">{timeLeft.m}</b>
                <span>Mins</span>
              </div>
              <div>
                <b id="cd-s">{timeLeft.s}</b>
                <span>Secs</span>
              </div>
            </div>
            <p className="cdn">{countdownNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
