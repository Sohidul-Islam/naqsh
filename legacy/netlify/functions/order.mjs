// NAQSH order endpoint (Netlify Function). Receives the order from the checkout page and
// sends it to your Telegram (phone push notification). Secrets live in Netlify environment variables:
//   TELEGRAM_BOT_TOKEN   token from @BotFather
//   TELEGRAM_CHAT_ID     your chat id (several ids may be separated by commas)
//   ALLOWED_ORIGIN       optional, e.g. https://yourdomain.com (rejects orders posted from other sites)

const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/;
const PAY = { cod: "Cash on Delivery", bkash: "bKash", nagad: "Nagad", rocket: "Rocket", upay: "Upay" };
const clean = (v, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const bdt = n => "\u09F3" + Number(n).toLocaleString("en-US");

export function buildMessage(o) {
  if (!o || typeof o !== "object") return { error: "Bad request" };
  const name = clean(o.name, 80), phone = clean(o.phone, 20), address = clean(o.address, 300), note = clean(o.note, 200);
  const pay = clean(o.pay, 10), area = o.area === "dhaka" ? "Inside Dhaka" : o.area === "out" ? "Outside Dhaka" : "";
  if (name.length < 2 || !PHONE.test(phone.replace(/[\s-]/g, "")) || address.length < 8 || !area || !PAY[pay]) return { error: "Missing or invalid details" };
  if (!/^NQ\d{6}-\d{4}$/.test(clean(o.id, 20))) return { error: "Bad order id" };
  const sender = clean(o.sender, 20), trx = clean(o.trx, 20).toUpperCase();
  if (pay !== "cod" && (!PHONE.test(sender.replace(/[\s-]/g, "")) || !/^[A-Z0-9]{6,20}$/.test(trx))) return { error: "Payment details missing" };
  if (!Array.isArray(o.lines) || o.lines.length < 1 || o.lines.length > 20) return { error: "No items" };
  let sub = 0;
  const lines = o.lines.map(l => {
    const qty = Math.trunc(Number(l.qty)), price = Number(l.price);
    if (!(qty >= 1 && qty <= 20) || !(price >= 0 && price <= 200000)) throw new Error("Bad item");
    sub += qty * price;
    return `\u2022 ${clean(l.name, 60)} (${clean(l.size, 6)}) \u00D7 ${qty} = ${bdt(qty * price)}`;
  });
  const delivery = Number(o.delivery), total = sub + delivery;
  if (!(delivery >= 0 && delivery <= 1000)) return { error: "Bad delivery fee" };
  const warn = Number(o.total) !== total ? `\n\u26A0\uFE0F Total mismatch: customer page said ${bdt(o.total)}, items add up to ${bdt(total)}` : "";
  const payLine = pay === "cod"
    ? `\uD83D\uDCB5 Cash on Delivery: collect ${bdt(total)}`
    : `\uD83D\uDCB3 ${PAY[pay]}: paid from ${sender}, TrxID ${trx}\n   \u27A1\uFE0F Check this payment in your ${PAY[pay]} app (${bdt(total)})`;
  const text = [`\uD83D\uDECD NEW ORDER ${o.id}`, `\uD83D\uDC64 ${name}, ${phone}`, `\uD83D\uDCCD ${address} (${area})`, "", ...lines,
    `Subtotal ${bdt(sub)} + Delivery ${bdt(delivery)}`, `\uD83D\uDCB0 TOTAL ${bdt(total)}`, payLine, note ? `\uD83D\uDCDD ${note}` : null, warn || null].filter(x => x != null).join("\n");
  return { text, id: clean(o.id, 20) };
}

export async function notify(text, env) {
  const token = env.TELEGRAM_BOT_TOKEN, ids = String(env.TELEGRAM_CHAT_ID || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!token || !ids.length) throw new Error("Telegram is not configured");
  const results = await Promise.all(ids.map(chat_id => fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id, text, disable_web_page_preview: true })
  }).then(r => r.ok).catch(() => false)));
  if (!results.some(Boolean)) throw new Error("Telegram rejected the message");
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  const env = globalThis.process?.env || {};
  const allowed = env.ALLOWED_ORIGIN, origin = req.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json({ ok: false, error: "Forbidden" }, 403);
  const raw = await req.text();
  if (raw.length > 20000) return json({ ok: false, error: "Too large" }, 413);
  let built;
  try { built = buildMessage(JSON.parse(raw)); } catch { return json({ ok: false, error: "Bad request" }, 400); }
  if (built.error) return json({ ok: false, error: built.error }, 400);
  try { await notify(built.text, env); } catch (e) { return json({ ok: false, error: String(e.message || e) }, 502); }
  return json({ ok: true, id: built.id });
};

export const config = { path: "/api/order" };
