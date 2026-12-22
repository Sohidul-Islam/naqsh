"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatTaka } from "@/lib/format";
import type { StorefrontSettings } from "@/lib/types";
import { BagIcon, BrandSvgDefs, Ornament } from "./BrandSvgs";
import { useCart } from "./CartProvider";

export function StoreShell({
  settings,
  children,
}: {
  settings: StorefrontSettings;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isCheckout = pathname === "/checkout";
  const isHome = pathname === "/";
  const { items, count, total, isOpen, openCart, closeCart, stepQty, removeItem } = useCart();

  const [headerHidden, setHeaderHidden] = useState(false);
  const [careerOpen, setCareerOpen] = useState(false);
  const [careerStatus, setCareerStatus] = useState("");
  const [introState, setIntroState] = useState<"show" | "done" | "gone">("gone");
  const progRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);

  // Intro splash once per session on homepage
  useEffect(() => {
    if (!isHome) {
      setIntroState("gone");
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem("naqsh.intro") === "1";
    } catch {
      seen = false;
    }
    if (seen || reduced) {
      setIntroState("gone");
      return;
    }
    setIntroState("show");
    document.documentElement.classList.add("intro");
    const t1 = window.setTimeout(() => {
      setIntroState("done");
      document.documentElement.classList.remove("intro");
      try {
        sessionStorage.setItem("naqsh.intro", "1");
      } catch {
        // ignore
      }
    }, 1800);
    const t2 = window.setTimeout(() => setIntroState("gone"), 2700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      document.documentElement.classList.remove("intro");
    };
  }, [isHome]);

  // Body classes for cart/career/checkout
  useEffect(() => {
    document.body.classList.toggle("open", isOpen);
  }, [isOpen]);

  useEffect(() => {
    document.body.classList.toggle("copen", careerOpen);
  }, [careerOpen]);

  useEffect(() => {
    document.body.classList.toggle("ckv", isCheckout);
    return () => document.body.classList.remove("ckv");
  }, [isCheckout]);

  // Header hide on scroll + scroll progress hairline (rAF-throttled)
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (isCheckout || y < 120 || y < lastY - 6) setHeaderHidden(false);
        else if (y > lastY + 6) setHeaderHidden(true);
        lastY = y;

        if (progRef.current) {
          const h = document.documentElement.scrollHeight - window.innerHeight;
          progRef.current.style.transform = `scaleX(${h > 0 ? Math.min(1, y / h).toFixed(4) : 0})`;
        }
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isCheckout]);

  // Custom luxury cursor & magnetic button hover (on-demand rAF, 0% idle CPU)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let px = -1e4;
    let py = -1e4;
    let kx = 0;
    let ky = 0;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      if (px <= -9e3 || !curRef.current) return;
      kx += (px - kx) * 0.2;
      ky += (py - ky) * 0.2;
      curRef.current.style.transform = `translate3d(${kx}px,${ky}px,0)`;
      if (Math.abs(px - kx) >= 0.2 || Math.abs(py - ky) >= 0.2) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const mouse = e.pointerType === "mouse";
      if (!mouse) return;
      px = e.clientX;
      py = e.clientY;
      document.documentElement.classList.add("has-cur");
      const cur = curRef.current;
      const dot = dotRef.current;
      if (cur && dot) {
        cur.style.opacity = "1";
        dot.style.opacity = "1";
        dot.style.transform = `translate3d(${px}px,${py}px,0)`;
        if (!kx && !ky) {
          kx = px;
          ky = py;
        }
        const target = e.target as HTMLElement | null;
        const hot = target?.closest?.("[data-cur]") as HTMLElement | null;
        const label = hot?.dataset.cur || "";
        cur.classList.toggle("big", Boolean(hot));
        cur.classList.toggle(
          "link",
          !hot && Boolean(target?.closest?.("a,button,[data-act],.rv"))
        );
        const span = cur.firstElementChild;
        if (span && span.textContent !== label) span.textContent = label;
        cur.classList.toggle("off", Boolean(target?.closest?.("input,textarea,select")));
      }
      const b = (e.target as HTMLElement | null)?.closest?.(".btn") as HTMLElement | null;
      if (b) {
        const r = b.getBoundingClientRect();
        b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.26).toFixed(1)}px`;
      }
      scheduleTick();
    };
    const onOut = (e: PointerEvent) => {
      const b = (e.target as HTMLElement | null)?.closest?.(".btn") as HTMLElement | null;
      if (b && !b.contains(e.relatedTarget as Node | null)) b.style.translate = "";
    };
    const onDown = () => curRef.current?.classList.add("down");
    const onUp = () => curRef.current?.classList.remove("down");
    const onLeave = () => {
      if (curRef.current) curRef.current.style.opacity = "0";
      if (dotRef.current) dotRef.current.style.opacity = "0";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.documentElement.classList.remove("has-cur");
    };
  }, []);

  // Escape closes drawers/modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isOpen) closeCart();
        if (careerOpen) setCareerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, careerOpen, closeCart]);

  const handleCareerSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const g = (k: string) => String(f.get(k) || "").trim();
    if (g("website")) return;
    const name = g("name");
    const phone = g("phone");
    const email = g("email");
    const role = g("role");
    const exp = g("exp");
    const link = g("link");
    const msg = g("msg");

    if (
      name.length < 2 ||
      phone.replace(/\D/g, "").length < 10 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      role.length < 2 ||
      (link && !/^https:\/\//i.test(link))
    ) {
      setCareerStatus("Please check all required fields (CV link must start with https://).");
      return;
    }

    const body = [
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Email: ${email}`,
      `Role: ${role}`,
      `Experience: ${exp}`,
      link && `CV link: ${link}`,
      msg && `\n${msg}`,
      "\nCV attached: please attach your CV file to this email.",
    ]
      .filter(Boolean)
      .join("\n");

    window.location.href = `mailto:${settings.contact.careerEmail}?subject=${encodeURIComponent(
      "Career application: " + role
    )}&body=${encodeURIComponent(body)}`;
    setCareerStatus(
      "Your email app should open with your details filled in. Please attach your CV and press send."
    );
  };

  return (
    <div className="store-wrap">
      {introState !== "gone" && (
        <div
          id="intro"
          className={introState === "done" ? "done" : ""}
          aria-hidden="true"
        >
          <svg className="lm" viewBox="0 0 87 82" aria-hidden="true">
            <use href="#mono" />
          </svg>
          <svg className="lw" viewBox="0 0 610 166" aria-hidden="true">
            <use href="#wm" />
          </svg>
        </div>
      )}

      <BrandSvgDefs />

      <a className="skip" href="#top">
        Skip to content
      </a>
      <div className="cur" id="cur" ref={curRef} aria-hidden="true">
        <span className="cl" />
      </div>
      <div className="cdot" id="cdot" ref={dotRef} aria-hidden="true" />
      <div id="prog" ref={progRef} aria-hidden="true" />

      <header className={headerHidden ? "hide" : ""}>
        <Link className="logo" href="/" aria-label="NAQSH home">
          <svg className="lm" viewBox="0 0 87 82" aria-hidden="true">
            <use href="#mono" />
          </svg>
          <svg className="lw" viewBox="0 0 610 166" aria-hidden="true">
            <use href="#wm" />
          </svg>
        </Link>
        <nav className="pill" aria-label="Main">
          <Link href="/#eid">Eid-ul-Fitr</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/#reviews">Reviews</Link>
          <Link href="/#story">Our Story</Link>
          <Link href="/track-order">Track</Link>
        </nav>
        <span className="sec">
          <svg
            width="14"
            height="16"
            viewBox="0 0 14 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <rect x="1.5" y="7" width="11" height="8" rx="1.5" />
            <path d="M4 7V5a3 3 0 016 0v2" />
          </svg>
          Secure checkout
        </span>
        <button
          className="bag"
          id="bagBtn"
          type="button"
          onClick={openCart}
          aria-label="Open shopping bag"
        >
          Bag (<span id="n">{count}</span>)
        </button>
      </header>

      <main id="top">{children}</main>

      <footer>
        <div className="flogo">
          <svg className="lm" viewBox="0 0 87 82" aria-hidden="true">
            <use href="#mono" />
          </svg>
          <svg className="lw" viewBox="0 0 610 166" aria-hidden="true">
            <use href="#wm" />
          </svg>
        </div>
        <div className="fl">
          <Link href="/#eid">Eid-ul-Fitr</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/#reviews">Reviews</Link>
          <Link href="/#story">Our Story</Link>
          <Link href="/track-order">Track Order</Link>
          <button
            type="button"
            className="lnk"
            onClick={() => {
              setCareerStatus("");
              setCareerOpen(true);
            }}
          >
            Career
          </button>
          <Link href="/admin">Admin</Link>
          <a href="#top">Back to top</a>
        </div>
        <p className="ct">
          <a href={`tel:+88${settings.contact.phone}`}>
            Contact: {settings.contact.phone}
          </a>
          <a href={`mailto:${settings.contact.email}`}>
            Email us: {settings.contact.email}
          </a>
        </p>
        <p className="own">
          <span>{settings.contact.ownerName}</span>
        </p>
      </footer>

      {/* Careers Modal */}
      <div id="cov" onClick={() => setCareerOpen(false)} />
      <section
        id="career"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cr-t"
        aria-hidden={!careerOpen}
      >
        <button
          type="button"
          className="cx"
          onClick={() => setCareerOpen(false)}
          aria-label="Close"
        >
          &times;
        </button>
        <Ornament />
        <h2 id="cr-t">Careers at NAQSH</h2>
        <p className="l">
          Experienced in tailoring, fashion, sales, production or content? Send us
          your CV and we will get in touch when a role matches your experience.
        </p>
        <form id="cvf" onSubmit={handleCareerSubmit} noValidate>
          <div className="f2">
            <div className="fld">
              <label htmlFor="f-name">Full name</label>
              <input id="f-name" name="name" autoComplete="name" required />
            </div>
            <div className="fld">
              <label htmlFor="f-phone">Phone</label>
              <input
                id="f-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
              />
            </div>
          </div>
          <div className="f2">
            <div className="fld">
              <label htmlFor="f-email">Email</label>
              <input
                id="f-email"
                name="email"
                type="email"
                autoComplete="email"
                required
              />
            </div>
            <div className="fld">
              <label htmlFor="f-role">Role you are interested in</label>
              <input id="f-role" name="role" required />
            </div>
          </div>
          <div className="f2">
            <div className="fld">
              <label htmlFor="f-exp">Experience</label>
              <select id="f-exp" name="exp" defaultValue="3 to 5 years">
                <option>Less than 1 year</option>
                <option>1 to 3 years</option>
                <option>3 to 5 years</option>
                <option>5+ years</option>
              </select>
            </div>
            <div className="fld">
              <label htmlFor="f-link">CV link (optional)</label>
              <input
                id="f-link"
                name="link"
                type="url"
                inputMode="url"
                placeholder="https://"
              />
            </div>
          </div>
          <div className="fld">
            <label htmlFor="f-msg">A few words about your experience (optional)</label>
            <textarea id="f-msg" name="msg" rows={3} />
          </div>
          <div className="hp" aria-hidden="true">
            <label>
              Leave this empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <button className="btn" type="submit">
            Send my CV
          </button>
          <p id="cvs" role="status">
            {careerStatus}
          </p>
        </form>
      </section>

      {/* Slide-over Cart Drawer */}
      <div id="ov" onClick={closeCart} />
      <aside
        id="cart"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        aria-hidden={!isOpen}
      >
        <div className="ch">
          <div className="chl">
            <BagIcon />
            <h3>Your bag</h3>
          </div>
          <button id="x" type="button" onClick={closeCart}>
            Close
          </button>
        </div>
        <div id="ci">
          {items.length > 0 ? (
            items.map((item) => (
              <div className="it" key={item.key}>
                <img src={item.image || "/images/products/classic-green-std.jpg"} alt="" />
                <div>
                  <div>{item.name}</div>
                  <div className="zs">Size {item.size}</div>
                  <div className="q">
                    <button
                      type="button"
                      onClick={() => stepQty(item.key, -1)}
                      aria-label="Decrease quantity"
                    >
                      &minus;
                    </button>
                    <span>{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => stepQty(item.key, 1)}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="ra">
                  {formatTaka(item.price * item.qty)}
                  <br />
                  <button
                    type="button"
                    className="rm"
                    onClick={() => removeItem(item.key)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">
              <BagIcon />
              <p>Your bag is empty.</p>
              <p>Choose a Panjabi from the Eid Collection.</p>
            </div>
          )}
        </div>
        <div>
          <div className="tot">
            <span>Total (incl. VAT)</span>
            <b id="st">{formatTaka(total)}</b>
          </div>
          <button
            className="btn"
            id="co"
            type="button"
            style={{ width: "100%" }}
            disabled={items.length === 0}
            onClick={() => {
              closeCart();
              router.push("/checkout");
            }}
          >
            Checkout
          </button>
          <p id="msg" />
        </div>
      </aside>
    </div>
  );
}
