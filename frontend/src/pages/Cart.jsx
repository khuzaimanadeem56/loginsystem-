import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import DemoModeBanner from "../components/DemoModeBanner";
import {
  ShoppingCart,
  CreditCard,
  X,
  Trash2,
  Plus,
  Minus,
  MapPin,
  CheckCircle2,
  Wallet,
  Landmark,
  AlertCircle,
} from "lucide-react";
import { getImageUrl } from "../config/api";
import { getStoredUser } from "../utils/auth";
import {
  DEMO_PAYMENT_METHODS,
  processDemoPayment,
} from "../services/paymentService";
import { formatPKR, getProductPricing } from "../utils/formatters";

function Cart() {
  const [cart, setCart] = useState([]);
  const [address, setAddress] = useState("");
  const [addressError, setAddressError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [method, setMethod] = useState("jazzcash");
  const [tid, setTid] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem("cart")) || [];
      setCart(Array.isArray(c) ? c : []);
    } catch {
      setCart([]);
    }
    const savedUser = getStoredUser();
    if (savedUser?.address) setAddress(savedUser.address);
  }, []);

  const saveCart = (c) => {
    setCart(c);
    localStorage.setItem("cart", JSON.stringify(c));
  };

  const updateQty = (id, q) => {
    const next = cart.map((i) => (i._id === id ? { ...i, quantity: q } : i));
    saveCart(next);
  };

  const removeItem = (id) => {
    const next = cart.filter((i) => i._id !== id);
    saveCart(next);
  };

  const shippingFee = 250;
  const subtotal = cart.reduce(
    (s, it) => s + getProductPricing(it).salePrice * (it.quantity || 1),
    0
  );
  const total = subtotal + (cart.length ? shippingFee : 0);

  const openPayment = () => {
    setPaymentError("");
    if (!cart.length) {
      setAddressError("Your cart is empty. Add items before checking out.");
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setAddressError("Please enter your complete delivery address (at least 5 characters).");
      const inputEl = document.getElementById("cart-delivery-address");
      if (inputEl) {
        inputEl.focus();
        inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setAddressError("");
    setShowModal(true);
  };

  const handleDemoCheckout = async (selectedMethod) => {
    setLoading(true);
    setPaymentError("");
    try {
      const receipt = await processDemoPayment({
        items: cart,
        user: getStoredUser(),
        address,
        paymentMethod: selectedMethod,
        customTid: selectedMethod === "jazzcash" || selectedMethod === "easypaisa" || selectedMethod === "bank" ? tid : "",
        shippingFee,
      });

      localStorage.removeItem("cart");
      setCart([]);
      setShowModal(false);
      navigate("/success", { state: receipt });
    } catch (err) {
      console.error("Demo payment error:", err);
      setPaymentError(err?.message || "Unable to place demo order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getMethodIcon = (id) => {
    if (id === "jazzcash") return <Wallet className="text-red-500" size={20} />;
    if (id === "easypaisa") return <Wallet className="text-emerald-500" size={20} />;
    if (id === "bank") return <Landmark className="text-blue-400" size={20} />;
    return <CreditCard className="text-indigo-400" size={20} />;
  };

  const selectedMethodObj = DEMO_PAYMENT_METHODS.find((m) => m.id === method);

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712] text-slate-200">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={getStoredUser()} />

        <main className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-cyan-500/10 rounded-2xl">
                <ShoppingCart className="text-cyan-400" size={28} />
              </div>
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tighter">
                  My Cart
                </h2>
                <p className="text-gray-400 text-sm font-medium">
                  {cart.length} {cart.length === 1 ? "Premium item" : "Premium items"} in your tray
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Items List */}
              <div className="lg:col-span-2 space-y-4">
                {cart.length === 0 ? (
                  <div className="bg-[#111827]/50 border border-dashed border-gray-800 rounded-[2rem] p-12 text-center space-y-4">
                    <p className="text-gray-400 italic">
                      Your cart is empty. Time to fill it with some gear!
                    </p>
                    <button
                      onClick={() => navigate("/products")}
                      className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      Browse Marketplace
                    </button>
                  </div>
                ) : (
                  cart.map((it) => {
                    const { originalPrice: orig, discountPercent: disc, salePrice: unit } =
                      getProductPricing(it);
                    const qtyCount = it.quantity || 1;

                    return (
                      <motion.div
                        layout
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={it._id}
                        className="bg-[#111827] border border-gray-800/50 rounded-2xl sm:rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 group hover:border-gray-700 transition-all"
                      >
                        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-white/5 bg-black shrink-0">
                          <img
                            src={getImageUrl(it.image)}
                            alt={it.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="text-white font-bold text-lg truncate">{it.name}</h3>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <p className="text-cyan-400 font-mono text-sm font-bold">
                              {formatPKR(unit)}
                            </p>
                            {disc > 0 && (
                              <>
                                <span className="text-xs text-slate-500 line-through">
                                  {formatPKR(orig)}
                                </span>
                                <span className="text-[10px] font-black bg-rose-500/15 text-rose-400 px-2 py-0.5 rounded-md">
                                  -{disc}% OFF
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-4 mt-4">
                            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
                              <button
                                onClick={() => updateQty(it._id, Math.max(1, qtyCount - 1))}
                                className="p-1 hover:bg-gray-800 rounded-lg text-gray-400 transition-colors cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus size={16} />
                              </button>
                              <span className="w-8 text-center font-bold text-white text-sm">
                                {qtyCount}
                              </span>
                              <button
                                onClick={() => updateQty(it._id, qtyCount + 1)}
                                className="p-1 hover:bg-gray-800 rounded-lg text-gray-400 transition-colors cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus size={16} />
                              </button>
                            </div>
                            <button
                              onClick={() => removeItem(it._id)}
                              className="text-gray-400 hover:text-rose-500 transition-colors flex items-center gap-1 text-xs font-bold uppercase tracking-wider cursor-pointer"
                            >
                              <Trash2 size={14} /> Remove
                            </button>
                          </div>
                        </div>

                        <div className="text-right sm:block w-full sm:w-auto flex justify-between items-center sm:justify-end pt-3 sm:pt-0 border-t sm:border-t-0 border-white/5">
                          <span className="text-xs text-gray-500 sm:hidden">Item Total:</span>
                          <div className="text-white font-black text-lg sm:text-xl">
                            {formatPKR(unit * qtyCount)}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {/* Order Summary Sidebar */}
              {cart.length > 0 && (
                <div className="lg:col-span-1">
                  <div className="bg-[#111827] border border-gray-800 rounded-[2.5rem] p-6 sticky top-8">
                    <h3 className="text-white font-black text-xl mb-4 flex items-center gap-2">
                      Summary
                    </h3>

                    <DemoModeBanner compact className="mb-5" />

                    <div className="space-y-4 mb-6">
                      <div className="flex justify-between text-gray-400 text-sm font-medium">
                        <span>Subtotal</span>
                        <span className="text-white">{formatPKR(subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-gray-400 text-sm font-medium">
                        <span>Shipping Fee</span>
                        <span className="text-white font-mono">+ {formatPKR(shippingFee)}</span>
                      </div>
                      <div className="h-px bg-gradient-to-r from-transparent via-gray-800 to-transparent my-4" />
                      <div className="flex justify-between items-end">
                        <span className="text-gray-400 font-bold uppercase text-xs tracking-widest">
                          Grand Total
                        </span>
                        <span className="text-2xl font-black text-cyan-400 tracking-tighter">
                          {formatPKR(total)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 ml-1">
                          Delivery Address <span className="text-rose-400">*</span>
                        </label>
                        <div className="relative">
                          <MapPin
                            className={`absolute left-4 top-1/2 -translate-y-1/2 ${
                              addressError ? "text-rose-400" : "text-cyan-500"
                            }`}
                            size={18}
                          />
                          <input
                            id="cart-delivery-address"
                            value={address}
                            onChange={(e) => {
                              setAddress(e.target.value);
                              if (addressError) setAddressError("");
                            }}
                            placeholder="House #, Street, City"
                            className={`w-full bg-black/40 border rounded-2xl pl-12 pr-4 py-3.5 text-white text-sm outline-none transition-all ${
                              addressError
                                ? "border-rose-500 ring-1 ring-rose-500/30"
                                : "border-white/10 focus:border-cyan-500/60"
                            }`}
                          />
                        </div>
                        {addressError && (
                          <p className="mt-1.5 text-xs text-rose-400 font-semibold flex items-center gap-1.5">
                            <AlertCircle size={13} className="shrink-0" />
                            <span>{addressError}</span>
                          </p>
                        )}
                      </div>

                      <button
                        onClick={openPayment}
                        className="w-full py-4 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-black shadow-lg shadow-cyan-900/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        PROCEED TO DEMO CHECKOUT <CheckCircle2 size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Demo Payment Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto custom-scrollbar bg-[#0f172a] border border-white/10 rounded-3xl sm:rounded-[2.5rem] p-5 sm:p-8 shadow-2xl"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-cyan-500 to-emerald-500" />

              <button
                onClick={() => setShowModal(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
                aria-label="Close payment modal"
              >
                <X size={22} />
              </button>

              {/* Prominent DEMO / TEST MODE Banner */}
              <DemoModeBanner className="mb-5 mt-2" />

              <h3 className="text-xl sm:text-2xl font-black text-white mb-1">
                Demo Checkout (Test Mode)
              </h3>
              <p className="text-gray-400 text-xs sm:text-sm mb-6">
                Select any simulated payment method below. Details are optional in demo mode.
              </p>

              {paymentError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {DEMO_PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setMethod(pm.id)}
                    className={`p-3.5 rounded-2xl border flex items-center gap-3 transition-all text-left cursor-pointer ${
                      method === pm.id
                        ? "bg-cyan-500/10 border-cyan-500"
                        : "bg-black/40 border-white/5 hover:border-white/20"
                    }`}
                  >
                    <div className="p-2.5 bg-gray-900 rounded-xl shrink-0">
                      {getMethodIcon(pm.id)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-white font-bold text-sm truncate">{pm.label}</div>
                      <div className="text-gray-400 text-[10px] font-bold uppercase tracking-wider truncate">
                        {pm.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Dynamic Demo Payment Forms */}
              <AnimatePresence mode="wait">
                {method === "card" && (
                  <motion.div
                    key="card"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-3.5 bg-black/25 p-5 rounded-2xl border border-white/5"
                  >
                    <p className="text-[11px] text-amber-300 font-semibold">
                      Demo Card Simulation — Leave blank or enter test digits. No card will be charged.
                    </p>
                    <input
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="Demo Card Number (optional)"
                      className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white text-sm outline-none focus:border-cyan-500/50"
                    />
                    <div className="flex gap-3">
                      <input
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/YY (optional)"
                        className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white text-sm outline-none focus:border-cyan-500/50"
                      />
                      <input
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="CVV"
                        className="w-28 px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white text-sm outline-none focus:border-cyan-500/50"
                      />
                    </div>
                    <button
                      disabled={loading}
                      onClick={() => handleDemoCheckout("card")}
                      className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-widest text-xs transition-all shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      {loading ? "Placing Demo Order..." : `Place Demo Order — ${formatPKR(total)}`}
                    </button>
                  </motion.div>
                )}

                {(method === "jazzcash" || method === "easypaisa" || method === "bank") && (
                  <motion.div
                    key={method}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-3.5 bg-black/25 p-5 rounded-2xl border border-white/5"
                  >
                    <div className="flex items-start gap-3 p-3.5 bg-amber-500/5 border border-amber-500/20 rounded-xl">
                      <div className="text-amber-400 shrink-0 mt-0.5">
                        {getMethodIcon(method)}
                      </div>
                      <p className="text-xs text-gray-300 leading-relaxed">
                        <strong className="text-amber-300">Simulated {selectedMethodObj?.label}:</strong>{" "}
                        Demo total is <strong>{formatPKR(total)}</strong>. Reference account:{" "}
                        <span className="font-mono text-cyan-300">{selectedMethodObj?.account}</span>.
                        You may enter any test TID or leave it blank to auto-generate a demo reference.
                      </p>
                    </div>
                    <input
                      value={tid}
                      onChange={(e) => setTid(e.target.value)}
                      placeholder="Test Transaction ID (optional in Demo Mode)"
                      className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white text-sm outline-none focus:border-cyan-500/50"
                    />
                    <button
                      disabled={loading}
                      onClick={() => handleDemoCheckout(method)}
                      className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-widest text-xs transition-all cursor-pointer disabled:opacity-60"
                    >
                      {loading ? "Placing Demo Order..." : `Place Demo Order (Test Mode)`}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Cart;
