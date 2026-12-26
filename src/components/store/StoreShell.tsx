"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageCircle, ShoppingCart } from "lucide-react";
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
  const [mobMenuOpen, setMobMenuOpen] = useState(false);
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

  // Silky-smooth GPU-only cursor halo (keeps instant native pointer, 0% idle CPU)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let px = -1e4;
    let py = -1e4;
    let kx = 0;
    let ky = 0;
    let targetScale = 1;
    let currentScale = 1;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      if (px <= -9e3 || !curRef.current) return;
      kx += (px - kx) * 0.38;
      ky += (py - ky) * 0.38;
      currentScale += (targetScale - currentScale) * 0.28;
      curRef.current.style.transform = `translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0) scale(${currentScale.toFixed(3)})`;
      if (
        Math.abs(px - kx) >= 0.25 ||
        Math.abs(py - ky) >= 0.25 ||
        Math.abs(targetScale - currentScale) >= 0.01
      ) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX;
      py = e.clientY;
      const cur = curRef.current;
      if (!cur) return;
      if (!kx && !ky) {
        kx = px;
        ky = py;
      }
      cur.style.opacity = "1";
      const target = e.target as HTMLElement | null;
      const hot = target?.closest?.("[data-cur]") as HTMLElement | null;
      const isLink = !hot && Boolean(target?.closest?.("a,button,[data-act],.rv"));
      const label = hot?.dataset.cur || "";
      targetScale = hot ? 2.05 : isLink ? 1.45 : 1;
      cur.classList.toggle("big", Boolean(hot));
      cur.classList.toggle("link", isLink);
      const span = cur.firstElementChild;
      if (span && span.textContent !== label) span.textContent = label;
      cur.classList.toggle("off", Boolean(target?.closest?.("input,textarea,select")));
      scheduleTick();
    };
    const onDown = () => {
      targetScale = Math.max(0.85, targetScale * 0.88);
      scheduleTick();
    };
    const onUp = () => {
      if (curRef.current?.classList.contains("big")) targetScale = 2.05;
      else if (curRef.current?.classList.contains("link")) targetScale = 1.45;
      else targetScale = 1;
      scheduleTick();
    };
    const onLeave = () => {
      if (curRef.current) curRef.current.style.opacity = "0";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // Escape closes drawers/modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isOpen) closeCart();
        if (careerOpen) setCareerOpen(false);
        if (mobMenuOpen) setMobMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, careerOpen, mobMenuOpen, closeCart]);

  useEffect(() => {
    setMobMenuOpen(false);
  }, [pathname]);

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
          <Link
            href="/shop"
            className={pathname === "/shop" || pathname.startsWith("/category") ? "active" : ""}
          >
            Shop
          </Link>
          <Link href="/#reviews">Reviews</Link>
          <Link href="/#story">Our Story</Link>
          <Link
            href="/track-order"
            className={pathname.startsWith("/track-order") ? "active" : ""}
          >
            Track
          </Link>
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
        <div className="hdr-actions">
          <button
            className="bag"
            id="bagBtn"
            type="button"
            onClick={openCart}
            aria-label="Open shopping cart"
          >
            <ShoppingCart size={15} aria-hidden="true" />
            <span className="bag-lbl">Cart</span>
            <span className="cart-cnt" id="n">{count}</span>
          </button>
          <button
            className={`mob-menu-btn ${mobMenuOpen ? "open" : ""}`}
            type="button"
            aria-label={mobMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobMenuOpen}
            onClick={() => setMobMenuOpen((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div
        className={`mob-nav-ov ${mobMenuOpen ? "open" : ""}`}
        onClick={() => setMobMenuOpen(false)}
        aria-hidden="true"
      />
      <nav
        className={`mob-nav ${mobMenuOpen ? "open" : ""}`}
        aria-label="Mobile Navigation"
        aria-hidden={!mobMenuOpen}
      >
        <Link href="/" onClick={() => setMobMenuOpen(false)}>Home</Link>
        <Link href="/shop" onClick={() => setMobMenuOpen(false)}>Shop Collection</Link>
        <Link href="/track-order" onClick={() => setMobMenuOpen(false)}>Track Order</Link>
        <Link href="/#eid" onClick={() => setMobMenuOpen(false)}>Eid-ul-Fitr 2027</Link>
        <Link href="/#reviews" onClick={() => setMobMenuOpen(false)}>Reviews</Link>
        <Link href="/#story" onClick={() => setMobMenuOpen(false)}>Our Story</Link>
        <a
          className="mob-nav-wa"
          href={`https://wa.me/${settings.contact.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setMobMenuOpen(false)}
        >
          WhatsApp Support · {settings.contact.phone}
        </a>
      </nav>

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
          {settings.contact.facebookUrl && (
            <a
              href={settings.contact.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Facebook
            </a>
          )}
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
        aria-label="Shopping cart"
        aria-hidden={!isOpen}
      >
        <div className="ch">
          <div className="chl">
            <ShoppingCart size={20} aria-hidden="true" style={{ color: "var(--gold)" }} />
            <h3>Your Cart</h3>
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
              <p>Your cart is empty.</p>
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

      {/* Floating WhatsApp Support */}
      {settings.contact.whatsapp && (
        <a
          className={`wa-fab${pathname.startsWith("/product/") ? " on-pdp" : ""}`}
          href={`https://wa.me/${settings.contact.whatsapp}?text=${encodeURIComponent(
            "Assalamu Alaikum NAQSH, I need help with an order or product."
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with NAQSH on WhatsApp"
        >
          <MessageCircle size={19} aria-hidden="true" />
          <span className="wa-fab-lbl">WhatsApp</span>
        </a>
      )}
    </div>
  );
}
