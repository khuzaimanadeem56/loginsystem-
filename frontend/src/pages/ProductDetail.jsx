import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ShoppingCart,
  Zap,
  Minus,
  Plus,
  CheckCircle2,
  Tag,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser } from "../utils/auth";
import { formatPKR, getProductPricing } from "../utils/formatters";

function ProductDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();

  const [product, setProduct] = useState(location.state?.product || null);
  const [loading, setLoading] = useState(!location.state?.product);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [addedMsg, setAddedMsg] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!product || product._id !== id) setLoading(true);
        const res = await fetch(`${API}/inventory/${encodeURIComponent(id)}`);
        if (!res.ok) throw new Error("Product not found.");
        const data = await res.json();
        if (active) {
          setProduct(data);
          setError("");
        }
      } catch (err) {
        if (active && !product) {
          setError(err?.message || "Could not load this product.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const addToCart = () => {
    if (!product || !product.inStock) return;
    const { originalPrice, salePrice, discountPercent } = getProductPricing(product);
    let existing = [];
    try {
      existing = JSON.parse(localStorage.getItem("cart")) || [];
    } catch {
      existing = [];
    }
    const foundIndex = existing.findIndex((i) => i._id === product._id);
    if (foundIndex >= 0) {
      existing[foundIndex].quantity = (existing[foundIndex].quantity || 0) + quantity;
      existing[foundIndex].originalPrice = originalPrice;
      existing[foundIndex].salePrice = salePrice;
      existing[foundIndex].discount = discountPercent;
    } else {
      existing.push({
        ...product,
        originalPrice,
        salePrice,
        discount: discountPercent,
        quantity,
      });
    }
    localStorage.setItem("cart", JSON.stringify(existing));
    setAddedMsg(true);
    setTimeout(() => setAddedMsg(false), 3500);
  };

  const handleBuyNow = () => {
    if (!product || !product.inStock) return;
    const { originalPrice, salePrice, discountPercent } = getProductPricing(product);
    navigate("/checkout", {
      state: {
        product: {
          ...product,
          originalPrice,
          salePrice,
          discount: discountPercent,
        },
        quantity,
      },
    });
  };

  const pricing = product ? getProductPricing(product) : null;

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712] text-slate-200 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 custom-scrollbar">
          <div className="max-w-6xl mx-auto pb-10">
            <button
              onClick={() => navigate("/products")}
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-cyan-400 mb-6 cursor-pointer transition-colors"
            >
              <ArrowLeft size={15} /> Back to Marketplace
            </button>

            {loading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="h-80 sm:h-[440px] rounded-3xl bg-[#111827] animate-pulse" />
                <div className="space-y-4">
                  <div className="h-8 w-2/3 bg-[#111827] rounded-xl animate-pulse" />
                  <div className="h-24 w-full bg-[#111827] rounded-xl animate-pulse" />
                  <div className="h-14 w-1/2 bg-[#111827] rounded-xl animate-pulse" />
                  <div className="h-12 w-full bg-[#111827] rounded-xl animate-pulse" />
                </div>
              </div>
            ) : error || !product ? (
              <div className="py-16 px-6 text-center bg-[#111827] border border-gray-800 rounded-3xl space-y-4">
                <AlertCircle size={40} className="mx-auto text-rose-500/70" />
                <h2 className="text-lg font-bold text-white">Product Not Found</h2>
                <p className="text-xs text-slate-400">
                  {error || "This product may have been removed or does not exist."}
                </p>
                <button
                  onClick={() => navigate("/products")}
                  className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Return to Marketplace
                </button>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                {/* Left: Large Clear Product Image (zero overlapping price badge!) */}
                <div className="lg:col-span-6 bg-[#111827] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
                  <div className="aspect-square sm:aspect-[4/3] w-full bg-[#070b14] flex items-center justify-center overflow-hidden">
                    {product.image ? (
                      <img
                        src={getImageUrl(product.image)}
                        alt={product.name}
                        className="w-full h-full object-contain p-3 sm:p-6"
                      />
                    ) : (
                      <span className="text-xs font-bold uppercase tracking-widest text-slate-600">
                        Image Unavailable
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Full Product Specs & Actions */}
                <div className="lg:col-span-6 bg-[#111827] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6">
                  {/* Category & Stock Pills */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] font-black uppercase tracking-wider">
                      <Tag size={11} /> {product.category || "Accessories"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                        product.inStock
                          ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                          : "bg-rose-500/10 border-rose-500/25 text-rose-400"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          product.inStock ? "bg-emerald-400" : "bg-rose-400"
                        }`}
                      />
                      {product.inStock ? "In Stock — Available Now" : "Out of Stock"}
                    </span>
                  </div>

                  {/* Title */}
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-snug break-words">
                      {product.name}
                    </h1>
                  </div>

                  {/* Clean Pricing Block */}
                  <div className="bg-black/35 border border-white/5 rounded-2xl p-4 sm:p-5 space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="text-2xl sm:text-3xl font-black text-cyan-400 tracking-tight">
                        {formatPKR(pricing.salePrice)}
                      </span>
                      {pricing.hasDiscount && (
                        <>
                          <span className="text-sm sm:text-base text-slate-500 line-through font-semibold">
                            {formatPKR(pricing.originalPrice)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-black uppercase">
                            -{pricing.discountPercent}% OFF
                          </span>
                        </>
                      )}
                    </div>
                    {pricing.hasDiscount && (
                      <p className="text-xs text-emerald-400 font-semibold">
                        You save {formatPKR(pricing.savings)} per unit!
                      </p>
                    )}
                  </div>

                  {/* Full Description */}
                  <div>
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                      Product Description
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                      {product.description || "Premium quality product from Khuzi Xcessories."}
                    </p>
                  </div>

                  {/* Quantity Selector */}
                  <div className="flex items-center justify-between bg-[#030712] border border-white/10 rounded-2xl px-4 py-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Quantity
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={15} />
                      </button>
                      <span className="w-8 text-center font-black text-white text-sm">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Added to Cart Confirmation */}
                  {addedMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 size={15} /> Added {quantity}{" "}
                        {quantity === 1 ? "item" : "items"} to your cart!
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate("/cart")}
                        className="underline font-bold text-emerald-200 hover:text-white cursor-pointer shrink-0"
                      >
                        View Cart
                      </button>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      disabled={!product.inStock}
                      onClick={addToCart}
                      className={`py-3.5 px-5 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all border ${
                        product.inStock
                          ? "bg-white/5 hover:bg-white/10 border-cyan-500/40 text-cyan-300 cursor-pointer"
                          : "bg-gray-900 border-gray-800 text-gray-600 cursor-not-allowed"
                      }`}
                    >
                      <ShoppingCart size={15} /> Add to Cart
                    </button>
                    <button
                      type="button"
                      disabled={!product.inStock}
                      onClick={handleBuyNow}
                      className={`py-3.5 px-5 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${
                        product.inStock
                          ? "bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                          : "bg-gray-900 text-gray-600 cursor-not-allowed"
                      }`}
                    >
                      <Zap size={15} /> Buy Now
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-2 border-t border-white/5">
                    <ShieldCheck size={14} className="text-cyan-500 shrink-0" />
                    <span>
                      Subtotal for {quantity}{" "}
                      {quantity === 1 ? "unit" : "units"}:{" "}
                      <strong className="text-slate-200">
                        {formatPKR(pricing.salePrice * quantity)}
                      </strong>{" "}
                      (+ Rs 250 flat shipping)
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default ProductDetail;
