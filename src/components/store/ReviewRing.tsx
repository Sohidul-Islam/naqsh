"use client";

import React, { useEffect, useRef } from "react";
import { Ornament } from "./BrandSvgs";

const REVIEWS: Array<[string, string, string?]> = [
  ["Tanvir Ahmed", "Absolutely loved the Panjabi! The fabric feels premium, and the fitting is simply perfect. Elegant in every way."],
  ["Fahim Rahman", "Minimal, sophisticated, and beautifully crafted. Exactly the kind of elegance I was looking for."],
  ["আরিফুল ইসলাম", "ডেলিভারি পেয়েছি খুব দ্রুত, আর র‍্যাপিংটা ছিল একদম প্রিমিয়াম। সব মিলিয়ে আমি সত্যিই মুগ্ধ!", "bn"],
  ["Mahmudul Hasan", "The finishing is outstanding. You can genuinely feel the quality. Definitely worth purchasing!"],
  ["Arman Hossain", "Wore it to a family occasion and received so many compliments. Classy design with a premium feel."],
  ["Sakib Mahmud", "Beautiful texture, comfortable fitting, and a refined look. Truly impressed with the craftsmanship."],
  ["Nafis Chowdhury", "The Panjabi looks even better in person. Understated luxury at its finest!"],
  ["Rafiul Islam", "Loved the attention to detail. It\u2019s rare to find something this elegant and comfortable."],
  ["তাওহীদ হাসান", "একদম আন্ডাররেটেড! কী কোয়ালিটি! পরে মনে হলো যেন তুর্কি রাজকীয় আমেজ!!", "bn"],
  ["Samiul Bashar", "From packaging to product quality, everything felt premium. Will definitely order again."],
  ["Adnan Kabir", "A perfect blend of traditional aesthetics and contemporary sophistication. Highly recommended!"],
  ["Zubair Ahmed", "Excellent fabric, flawless finishing, and a timeless design. This is what premium Panjabi should feel like."],
];

export function ReviewRing() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const goRef = useRef<(d: number) => void>(() => {});

  useEffect(() => {
    const scene = sceneRef.current;
    const ring = ringRef.current;
    if (!scene || !ring) return;

    const cards = Array.from(ring.children) as HTMLElement[];
    const N = cards.length;
    const step = 360 / N;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rad = 0;
    let idx = 0;
    let cur = 0;
    let tgt = 0;
    let drag: { x: number; t: number } | null = null;
    let hold = false;
    let visible = false;
    let rafId = 0;

    const renderRing = () => {
      ring.style.transform = `translateZ(${-rad}px) rotateY(${cur}deg)`;
      cards.forEach((c, i) => {
        const a = (((i * step + cur) % 360) + 540) % 360 - 180;
        const v = Math.cos((a * Math.PI) / 180);
        c.style.opacity = v > 0 ? (0.15 + 0.85 * v * v * v).toFixed(2) : "0";
      });
    };

    const frame = () => {
      rafId = 0;
      if (!visible) return;
      cur += (tgt - cur) * 0.09;
      if (Math.abs(tgt - cur) < 0.05) {
        cur = tgt;
        renderRing();
        return;
      }
      renderRing();
      rafId = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (visible && !rafId) rafId = requestAnimationFrame(frame);
    };

    const go = (d: number) => {
      idx += d;
      tgt = -idx * step;
      wake();
    };
    goRef.current = go;

    const layout = () => {
      rad = ring.offsetWidth / 2 / Math.tan(Math.PI / N) + 28;
      cards.forEach((c, i) => {
        c.style.transform = `rotateY(${i * step}deg) translateZ(${rad}px)`;
      });
      renderRing();
    };

    const onDown = (e: PointerEvent) => {
      drag = { x: e.clientX, t: tgt };
      hold = true;
    };
    const onMove = (e: PointerEvent) => {
      if (drag) {
        tgt = drag.t + (e.clientX - drag.x) * 0.35;
        wake();
      }
    };
    const onUp = () => {
      if (drag) {
        idx = Math.round(-tgt / step);
        tgt = -idx * step;
        drag = null;
        wake();
        window.setTimeout(() => {
          hold = false;
        }, 3000);
      }
    };
    const onEnter = () => {
      hold = true;
    };
    const onLeave = () => {
      if (!drag) hold = false;
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        renderRing();
        if (Math.abs(tgt - cur) >= 0.05) wake();
      }
    });
    io.observe(scene);

    scene.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    scene.addEventListener("pointerenter", onEnter);
    scene.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", layout);
    layout();

    const interval = window.setInterval(() => {
      if (!reduced && visible && !hold && !document.hidden) go(1);
    }, 4500);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearInterval(interval);
      io.disconnect();
      scene.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      scene.removeEventListener("pointerenter", onEnter);
      scene.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", layout);
    };
  }, []);

  return (
    <section className="rev" id="reviews">
      <Ornament />
      <h2>Customer reviews</h2>
      <div className="scene" id="scene" ref={sceneRef}>
        <div className="ring" id="ring" ref={ringRef}>
          {REVIEWS.map(([name, text, lang]) => (
            <figure className="rv" key={name}>
              <div className="in">
                <div className="st" role="img" aria-label="5 out of 5 stars">
                  {"\u2605\u2605\u2605\u2605\u2605"}
                </div>
                <q lang={lang} className={lang}>
                  {text}
                </q>
                <span lang={lang} className={lang}>
                  {name}
                </span>
              </div>
            </figure>
          ))}
        </div>
      </div>
      <div className="arr" style={{ textAlign: "center", marginTop: 18 }}>
        <button
          type="button"
          aria-label="Previous review"
          id="rp"
          onClick={() => goRef.current(-1)}
        >
          &#8592;
        </button>
        <button
          type="button"
          aria-label="Next review"
          id="rn"
          onClick={() => goRef.current(1)}
        >
          &#8594;
        </button>
      </div>
    </section>
  );
}
