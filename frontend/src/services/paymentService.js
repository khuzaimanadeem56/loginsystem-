/**
 * Dedicated Payment Service
 * ---------------------------------------------------------------------------
 * Currently configured in DEMO / TEST MODE (no real payment gateway active).
 * When real payment gateway credentials (Stripe, JazzCash, EasyPaisa) are
 * acquired in the future, ONLY this service module needs to be updated.
 *
 * Future Environment Variables (see .env.example):
 *  - VITE_PAYMENT_MODE ("demo" | "live")
 *  - VITE_STRIPE_PUBLISHABLE_KEY
 *  - VITE_JAZZCASH_MERCHANT_ID
 *  - VITE_EASYPAISA_STORE_ID
 */

import { getApiUrl } from "../config/api";
import { getProductPricing } from "../utils/formatters";
import { invalidateCache } from "../utils/apiCache";

export const PAYMENT_MODE = (
  import.meta.env.VITE_PAYMENT_MODE || "demo"
).toLowerCase();

export const IS_DEMO_PAYMENT = PAYMENT_MODE !== "live";

export const DEMO_NOTICE_TITLE = "DEMO / TEST MODE";
export const DEMO_NOTICE_TEXT =
  "This is a demo payment. No real money will be charged and no actual payment transaction is being processed.";

export const DEMO_PAYMENT_METHODS = [
  {
    id: "jazzcash",
    label: "JazzCash (Demo)",
    shortCode: "JC",
    desc: "Simulated Mobile Wallet",
    account: "0327-1744162 (Demo)",
    holder: "Khuzi Xcessories Demo",
  },
  {
    id: "easypaisa",
    label: "EasyPaisa (Demo)",
    shortCode: "EP",
    desc: "Simulated Mobile Wallet",
    account: "0317-1744162 (Demo)",
    holder: "Khuzi Xcessories Demo",
  },
  {
    id: "card",
    label: "Card Payment (Demo)",
    shortCode: "CARD",
    desc: "Simulated Card Checkout",
  },
  {
    id: "bank",
    label: "Bank Transfer (Demo)",
    shortCode: "BANK",
    desc: "Simulated Bank Transfer",
    account: "1632-3339-13233 (Demo)",
    holder: "Khuzi Xcessories Demo",
  },
];

/**
 * Generates a clean, readable DEMO transaction reference (never a raw timestamp).
 * Example: DEMO-JC-20261204-8F2A
 */
export function generateDemoTransactionId(method = "demo", userProvidedTid = "") {
  const cleanUserTid = String(userProvidedTid || "")
    .trim()
    .replace(/[^a-zA-Z0-9-_]/g, "")
    .toUpperCase();

  const methodObj = DEMO_PAYMENT_METHODS.find(
    (m) => m.id === String(method).toLowerCase()
  );
  const code = methodObj?.shortCode || "PAY";

  if (cleanUserTid) {
    return cleanUserTid.startsWith("DEMO-")
      ? cleanUserTid
      : `DEMO-${code}-${cleanUserTid}`;
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `DEMO-${code}-${y}${m}${d}-${rand}`;
}

/**
 * Determines whether an order was placed via Demo / Test mode.
 */
export function isDemoOrder(order) {
  if (!order) return true;
  if (order.isDemo === true) return true;
  const tid = String(order.transactionId || "").toUpperCase();
  const pm = String(order.paymentMethod || "").toLowerCase();
  if (tid.startsWith("DEMO-") || pm.includes("demo")) return true;
  if (["jazzcash", "easypaisa", "card", "bank transfer", "bank"].includes(pm)) {
    return true;
  }
  return order.isDemo !== false;
}

/**
 * Calculates effective unit price using the single shared pricing helper.
 */
export function getEffectiveUnitPrice(item) {
  return getProductPricing(item).salePrice;
}

/**
 * Processes a simulated DEMO order and persists it to MongoDB via /orders.
 * Keeps the demo flow smooth even if optional payment inputs are left empty.
 */
export async function processDemoPayment({
  items = [],
  user = null,
  address = "",
  paymentMethod = "jazzcash",
  customTid = "",
  shippingFee = 250,
}) {
  const methodInfo =
    DEMO_PAYMENT_METHODS.find((m) => m.id === paymentMethod) || {
      id: paymentMethod,
      label: `${paymentMethod} (Demo)`,
    };

  const transactionId = generateDemoTransactionId(paymentMethod, customTid);
  const createdOrders = [];
  let grandTotal = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const qty = Math.max(1, Number(it.quantity) || 1);
    const originalPrice = Number(it.originalPrice ?? it.sale ?? it.price ?? 0) || 0;
    const discountPercent = Number(it.discount || 0) || 0;
    const unitPrice = getEffectiveUnitPrice(it);
    const itemShipping = idx === 0 ? shippingFee : 0;
    const lineTotal = unitPrice * qty + itemShipping;
    grandTotal += lineTotal;

    const orderPayload = {
      userEmail: user?.email || "guest",
      userName: user?.name || "Guest",
      productName: it.name || "Product",
      productId: it._id || null,
      quantity: qty,
      unitPrice,
      originalPrice,
      discountPercent,
      shippingFee: itemShipping,
      totalAmount: lineTotal,
      paymentMethod: methodInfo.label,
      transactionId,
      isDemo: true,
      address: address.trim(),
      status: customTid && customTid.trim() ? "Demo Placed" : "Pending",
      date: new Date().toISOString(),
    };

    const res = await fetch(getApiUrl("/orders"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderPayload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || "Failed to place demo order.");
    }
    createdOrders.push(data.order || orderPayload);
  }

  const orderNumber =
    createdOrders[0]?.orderNumber || `ORD-${new Date().getFullYear()}-DEMO`;

  const receiptPayload = {
    items: items.map((it) => ({
      ...it,
      unitPrice: getEffectiveUnitPrice(it),
      originalPrice: Number(it.originalPrice ?? it.sale ?? it.price ?? 0) || 0,
      discount: Number(it.discount || 0) || 0,
      quantity: Math.max(1, Number(it.quantity) || 1),
    })),
    shippingFee: items.length ? shippingFee : 0,
    total: grandTotal,
    transactionId,
    orderNumber,
    paymentMethod: methodInfo.label,
    address: address.trim(),
    userName: user?.name || "Guest",
    userEmail: user?.email || "",
    isDemo: true,
    date: new Date().toISOString(),
  };

  try {
    sessionStorage.setItem("last_demo_order", JSON.stringify(receiptPayload));
  } catch {
    // Non-fatal
  }

  // Invalidate cached order lists so Order History & Admin Orders show the new order immediately
  invalidateCache("/orders");

  return receiptPayload;
}
