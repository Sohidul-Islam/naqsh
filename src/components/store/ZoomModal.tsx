"use client";

import React, { useEffect, useRef, useState } from "react";

export function ZoomModal({
  src,
  alt,
  isOpen,
  onClose,
}: {
  src: string;
  alt: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const stateRef = useRef({ s: 1, x: 0, y: 0 });
  const ptsRef = useRef(new Map<number, [number, number]>());
  const pinchRef = useRef({ d0: 0, s0: 1 });
  const [, force] = useState(0);

  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

  const apply = () => {
    const img = imgRef.current;
    if (!img) return;
    const { s } = stateRef.current;
    const mx = Math.max(0, (img.offsetWidth * s - window.innerWidth) / 2 + 60);
    const my = Math.max(0, (img.offsetHeight * s - window.innerHeight) / 2 + 60);
    stateRef.current.x = clamp(stateRef.current.x, -mx, mx);
    stateRef.current.y = clamp(stateRef.current.y, -my, my);
    img.style.transform = `translate(${stateRef.current.x}px,${stateRef.current.y}px) scale(${s})`;
  };

  const zoomAt = (ns: number, cx: number, cy: number) => {
    const st = stateRef.current;
    const clamped = clamp(ns, 1, 5);
    const rx = cx - window.innerWidth / 2;
    const ry = cy - window.innerHeight / 2;
    st.x = rx - ((rx - st.x) * clamped) / st.s;
    st.y = ry - ((ry - st.y) * clamped) / st.s;
    st.s = clamped;
    if (st.s === 1) {
      st.x = 0;
      st.y = 0;
    }
    apply();
  };

  useEffect(() => {
    document.body.classList.toggle("zopen", isOpen);
    if (isOpen) {
      stateRef.current = { s: 1, x: 0, y: 0 };
      apply();
      force((n) => n + 1);
    }
    return () => document.body.classList.remove("zopen");
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <div
      id="zoom"
      role="dialog"
      aria-modal="true"
      aria-label="Zoomed photo"
      aria-hidden={!isOpen}
      onWheel={(e) => {
        e.preventDefault();
        zoomAt(
          stateRef.current.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18),
          e.clientX,
          e.clientY
        );
      }}
    >
      <div
        id="zstage"
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          ptsRef.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (ptsRef.current.size === 2) {
            const [a, b] = Array.from(ptsRef.current.values());
            pinchRef.current = {
              d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
              s0: stateRef.current.s,
            };
          }
        }}
        onPointerMove={(e) => {
          if (!ptsRef.current.has(e.pointerId)) return;
          const prev = ptsRef.current.get(e.pointerId)!;
          ptsRef.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (ptsRef.current.size === 1 && stateRef.current.s > 1) {
            stateRef.current.x += e.clientX - prev[0];
            stateRef.current.y += e.clientY - prev[1];
            apply();
          } else if (ptsRef.current.size === 2) {
            const [a, b] = Array.from(ptsRef.current.values());
            const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
            zoomAt(
              (pinchRef.current.s0 * dist) / pinchRef.current.d0,
              (a[0] + b[0]) / 2,
              (a[1] + b[1]) / 2
            );
          }
        }}
        onPointerUp={(e) => ptsRef.current.delete(e.pointerId)}
        onPointerCancel={(e) => ptsRef.current.delete(e.pointerId)}
        onDoubleClick={(e) =>
          zoomAt(stateRef.current.s > 1 ? 1 : 2.6, e.clientX, e.clientY)
        }
      >
        <img id="zimg" ref={imgRef} src={src} alt={alt} draggable={false} />
      </div>
      <button
        type="button"
        className="zx"
        onClick={onClose}
        aria-label="Close zoom"
      >
        &times;
      </button>
      <div className="zc">
        <button
          type="button"
          onClick={() =>
            zoomAt(
              stateRef.current.s / 1.5,
              window.innerWidth / 2,
              window.innerHeight / 2
            )
          }
          aria-label="Zoom out"
        >
          &minus;
        </button>
        <button
          type="button"
          onClick={() =>
            zoomAt(
              stateRef.current.s * 1.5,
              window.innerWidth / 2,
              window.innerHeight / 2
            )
          }
          aria-label="Zoom in"
        >
          +
        </button>
      </div>
    </div>
  );
}
