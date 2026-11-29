// PLAY TO PAY: the free Bale box (and the optional Tunga add-on) as one WooCommerce order, so it ships via WareIQ
// like every other order. Key "Tunga Play to Pay (server)" in WOO_* env (never sent to phones).
//   1. claim  -> order ON-HOLD with Bale at ₹0 (WareIQ doesn't ship on-hold), so Tunga can still join the parcel
//   2. answer -> + Tunga ₹price as cash on delivery, or nothing; then PROCESSING (ships)
//   3. no answer in 30 min -> released as PROCESSING with the Bale only (see releaseStale)
const URL_ = process.env.WOO_URL?.replace(/\/+$/, "");
const KEY = process.env.WOO_CONSUMER_KEY;
const SECRET = process.env.WOO_CONSUMER_SECRET;
export const wooConfigured = () => Boolean(URL_ && KEY && SECRET);

async function woo<T>(path: string, method: "GET" | "POST" | "PUT", body?: unknown): Promise<T> {
  if (!wooConfigured()) throw new Error("WooCommerce is not configured");
  const res = await fetch(`${URL_}/wp-json/wc/v3${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${KEY}:${SECRET}`).toString("base64")}` },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Woo ${method} ${path} ${res.status}: ${(json as { message?: string }).message ?? ""}`);
  return json as T;
}

export interface Address { name: string; phone: string; address: string; pin: string; city: string; state: string }
type Order = { id: number; number: string; status: string };

/** Indian state name -> WooCommerce state code (only what postalpincode.in returns) */
const STATES: Record<string, string> = {
  "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", Assam: "AS", Bihar: "BR", Chhattisgarh: "CT", Goa: "GA", Gujarat: "GJ",
  Haryana: "HR", "Himachal Pradesh": "HP", Jharkhand: "JH", Karnataka: "KA", Kerala: "KL", "Madhya Pradesh": "MP",
  Maharashtra: "MH", Manipur: "MN", Meghalaya: "ML", Mizoram: "MZ", Nagaland: "NL", Odisha: "OR", Punjab: "PB",
  Rajasthan: "RJ", Sikkim: "SK", "Tamil Nadu": "TN", Telangana: "TG", Tripura: "TR", "Uttar Pradesh": "UP",
  Uttarakhand: "UK", "West Bengal": "WB", "Andaman and Nicobar Islands": "AN", Chandigarh: "CH",
  "Dadra and Nagar Haveli and Daman and Diu": "DH", Delhi: "DL", "Jammu and Kashmir": "JK", Ladakh: "LA",
  Lakshadweep: "LD", Puducherry: "PY",
};

export async function createGiftOrder(a: Address, email: string, redemptionId: number, giftProductId: number, held: string[] = []): Promise<Order> {
  const [first, ...rest] = a.name.trim().split(/\s+/);
  const addr = {
    first_name: first, last_name: rest.join(" "), address_1: a.address, city: a.city, state: STATES[a.state] ?? a.state,
    postcode: a.pin, country: "IN", phone: a.phone,
  };
  const order = await woo<Order>("/orders", "POST", {
    status: "on-hold",
    payment_method: "", payment_method_title: "Play to Pay (free)",
    set_paid: false,
    billing: { ...addr, email }, shipping: addr,
    line_items: [{ product_id: giftProductId, quantity: 1, subtotal: "0", total: "0" }],
    customer_note: "Play to Pay: free Bale box (won online).",
    meta_data: [{ key: "_pp_redemption_id", value: String(redemptionId) }, { key: "_pp_source", value: "play_to_pay" },
      ...(held.length ? [{ key: "_pp_held", value: held.join("; ") }] : [])],
  });
  if (held.length) {
    // a private note on the order: why it waits, and how to let it go
    await woo(`/orders/${order.id}/notes`, "POST", {
      note: `HELD by the Play to Pay fraud checks: ${held.join("; ")}. To approve, set this order to Processing; to refuse, Cancelled.`,
    }).catch((e) => console.error("held note", order.id, e));
  }
  return order;
}

/** the thank-you offer: + Tunga in the same parcel as cash on delivery, then the order ships (a held order stays
 *  on-hold for the owner's OK) */
export async function addOfferAndRelease(orderId: number, productId: number, price: number, hold = false): Promise<Order> {
  return woo<Order>(`/orders/${orderId}`, "PUT", {
    line_items: [{ product_id: productId, quantity: 1, subtotal: String(price), total: String(price) }],
    payment_method: "cod", payment_method_title: "Cash on delivery",
    status: hold ? "on-hold" : "processing",
    meta_data: [{ key: "_pp_offer", value: "tunga" }],
  });
}

/** no add-on: the free Bale ships alone (a held order stays on-hold for the owner's OK) */
export async function release(orderId: number, why: "none" | "timeout", hold = false): Promise<Order> {
  return woo<Order>(`/orders/${orderId}`, "PUT", { ...(hold ? {} : { status: "processing" }), meta_data: [{ key: "_pp_offer", value: why }] });
}

/** PIN -> city + state (India Post open API; the website checkout uses the same) */
export async function lookupPin(pin: string): Promise<{ city: string; state: string } | null> {
  if (!/^[1-9]\d{5}$/.test(pin)) return null;
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { cache: "force-cache" });
    const d = (await res.json()) as { Status: string; PostOffice?: { District: string; State: string }[] }[];
    const po = d?.[0]?.Status === "Success" ? d[0].PostOffice?.[0] : undefined;
    return po ? { city: po.District, state: po.State } : null;
  } catch { return null; }
}
