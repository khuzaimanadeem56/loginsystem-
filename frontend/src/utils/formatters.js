/**
 * Shared formatting & pricing helpers used consistently across the entire portal.
 * - Currency: "Rs 400,000" (PKR with thousands separator, no inconsistent RS./Rs.)
 * - Dates: "DD/MM/YYYY" (Pakistan standard format)
 * - Pricing: single source of truth for original price vs discounted sale price
 */

export function formatPKR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "Rs 0";
  return `Rs ${Math.round(num).toLocaleString("en-US")}`;
}

export function formatDatePK(dateInput) {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimePK(dateInput) {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const datePart = formatDatePK(d);
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${datePart}, ${hh}:${min}`;
}

export function formatOrderId(order) {
  if (!order) return "ORD-0000";
  if (order.orderNumber) return order.orderNumber;
  const year = order.date
    ? new Date(order.date).getFullYear()
    : new Date().getFullYear();
  const tail = String(order._id || order.transactionId || "0000")
    .slice(-4)
    .toUpperCase();
  return `ORD-${Number.isFinite(year) ? year : new Date().getFullYear()}-${tail}`;
}

/**
 * Single source of truth for product pricing across Products, Product Detail, Cart, Checkout, and Admin.
 * In MongoDB Inventory schema:
 *  - `sale` stores the base/original price
 *  - `discount` stores discount percentage (0-100)
 */
export function getProductPricing(product) {
  const originalPrice =
    Number(product?.originalPrice ?? product?.sale ?? product?.price ?? 0) || 0;
  const discountPercent = Math.min(
    100,
    Math.max(0, Number(product?.discount || 0) || 0)
  );
  const hasDiscount = discountPercent > 0 && originalPrice > 0;
  const salePrice = hasDiscount
    ? Math.round(originalPrice * (1 - discountPercent / 100))
    : originalPrice;
  const savings = Math.max(0, originalPrice - salePrice);

  return {
    originalPrice,
    salePrice,
    discountPercent,
    hasDiscount,
    savings,
  };
}
