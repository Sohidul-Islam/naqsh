"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import type { BannerDTO, ProductDTO } from "@/lib/types";
import { ArchOutline } from "./BrandSvgs";

export function HeroSection({
  heroProducts,
  heroBanner,
}: {
  heroProducts: ProductDTO[];
  heroBanner?: BannerDTO | null;
}) {
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const layers = Array.from(hero.querySelectorAll<HTMLElement>("[data-d]"));
    const cards = Array.from(hero.querySelectorAll<HTMLElement>(".tl"));

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let px = -1e4;
    let py = -1e4;
    let lastScroll = Math.min(window.scrollY, window.innerHeight);
    let smoothScroll = lastScroll;
    let rafId = 0;
    let scrollTicking = false;
    let active = true;

    const state = cards.map((el) => ({
      el,
      x: 0,
      y: 0,
      g: 0,
      rect: el.getBoundingClientRect(),
    }));

    const updateRects = () => {
      for (const t of state) {
        t.rect = t.el.getBoundingClientRect();
      }
    };

    const loop = () => {
      rafId = 0;
      if (!active) return;

      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      smoothScroll += (lastScroll - smoothScroll) * 0.25;
      if (Math.abs(lastScroll - smoothScroll) < 0.2) smoothScroll = lastScroll;

      let moving =
        Math.abs(tx - cx) >= 0.002 ||
        Math.abs(ty - cy) >= 0.002 ||
        Math.abs(lastScroll - smoothScroll) >= 0.2;

      for (const el of layers) {
        const d = Number(el.dataset.d || 0);
        const k = Number(el.dataset.k || 0);
        el.style.transform = `translate3d(${cx * d}px,${cy * d * 0.6 + smoothScroll * k}px,0)`;
      }

      for (const t of state) {
        const r = t.rect;
        if (!r.width) continue;
        const hit = px > r.left && px < r.right && py > r.top && py < r.bottom;
        const mx = r.left + r.width / 2;
        const my = r.top + r.height / 2;
        let ax = 0;
        let ay = 0;
        if (hit) {
          ax = (px - mx) / (r.width / 2);
          ay = (py - my) / (r.height / 2);
        } else if (px > -9e3) {
          ax = Math.max(-1, Math.min(1, (px - mx) / (window.innerWidth * 0.45))) * 0.76;
          ay = Math.max(-1, Math.min(1, (py - my) / (window.innerHeight * 0.6))) * 0.4;
        }
        const nx = t.x + (ax - t.x) * 0.09;
        const ny = t.y + (ay - t.y) * 0.09;
        const ng = t.g + ((hit ? 1 : 0) - t.g) * 0.09;
        if (
          Math.abs(nx - t.x) >= 0.002 ||
          Math.abs(ny - t.y) >= 0.002 ||
          Math.abs(ng - t.g) >= 0.002
        ) {
          moving = true;
        }
        t.x = nx;
        t.y = ny;
        t.g = ng;
        const ry = t.x * 7;
        const rx = -t.y * 6;
        const m = Math.hypot(rx, ry);
        t.el.style.rotate =
          m > 0.05 ? `${rx.toFixed(2)} ${ry.toFixed(2)} 0 ${m.toFixed(2)}deg` : "0 1 0 0deg";
        t.el.style.setProperty("--tx", t.x.toFixed(3));
        t.el.style.setProperty("--ty", t.y.toFixed(3));
        t.el.style.setProperty("--go", t.g.toFixed(2));
      }

      if (moving) {
        rafId = requestAnimationFrame(loop);
      }
    };

    const wake = () => {
      if (active && !rafId) rafId = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) {
        updateRects();
        wake();
      }
    });
    io.observe(hero);

    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      px = e.clientX;
      py = e.clientY;
      wake();
    };

    const onScroll = () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        lastScroll = Math.min(window.scrollY, window.innerHeight);
        updateRects();
        wake();
        scrollTicking = false;
      });
    };

    const onResize = () => {
      updateRects();
      wake();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [heroProducts]);

  // Display order matches legacy HERO_ORDER: [olive-pathani, rich-brown, classic-green, dark-chocolate, mushroom-taupe]
  const ordered =
    heroProducts.length >= 5
      ? [...heroProducts].sort((a, b) => (a.heroOrder ?? 99) - (b.heroOrder ?? 99)).slice(0, 5)
      : heroProducts.slice(0, 5);

  const label = heroBanner?.title || "Eid-ul-Fitr 2027";
  const ctaText = heroBanner?.ctaText || "Discover the Eid Collection";
  const ctaLink = heroBanner?.ctaLink || "#collection";
  const tagline =
    heroBanner?.subtitle ||
    "This Eid-ul-Fitr, make your presence an expression of distinction.";

  return (
    <div className="hero" ref={heroRef}>
      <svg className="pat" data-d="-8" aria-hidden="true" width="100%" height="100%">
        <defs>
          <pattern id="kh" width="72" height="72" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#d9c28f" strokeWidth=".8">
              <rect x="14" y="14" width="44" height="44" />
              <rect
                x="14"
                y="14"
                width="44"
                height="44"
                transform="rotate(45 36 36)"
              />
              <circle cx="36" cy="36" r="9" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#kh)" />
      </svg>
      <svg
        className="rose"
        viewBox="-100 -100 200 200"
        aria-hidden="true"
        fill="none"
        stroke="#d9c28f"
        strokeWidth=".35"
      >
        <rect x="-62" y="-62" width="124" height="124" />
        <rect x="-62" y="-62" width="124" height="124" transform="rotate(22.5)" />
        <rect x="-62" y="-62" width="124" height="124" transform="rotate(45)" />
        <rect x="-62" y="-62" width="124" height="124" transform="rotate(67.5)" />
        <circle r="88" />
        <circle r="96" strokeDasharray="1 3" />
        <circle r="44" />
      </svg>

      <div className="stack">
        <div className="crest" data-d="-6" aria-hidden="true">
          <svg viewBox="0 0 87 82">
            <use href="#mono" />
          </svg>
        </div>
        <div className="title" data-d="-12" data-k=".25" role="img" aria-label="NAQSH">
          <svg viewBox="0 0 610 166" aria-hidden="true">
            <defs>
              <linearGradient
                id="tg"
                gradientUnits="userSpaceOnUse"
                x1="113"
                y1="0"
                x2="1638"
                y2="0"
                gradientTransform="translate(-915 0)"
              >
                <stop offset="0" stopColor="#cfe0d8" />
                <stop offset=".3" stopColor="#f0e9d8" />
                <stop offset=".5" stopColor="#d9c28f" />
                <stop offset=".7" stopColor="#f0e9d8" />
                <stop offset="1" stopColor="#cfe0d8" />
                <animateTransform
                  attributeName="gradientTransform"
                  type="translate"
                  from="-915 0"
                  to="-320 0"
                  begin="2.3s"
                  dur="4s"
                  fill="freeze"
                />
              </linearGradient>
            </defs>
            <use href="#wm" fill="url(#tg)" />
          </svg>
        </div>

        <div className="row" id="hrow" data-d="18" data-k=".08">
          {ordered.map((p) => {
            const cut = p.cutoutImage;
            const std = p.standardImage || "/images/products/classic-green-std.jpg";
            const ih = `${((1 - 0.01) / (1 - (p.headOffset || 0.03)) * 100).toFixed(2)}%`;

            return cut ? (
              <Link
                key={p.id}
                className="ar im cut tl"
                href={`/product/${p.slug}`}
                data-cur="View"
                aria-label={`View ${p.name}`}
                style={{ ["--ih" as string]: ih }}
              >
                <span className="ab">
                  <span className="bk" />
                  <ArchOutline />
                </span>
                <span className="md">
                  <img
                    className="mi"
                    src={cut}
                    alt=""
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </span>
                <span className="fd" />
              </Link>
            ) : (
              <Link
                key={p.id}
                className="ar tl"
                href={`/product/${p.slug}`}
                data-cur="View"
                aria-label={`View ${p.name}`}
              >
                <span className="fr">
                  <img
                    src={std}
                    alt=""
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </span>
                <ArchOutline />
              </Link>
            );
          })}
        </div>

        <div className="cta" data-d="8" data-k=".12">
          <span className="yr">{label}</span>
          <Link className="btn" href={ctaLink}>
            {ctaText}
          </Link>
          <span className="tag">{tagline}</span>
        </div>
      </div>

      <div className="mist" />
    </div>
  );
}
