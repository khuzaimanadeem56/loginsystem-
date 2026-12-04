import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  ArrowLeft,
  Smartphone,
  Landmark,
  X,
  Copy,
  CreditCard,
  AlertCircle,
  AlertTriangle,
  Check,
} from "lucide-react";
import { useState, useEffect } from "react";
import { getImageUrl } from "../config/api";
import { getStoredUser } from "../utils/auth";
import DemoModeBanner from "../components/DemoModeBanner";
import { processDemoPayment } from "../services/paymentService";
import { formatPKR, getProductPricing } from "../utils/formatters";

function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { product, quantity = 1 } = location.state || {};

  const [userData, setUserData] = useState({ name: "", email: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [address, setAddress] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [tid, setTid] = useState("");
  const [loading, setLoading] = useState(false);

  const paymentDetails = {
    jazzcash: {
      title: "JazzCash (Demo)",
      account: "0327-1744162",
      holder: "Khuzi Xcessories Demo",
      color: "bg-[#F70000]",
      icon: <Smartphone size={28} />,
    },
    easypaisa: {
      title: "EasyPaisa (Demo)",
      account: "0317-1744162",
      holder: "Khuzi Xcessories Demo",
      color: "bg-[#1fb47e]",
      icon: <Smartphone size={28} />,
    },
    bank: {
      title: "Bank Transfer (Demo)",
      account: "1632-3339-13233",
      holder: "Khuzi Xcessories Demo",
      color: "bg-[#0033a0]",
      icon: <Landmark size={28} />,
    },
    card: {
      title: "Card Payment (Demo)",
      account: "DEMO-CARD-TEST",
      holder: "Khuzi Xcessories Demo",
      color: "bg-indigo-600",
      icon: <CreditCard size={28} />,
    },
  };

  useEffect(() => {
    const savedUser = getStoredUser();
    if (savedUser) {
      setUserData({ name: savedUser.name || "", email: savedUser.email || "" });
      if (savedUser.address) setAddress(savedUser.address);
    }
  }, []);

  useEffect(() => {
    if (!product) {
      const timer = setTimeout(() => navigate("/products", { replace: true }), 800);
      return () => clearTimeout(timer);
    }
  }, [product, navigate]);

  if (!product)
    return (
      <div className="h-screen bg-[#020617] flex flex-col items-center justify-center text-white gap-4 p-4">
        <p className="italic text-slate-400 text-sm">
          No checkout item selected. Redirecting to marketplace...
        </p>
        <button
          onClick={() => navigate("/products", { replace: true })}
          className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          Go to Marketplace
        </button>
      </div>
    );

  const shippingFee = 250;
  const { originalPrice, discountPercent: discount, salePrice: unitPrice } =
    getProductPricing(product);
  const subtotal = unitPrice * quantity;
  const total = subtotal + shippingFee;

  const validateFields = () => {
    const errs = {};
    if (!userData.name.trim()) errs.name = "Full name is required.";
    if (!userData.email.trim()) errs.email = "Email address is required.";
    if (!address.trim() || address.trim().length < 5) {
      errs.address = "Please enter your complete delivery address (at least 5 characters).";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openPaymentModal = (methodKey) => {
    if (!validateFields()) {
      const el = document.getElementById("checkout-address-input");
      if (el && (!address.trim() || address.trim().length < 5)) {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setSubmitError("");
    setSelectedMethod({ ...paymentDetails[methodKey], type: methodKey });
    setShowModal(true);
  };

  const handleConfirmOrder = async () => {
    if (!validateFields()) {
      setShowModal(false);
      return;
    }

    setLoading(true);
    setSubmitError("");
    try {
      const receipt = await processDemoPayment({
        items: [{ ...product, quantity }],
        user: getStoredUser() || userData,
        address,
        paymentMethod: selectedMethod.type,
        customTid: tid,
        shippingFee,
      });

      setShowModal(false);
      navigate("/success", { state: receipt });
    } catch (err) {
      console.error("Order Error:", err);
      setSubmitError(err?.message || "Failed to place demo order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-full bg-[#020617] text-slate-300 flex flex-col overflow-hidden font-sans">
      {/* Top Bar */}
      <div className="p-4 sm:p-6 border-b border-white/5 flex justify-between items-center bg-[#0f172a]/40 backdrop-blur-xl gap-3">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-all font-bold tracking-tighter uppercase text-xs cursor-pointer"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="flex items-center gap-2 bg-amber-500/15 px-3 sm:px-4 py-1.5 rounded-full border border-amber-500/30">
          <AlertTriangle className="text-amber-400 shrink-0" size={15} />
          <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest">
            DEMO / TEST MODE
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 md:p-10">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Prominent Page-Level DEMO / TEST MODE Notice */}
          <DemoModeBanner />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Side */}
            <div className="lg:col-span-7 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#0f172a]/60 border border-white/5 rounded-2xl sm:rounded-[2rem] p-5 sm:p-8 backdrop-blur-md"
              >
                <h2 className="text-xl font-black text-white mb-6 tracking-tight uppercase">
                  1. Shipping Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 ml-1 uppercase">
                      Full Name <span className="text-rose-400">*</span>
                    </p>
                    <input
                      value={userData.name}
                      onChange={(e) => {
                        setUserData((u) => ({ ...u, name: e.target.value }));
                        if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: "" }));
                      }}
                      placeholder="Your Full Name"
                      className={`w-full bg-[#020617] border rounded-xl px-4 py-3 text-white outline-none text-sm ${
                        fieldErrors.name ? "border-rose-500" : "border-white/10 focus:border-cyan-500"
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="text-xs text-rose-400 font-semibold flex items-center gap-1 mt-1">
                        <AlertCircle size={12} /> {fieldErrors.name}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 ml-1 uppercase">
                      Email Address <span className="text-rose-400">*</span>
                    </p>
                    <input
                      value={userData.email}
                      onChange={(e) => {
                        setUserData((u) => ({ ...u, email: e.target.value }));
                        if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: "" }));
                      }}
                      placeholder="Your Email"
                      className={`w-full bg-[#020617] border rounded-xl px-4 py-3 text-white outline-none text-sm ${
                        fieldErrors.email ? "border-rose-500" : "border-white/10 focus:border-cyan-500"
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-rose-400 font-semibold flex items-center gap-1 mt-1">
                        <AlertCircle size={12} /> {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 ml-1 uppercase">
                    Delivery Address <span className="text-rose-400">*</span>
                  </p>
                  <div className="relative">
                    <MapPin
                      className={`absolute left-4 top-3.5 ${
                        fieldErrors.address ? "text-rose-400" : "text-cyan-500"
                      }`}
                      size={18}
                    />
                    <input
                      id="checkout-address-input"
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (fieldErrors.address) setFieldErrors((f) => ({ ...f, address: "" }));
                      }}
                      className={`w-full bg-[#020617] border rounded-xl pl-12 pr-4 py-3.5 text-white outline-none transition-all placeholder:text-slate-600 text-sm ${
                        fieldErrors.address
                          ? "border-rose-500 ring-1 ring-rose-500/30"
                          : "border-white/10 focus:border-cyan-500"
                      }`}
                      placeholder="Enter your complete delivery address (House #, Street, City)"
                    />
                  </div>
                  {fieldErrors.address && (
                    <p className="mt-1.5 text-xs text-rose-400 font-semibold flex items-center gap-1.5">
                      <AlertCircle size={13} className="shrink-0" />
                      <span>{fieldErrors.address}</span>
                    </p>
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#0f172a]/60 border border-white/5 rounded-2xl sm:rounded-[2rem] p-5 sm:p-8 backdrop-blur-md"
              >
                <h2 className="text-xl font-black text-white mb-2 tracking-tight uppercase">
                  2. Demo Payment Method
                </h2>
                <p className="text-xs text-slate-400 mb-6">
                  Choose any method below to simulate placing a demo order.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  {["jazzcash", "easypaisa", "bank", "card"].map((mKey) => (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => openPaymentModal(mKey)}
                      className="group p-4 rounded-2xl border border-white/5 bg-[#020617] hover:border-cyan-500 hover:bg-cyan-500/5 transition-all flex flex-col items-center gap-2 cursor-pointer text-center"
                    >
                      <div className="text-slate-400 group-hover:text-cyan-400 transition-all">
                        {paymentDetails[mKey].icon}
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 group-hover:text-white">
                        {paymentDetails[mKey].title}
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* Right Side: Summary */}
            <div className="lg:col-span-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-[#111827] border border-white/10 rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-8 shadow-2xl sticky top-6"
              >
                <h3 className="text-[10px] font-black text-cyan-500 mb-6 uppercase tracking-[0.2em]">
                  Order Summary
                </h3>

                <div className="flex items-center gap-4 bg-black/20 p-4 rounded-2xl border border-white/5 mb-6">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/10 shrink-0">
                    <img
                      src={getImageUrl(product?.image)}
                      className="w-full h-full object-cover"
                      alt={product.name}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-white font-bold text-sm leading-tight truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-cyan-400 font-bold mt-1">
                      Qty: {quantity} × {formatPKR(unitPrice)}
                    </p>
                    {discount > 0 && (
                      <p className="text-[10px] text-slate-500 line-through">
                        Original: {formatPKR(originalPrice)} (-{discount}%)
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex justify-between text-xs font-bold text-slate-400 uppercase">
                    <span>Subtotal</span>
                    <span className="text-white">{formatPKR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-400 uppercase">
                    <span>Shipping</span>
                    <span className="text-white">{formatPKR(shippingFee)}</span>
                  </div>
                  <div className="pt-6 mt-4 border-t border-white/10">
                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">
                      Demo Total Amount (Test Mode)
                    </p>
                    <div className="flex justify-between items-end">
                      <p className="text-3xl sm:text-4xl font-black text-white tracking-tighter">
                        {formatPKR(total)}
                      </p>
                      <CreditCard className="text-slate-700 mb-1" size={28} />
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* DEMO PAYMENT MODAL */}
      <AnimatePresence>
        {showModal && selectedMethod && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="relative w-full max-w-[420px] max-h-[90vh] overflow-y-auto bg-[#0f172a] border border-white/10 rounded-[2rem] p-6 shadow-3xl"
            >
              <button
                onClick={() => setShowModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>

              <DemoModeBanner compact className="mb-4 mt-2" />

              <div className="flex items-center gap-3 mb-5">
                <div
                  className={`w-10 h-10 ${selectedMethod.color} rounded-lg flex items-center justify-center text-white shrink-0`}
                >
                  {selectedMethod.icon}
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase leading-none">
                    {selectedMethod.title}
                  </h3>
                  <p className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest mt-1">
                    Demo Payable: {formatPKR(total)}
                  </p>
                </div>
              </div>

              {submitError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="bg-black/30 rounded-xl p-4 border border-white/5 mb-5 space-y-3">
                <div className="flex justify-between">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Demo Holder</p>
                  <p className="text-xs font-bold text-white">{selectedMethod.holder}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-slate-500 font-bold uppercase ml-1">
                    Demo Reference Account
                  </p>
                  <div className="flex justify-between items-center bg-[#020617] px-3 py-2 rounded-lg border border-white/5">
                    <span className="text-cyan-400 font-mono text-sm font-bold tracking-wider">
                      {selectedMethod.account}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(selectedMethod.account);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="text-slate-400 hover:text-cyan-400 cursor-pointer flex items-center gap-1 text-[10px]"
                    >
                      {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  value={tid}
                  onChange={(e) => setTid(e.target.value)}
                  className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-3 text-center text-white focus:border-cyan-500 outline-none font-bold text-xs tracking-widest placeholder:text-slate-500 uppercase"
                  placeholder="OPTIONAL TEST TID (LEAVE BLANK FOR AUTO DEMO ID)"
                />
                <button
                  disabled={loading}
                  onClick={handleConfirmOrder}
                  className="w-full py-3.5 rounded-xl font-black text-[11px] uppercase tracking-[0.15em] transition-all bg-amber-500 hover:bg-amber-400 text-black active:scale-95 shadow-xl cursor-pointer disabled:opacity-60"
                >
                  {loading ? "Placing Demo Order..." : "Confirm Demo Order (Test Mode)"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default Checkout;
