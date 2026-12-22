"use client";

import React, { useRef } from "react";
import Link from "next/link";
import type { ProductDTO } from "@/lib/types";
import { Ornament } from "./BrandSvgs";
import { ProductCard } from "./ProductCard";

export function CollectionRail({
  products,
  title = "The Eid 2027 Collection",
}: {
  products: ProductDTO[];
  title?: string;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; left: number; dragged: boolean } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !railRef.current) return;
    dragRef.current = { x: e.clientX, left: railRef.current.scrollLeft, dragged: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !railRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    if (Math.abs(dx) > 5) {
      dragRef.current.dragged = true;
      railRef.current.style.scrollSnapType = "none";
      railRef.current.scrollLeft = dragRef.current.left - dx;
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current || !railRef.current) return;
    railRef.current.style.scrollSnapType = "";
    const wasDragged = dragRef.current.dragged;
    dragRef.current = null;
    if (wasDragged) {
      const preventClick = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      railRef.current.addEventListener("click", preventClick, { capture: true, once: true });
      window.setTimeout(() => {
        railRef.current?.removeEventListener("click", preventClick, { capture: true });
      }, 50);
    }
  };

  return (
    <section id="collection">
      <div className="sh">
        <div>
          <Ornament />
          <h2>{title}</h2>
        </div>
        <div className="arr">
          <button
            type="button"
            aria-label="Previous"
            id="pv"
            onClick={() => railRef.current?.scrollBy({ left: -300, behavior: "smooth" })}
          >
            &#8592;
          </button>
          <button
            type="button"
            aria-label="Next"
            id="nx"
            onClick={() => railRef.current?.scrollBy({ left: 300, behavior: "smooth" })}
          >
            &#8594;
          </button>
        </div>
      </div>

      <div
        className="rail"
        id="rail"
        ref={railRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDragStart={(e) => e.preventDefault()}
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 18 }}>
        <p className="note" style={{ marginTop: 0 }}>
          All prices include VAT.
        </p>
        <Link className="btn" href="/shop">
          View all designs
        </Link>
      </div>
    </section>
  );
}
