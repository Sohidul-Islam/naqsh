"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { PaymentMethod, ShippingArea } from "@/db/schema";
import {
  AREA_LABELS,
  PAYMENT_METHOD_BRAND_COLORS,
  PAYMENT_METHOD_LABELS,
  formatTaka,
  isValidBdPhone,
} from "@/lib/format";
import type { OrderDetailDTO, StorefrontSettings } from "@/lib/types";
import { BagIcon } from "./BrandSvgs";
import { useCart } from "./CartProvider";

interface CompletedOrder {
  order: OrderDetailDTO;
  telegramSent: boolean;
  whatsappUrl: string;
}

const CUST_STORAGE_KEY = "naqsh.cust.v1";

export function CheckoutClient({ settings }: { settings: StorefrontSettings }) {
  const { items, total, openCart, clearCart } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState<ShippingArea>("dhaka");
  const [note, setNote] = useState("");
  const [billingSameAsDelivery, setBillingSameAsDelivery] = useState(true);
  const [billingName, setBillingName] = useState("");
  const [billingPhone, setBillingPhone] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    message?: string;
  } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [pay, setPay] = useState<PaymentMethod>("cod");
  const [sender, setSender] = useState("");
  const [trx, setTrx] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<CompletedOrder | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUST_STORAGE_KEY) || "{}");
      if (saved.name) setName(String(saved.name));
      if (saved.phone) setPhone(String(saved.phone));
      if (saved.email) setEmail(String(saved.email));
      if (saved.address) setAddress(String(saved.address));
      if (saved.area === "out" || saved.area === "dhaka") setArea(saved.area);
    } catch {
      // ignore
    }
  }, []);

  const deliveryFee = area === "dhaka" ? settings.delivery.dhaka : settings.delivery.out;
  const couponDiscount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, total) : 0;
  const grandTotal = Math.max(0, total - couponDiscount) + deliveryFee;

  useEffect(() => {
    if (!appliedCoupon || total <= 0) return;
    let active = true;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: appliedCoupon.code, subtotal: total }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.ok && json.data?.valid) {
          setAppliedCoupon({
            code: json.data.coupon.code,
            discountAmount: json.data.discountAmount,
            message: json.data.message,
          });
          setCouponErr("");
        } else {
          setAppliedCoupon(null);
          setCouponMsg("");
          setCouponErr(json.error || "Coupon is no longer valid for this subtotal.");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponErr("Enter a coupon code.");
      return;
    }
    setCheckingCoupon(true);
    setCouponErr("");
    setCouponMsg("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: total }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.data?.valid) {
        setAppliedCoupon(null);
        setCouponErr(json.error || "Invalid coupon code.");
      } else {
        setAppliedCoupon({
          code: json.data.coupon.code,
          discountAmount: json.data.discountAmount,
          message: json.data.message,
        });
        setCouponMsg(json.data.message || `Coupon ${json.data.coupon.code} applied.`);
      }
    } catch {
      setCouponErr("Could not validate coupon. Try again.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMsg("");
    setCouponErr("");
  };

  const handleCopy = () => {
    if (pay === "cod") return;
    const num = settings.payment[pay];
    if (!num) return;
    navigator.clipboard?.writeText(num).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isValidBdPhone(phone)) {
      setError("Please enter a valid Bangladesh mobile number (01XXXXXXXXX).");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (address.trim().length < 8) {
      setError("Please enter your complete delivery address.");
      return;
    }
    if (!billingSameAsDelivery) {
      if (billingName.trim().length < 2) {
        setError("Please enter the billing full name.");
        return;
      }
      if (!isValidBdPhone(billingPhone)) {
        setError("Please enter a valid billing mobile number (01XXXXXXXXX).");
        return;
      }
      if (billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
        setError("Please enter a valid billing email address.");
        return;
      }
      if (billingAddress.trim().length < 8) {
        setError("Please enter the complete billing address.");
        return;
      }
    }
    if (pay !== "cod") {
      if (!isValidBdPhone(sender)) {
        setError("Enter the mobile number you paid from.");
        return;
      }
      if (!/^[A-Za-z0-9]{6,20}$/.test(trx.trim())) {
        setError("Enter a valid Transaction ID (6-20 letters/numbers).");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          area,
          note: note.trim(),
          couponCode: appliedCoupon?.code || "",
          billingSameAsDelivery,
          billingName: billingSameAsDelivery ? "" : billingName.trim(),
          billingPhone: billingSameAsDelivery ? "" : billingPhone.trim(),
          billingEmail: billingSameAsDelivery ? "" : billingEmail.trim(),
          billingAddress: billingSameAsDelivery ? "" : billingAddress.trim(),
          pay,
          sender: pay === "cod" ? "" : sender.trim(),
          trx: pay === "cod" ? "" : trx.trim().toUpperCase(),
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            size: i.size,
            color: i.color,
            qty: i.qty,
          })),
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: CompletedOrder;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Could not place your order. Please try again.");
        setSubmitting(false);
        return;
      }

      try {
        localStorage.setItem(
          CUST_STORAGE_KEY,
          JSON.stringify({ name, phone, email, address, area })
        );
      } catch {
        // ignore
      }

      setDone(json.data);
      clearCart();
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    const o = done.order;
    const lead =
      o.paymentMethod === "cod"
        ? `Your order is placed. Please keep ${formatTaka(o.totalAmount)} ready when it arrives.`
        : `We have your ${PAYMENT_METHOD_LABELS[o.paymentMethod]} payment details (TrxID ${o.payments[0]?.trxId || ""}). Your order is confirmed once we verify the payment.`;

    return (
      <article id="checkout">
        <div className="kdone">
          <div className="ok" aria-hidden="true">
            &#10003;
          </div>
          <p className="eyb">Order {o.orderNumber}</p>
          <h1 id="kdh">Thank you, {o.customerName.split(" ")[0]}</h1>
          <p className="lead">{lead}</p>

          {done.telegramSent ? (
            <p className="fine">
              Your order has reached us. Questions?{" "}
              <a href={`https://wa.me/${settings.contact.whatsapp}`}>WhatsApp us</a>
            </p>
          ) : (
            <div className="wa">
              <p>
                <b>Order saved!</b> You can also send your order summary on WhatsApp
                for faster confirmation.
              </p>
              <a
                className="btn gold"
                href={done.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Send order on WhatsApp
              </a>
            </div>
          )}

          <div className="kcard">
            <div className="kg">
              <div>
                <h3>Contact</h3>
                <p>
                  {o.customerName}
                  <br />
                  {o.customerPhone}
                </p>
              </div>
              <div>
                <h3>Delivery</h3>
                <p>
                  {o.shippingAddress}
                  <br />
                  {AREA_LABELS[o.shippingArea]}
                </p>
              </div>
              <div>
                <h3>Payment</h3>
                <p>
                  {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                  <br />
                  {formatTaka(o.totalAmount)}
                </p>
              </div>
              {o.billingAddress && (
                <div>
                  <h3>Billing</h3>
                  <p>
                    {o.billingName || o.customerName}
                    <br />
                    {o.billingPhone || o.customerPhone}
                    <br />
                    {o.billingAddress}
                  </p>
                </div>
              )}
            </div>

            {o.items.map((l) => (
              <div className="oi" key={l.id}>
                <div className="th">
                  <img
                    src={l.imageUrlSnapshot || "/images/products/classic-green-std.jpg"}
                    alt=""
                  />
                  <b>{l.quantity}</b>
                </div>
                <div className="on">
                  {l.productNameSnapshot}
                  <small>Size {l.sizeSnapshot}</small>
                </div>
                <div className="op">{formatTaka(l.lineTotal)}</div>
              </div>
            ))}

            <div className="ot">
              <div>
                <span>Subtotal</span>
                <span>{formatTaka(o.subtotal)}</span>
              </div>
              {o.couponDiscount > 0 && (
                <div style={{ color: "#34d399" }}>
                  <span>Coupon ({o.couponCode || "DISCOUNT"})</span>
                  <span>-{formatTaka(o.couponDiscount)}</span>
                </div>
              )}
              <div>
                <span>Delivery</span>
                <span>{formatTaka(o.shippingFee)}</span>
              </div>
              <div className="gt">
                <span>Total</span>
                <span>
                  <small>BDT</small>
                  <b>{formatTaka(o.totalAmount)}</b>
                </span>
              </div>
            </div>
          </div>

          <div className="acts">
            <Link
              className="btn gold"
              href={`/track-order?orderNumber=${encodeURIComponent(o.orderNumber)}&phone=${encodeURIComponent(o.customerPhone)}`}
            >
              Track order
            </Link>
            <Link className="btn" href="/shop">
              Continue shopping
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (items.length === 0) {
    return (
      <article id="checkout">
        <div className="ckempty">
          <BagIcon />
          <h1>Your bag is empty</h1>
          <p>Choose a Panjabi from the Eid Collection to begin.</p>
          <Link className="btn gold" href="/shop">
            Shop the collection
          </Link>
        </div>
      </article>
    );
  }

  const mfsMethods: Array<{ value: PaymentMethod; main: string; sub: string }> = [
    { value: "cod", main: "Cash on Delivery", sub: "Pay in cash when your order arrives" },
    { value: "bkash", main: "bKash", sub: "Mobile banking, Send Money" },
    { value: "nagad", main: "Nagad", sub: "Mobile banking, Send Money" },
    { value: "rocket", main: "Rocket", sub: "Mobile banking, Send Money" },
    { value: "upay", main: "Upay", sub: "Mobile banking, Send Money" },
  ];

  return (
    <article id="checkout" aria-label="Checkout">
      <Link className="back" href="/shop">
        &larr; Continue shopping
      </Link>
      <div className="ck">
        <form id="ckf" className="ckl" onSubmit={handleSubmit} noValidate>
          <h1>Checkout</h1>
          <p className="sub">No account needed. Pay on delivery or with mobile banking.</p>

          <section className="ks">
            <h2>Contact</h2>
            <div className="f2">
              <div className="fld">
                <label htmlFor="c-phone">Mobile number</label>
                <input
                  id="c-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <div className="fld">
                <label htmlFor="c-mail">Email (optional)</label>
                <input
                  id="c-mail"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="ks">
            <h2>Delivery</h2>
            <div className="fld">
              <label htmlFor="c-name">Full name</label>
              <input
                id="c-name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="fld">
              <label htmlFor="c-addr">Address (house, road, area, district)</label>
              <textarea
                id="c-addr"
                name="address"
                rows={2}
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>
            <div className="opt" role="radiogroup" aria-label="Delivery area">
              <label>
                <input
                  type="radio"
                  name="area"
                  value="dhaka"
                  checked={area === "dhaka"}
                  onChange={() => setArea("dhaka")}
                />
                <span className="t">Inside Dhaka</span>
                <span className="pr2">{formatTaka(settings.delivery.dhaka)}</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="area"
                  value="out"
                  checked={area === "out"}
                  onChange={() => setArea("out")}
                />
                <span className="t">Outside Dhaka</span>
                <span className="pr2">{formatTaka(settings.delivery.out)}</span>
              </label>
            </div>
            <div className="fld">
              <label htmlFor="c-note">Order note (optional)</label>
              <input
                id="c-note"
                name="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </section>

          <section className="ks">
            <h2>Billing information</h2>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, fontSize: 14, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={billingSameAsDelivery}
                onChange={(e) => setBillingSameAsDelivery(e.target.checked)}
              />
              Same as delivery information
            </label>
            {!billingSameAsDelivery && (
              <>
                <div className="f2">
                  <div className="fld">
                    <label htmlFor="b-name">Billing full name</label>
                    <input
                      id="b-name"
                      value={billingName}
                      onChange={(e) => setBillingName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="fld">
                    <label htmlFor="b-phone">Billing mobile number</label>
                    <input
                      id="b-phone"
                      type="tel"
                      placeholder="01XXXXXXXXX"
                      value={billingPhone}
                      onChange={(e) => setBillingPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="fld">
                  <label htmlFor="b-mail">Billing email (optional)</label>
                  <input
                    id="b-mail"
                    type="email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                  />
                </div>
                <div className="fld">
                  <label htmlFor="b-addr">Billing address</label>
                  <textarea
                    id="b-addr"
                    rows={2}
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    required
                  />
                </div>
              </>
            )}
          </section>

          <section className="ks">
            <h2>Payment</h2>
            <p className="sub">All transactions are private and secure.</p>
            <div className="opt" id="payopt" role="radiogroup" aria-label="Payment method">
              {mfsMethods.map((m) => (
                <React.Fragment key={m.value}>
                  <label>
                    <input
                      type="radio"
                      name="pay"
                      value={m.value}
                      checked={pay === m.value}
                      onChange={() => setPay(m.value)}
                    />
                    <span className="t">
                      {m.main}
                      <small>{m.sub}</small>
                    </span>
                    {PAYMENT_METHOD_BRAND_COLORS[m.value] && (
                      <i
                        className="mk"
                        style={{ color: PAYMENT_METHOD_BRAND_COLORS[m.value] }}
                      >
                        {PAYMENT_METHOD_LABELS[m.value]}
                      </i>
                    )}
                  </label>
                  {pay === m.value && m.value !== "cod" && (
                    <div className="pan" id="pan">
                      <ol>
                        <li>
                          Open the <b>{PAYMENT_METHOD_LABELS[m.value]}</b> app and choose{" "}
                          <b>Send Money</b>.
                        </li>
                        <li>
                          Send <b>{formatTaka(grandTotal)}</b> to{" "}
                          <b className="num">{settings.payment[m.value]}</b>
                          <button type="button" className="cp" onClick={handleCopy}>
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </li>
                        <li>
                          Enter the details below so we can match your payment.
                        </li>
                      </ol>
                      <div className="f2">
                        <div className="fld">
                          <label htmlFor="c-snd">Number you paid from</label>
                          <input
                            id="c-snd"
                            name="sender"
                            type="tel"
                            inputMode="tel"
                            autoComplete="off"
                            value={sender}
                            onChange={(e) => setSender(e.target.value)}
                          />
                        </div>
                        <div className="fld">
                          <label htmlFor="c-trx">Transaction ID (TrxID)</label>
                          <input
                            id="c-trx"
                            name="trx"
                            autoComplete="off"
                            autoCapitalize="characters"
                            value={trx}
                            onChange={(e) => setTrx(e.target.value.toUpperCase())}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </section>

          <button className="btn gold pl" id="ckgo" type="submit" disabled={submitting}>
            {submitting
              ? "Placing your order..."
              : `${
                  pay === "cod"
                    ? "Place order"
                    : `Pay with ${PAYMENT_METHOD_LABELS[pay]} and place order`
                } \u00B7 ${formatTaka(grandTotal)}`}
          </button>
          <p id="ckst" role="status">
            {error}
          </p>
          <p className="fine">
            Need help? WhatsApp{" "}
            <a href={`https://wa.me/${settings.contact.whatsapp}`}>
              {settings.contact.phone}
            </a>
          </p>
        </form>

        <aside className="osw" aria-label="Order summary">
          <details className="osd" open>
            <summary>
              <span>Order summary</span>
              <b>{formatTaka(grandTotal)}</b>
            </summary>
            <div className="osum">
              {items.map((item) => (
                <div className="oi" key={item.key}>
                  <div className="th">
                    <img
                      src={item.image || "/images/products/classic-green-std.jpg"}
                      alt=""
                    />
                    <b>{item.qty}</b>
                  </div>
                  <div className="on">
                    {item.name}
                    <small>Size {item.size}</small>
                  </div>
                  <div className="op">{formatTaka(item.price * item.qty)}</div>
                </div>
              ))}
              <div style={{ margin: "14px 0", paddingTop: 12, borderTop: "1px solid var(--line)" }}>
                <label htmlFor="c-coupon" style={{ display: "block", fontSize: 12, opacity: 0.7, marginBottom: 6, textTransform: "uppercase", letterSpacing: ".1em" }}>
                  Coupon code
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    id="c-coupon"
                    placeholder="Enter code"
                    value={couponInput}
                    disabled={Boolean(appliedCoupon)}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    style={{ flex: 1, minWidth: 0, padding: "8px 12px", background: "rgba(255,255,255,.04)", border: "1px solid var(--line)", color: "inherit" }}
                  />
                  {appliedCoupon ? (
                    <button type="button" className="btn" onClick={handleRemoveCoupon}>
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn gold"
                      onClick={() => void handleApplyCoupon()}
                      disabled={checkingCoupon}
                    >
                      {checkingCoupon ? "..." : "Apply"}
                    </button>
                  )}
                </div>
                {couponErr && (
                  <p style={{ color: "#e6b3a4", fontSize: 12, marginTop: 6 }}>{couponErr}</p>
                )}
                {couponMsg && (
                  <p style={{ color: "#34d399", fontSize: 12, marginTop: 6 }}>{couponMsg}</p>
                )}
              </div>
              <div className="ot">
                <div>
                  <span>Subtotal</span>
                  <span>{formatTaka(total)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div style={{ color: "#34d399" }}>
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span>-{formatTaka(couponDiscount)}</span>
                  </div>
                )}
                <div>
                  <span>Delivery</span>
                  <span>{formatTaka(deliveryFee)}</span>
                </div>
                <div className="gt">
                  <span>Total</span>
                  <span>
                    <small>BDT</small>
                    <b>{formatTaka(grandTotal)}</b>
                  </span>
                </div>
              </div>
              <button type="button" className="lnk" onClick={openCart}>
                Edit bag
              </button>
            </div>
          </details>
        </aside>
      </div>
    </article>
  );
}
