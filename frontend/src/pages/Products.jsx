import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import {
  Search,
  ShoppingCart,
  Minus,
  Plus,
  X,
  PackageSearch,
  Eye,
} from "lucide-react";
import { motion } from "framer-motion";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser } from "../utils/auth";
import { formatPKR, getProductPricing } from "../utils/formatters";
import { cachedFetchJson } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const PAGE_SIZE = 12;

function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [page, setPage] = useState(1);
  const [qty, setQty] = useState({});
  const navigate = useNavigate();

  // Keep search input in sync whenever Navbar or URL query (?q=...) changes
  useEffect(() => {
    const urlQuery = searchParams.get("q") || "";
    setSearch(urlQuery);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    cachedFetchJson(`${API}/inventory`, { ttlMs: 45000 })
      .then((data) => {
        setItems(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const user = getStoredUser();

  const handleSearchChange = (val) => {
    setSearch(val);
    if (val.trim()) {
      setSearchParams({ q: val }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const clearSearch = () => {
    setSearch("");
    setSearchParams({}, { replace: true });
  };

  const handleBuyNow = (product) => {
    const selectedQty = qty[product._id] || 1;
    const { originalPrice, salePrice, discountPercent } = getProductPricing(product);
    let existing = [];
    try {
      existing = JSON.parse(localStorage.getItem("cart")) || [];
    } catch {
      existing = [];
    }
    const foundIndex = existing.findIndex((i) => i._id === product._id);
    if (foundIndex >= 0) {
      existing[foundIndex].quantity =
        (existing[foundIndex].quantity || 0) + selectedQty;
      existing[foundIndex].originalPrice = originalPrice;
      existing[foundIndex].salePrice = salePrice;
      existing[foundIndex].discount = discountPercent;
    } else {
      existing.push({
        ...product,
        originalPrice,
        salePrice,
        discount: discountPercent,
        quantity: selectedQty,
      });
    }
    localStorage.setItem("cart", JSON.stringify(existing));
    navigate("/cart");
  };

  const openDetail = (product) => {
    navigate(`/products/${product._id}`, { state: { product } });
  };

  const filteredItems = items.filter((it) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (it.name || "").toLowerCase().includes(q) ||
      (it.category || "accessories").toLowerCase().includes(q) ||
      (it.description || "").toLowerCase().includes(q)
    );
  });

  const paginatedItems = filteredItems.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712]">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 custom-scrollbar">
          {/* Header & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between mb-6 sm:mb-8 gap-4">
            <div>
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
              >
                Market<span className="text-cyan-500">place</span>
              </motion.h2>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
                Premium Products in PKR ({filteredItems.length}{" "}
                {filteredItems.length === 1 ? "item" : "items"})
              </p>
            </div>

            <div className="relative w-full sm:w-80 md:w-96">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                size={18}
              />
              <input
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by product name or category..."
                className="w-full bg-[#111827] border border-gray-800 text-white rounded-2xl pl-12 pr-10 py-3 text-sm focus:outline-none focus:border-cyan-500/60 transition-all placeholder:text-gray-500 shadow-xl"
              />
              {search && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {search.trim() && (
            <div className="mb-6 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-200">
              <span>
                Showing results for{" "}
                <strong className="text-white">&ldquo;{search.trim()}&rdquo;</strong>{" "}
                ({filteredItems.length} found)
              </span>
              <button
                type="button"
                onClick={clearSearch}
                className="text-cyan-400 hover:text-white font-bold uppercase text-[10px] tracking-wider cursor-pointer"
              >
                Clear Filter
              </button>
            </div>
          )}

          {/* Loading Skeletons */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 pb-10">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="bg-[#111827] rounded-[2rem] border border-white/5 overflow-hidden animate-pulse"
                >
                  <div className="h-52 bg-white/[0.04]" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-3/4 bg-white/[0.06] rounded-lg" />
                    <div className="h-4 w-1/2 bg-white/[0.05] rounded-lg" />
                    <div className="h-10 w-full bg-white/[0.05] rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-16 px-6 text-center bg-[#111827] border border-dashed border-gray-800 rounded-3xl space-y-3">
              <PackageSearch size={44} className="mx-auto text-slate-600" />
              <h3 className="text-lg font-bold text-white">No results found</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {search.trim()
                  ? `We couldn't find any products matching "${search.trim()}". Try a different keyword or browse all items.`
                  : "No products are currently listed in the marketplace."}
              </p>
              {search.trim() && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Show All Products
                </button>
              )}
            </div>
          ) : (
            <>
            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 pb-6">
              {paginatedItems.map((it) => {
                const { originalPrice, salePrice, discountPercent, hasDiscount } =
                  getProductPricing(it);

                return (
                  <motion.div
                    key={it._id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -5 }}
                    className="group bg-[#111827] rounded-[1.75rem] border border-white/5 overflow-hidden shadow-2xl hover:border-cyan-500/30 transition-all flex flex-col"
                  >
                    {/* Clickable Image Container — Clean, NO overlapping price badge */}
                    <div
                      onClick={() => openDetail(it)}
                      className="relative h-52 bg-[#070b14] overflow-hidden cursor-pointer"
                    >
                      {it.image ? (
                        <img
                          src={getImageUrl(it.image)}
                          alt={it.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-gray-600 font-bold uppercase tracking-widest text-[10px]">
                          Image Unavailable
                        </div>
                      )}

                      {/* Compact corner discount badge only (non-obtrusive) */}
                      {hasDiscount && (
                        <span className="absolute top-3 left-3 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md shadow-md uppercase">
                          -{discountPercent}% OFF
                        </span>
                      )}

                      {/* Hover Quick-View indicator */}
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="px-3 py-1.5 rounded-full bg-black/75 border border-white/15 text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Eye size={12} /> View Details
                        </span>
                      </div>
                    </div>

                    {/* Product Info & Dedicated Non-Overlapping Price Row */}
                    <div className="p-5 flex flex-col flex-1">
                      {/* Stock & Category meta row */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                          {it.category || "Accessories"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider shrink-0 ${
                            it.inStock ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              it.inStock ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {it.inStock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>

                      {/* Clickable Product Title */}
                      <h3
                        onClick={() => openDetail(it)}
                        className="text-base font-bold text-white mb-1.5 line-clamp-1 hover:text-cyan-400 transition-colors cursor-pointer"
                      >
                        {it.name}
                      </h3>

                      <div className="h-8 mb-3 overflow-hidden">
                        <p className="text-gray-400 text-xs leading-tight font-medium line-clamp-2">
                          {it.description || "Premium Khuzi Xcessories product."}
                        </p>
                      </div>

                      {/* Dedicated Price Row (Never overlaps image!) */}
                      <div className="flex flex-wrap items-baseline gap-2 mb-4 pb-3 border-b border-white/5">
                        <span className="text-lg font-black text-cyan-400">
                          {formatPKR(salePrice)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-slate-500 line-through font-semibold">
                            {formatPKR(originalPrice)}
                          </span>
                        )}
                      </div>

                      <div className="mt-auto space-y-3">
                        {/* Quantity Selector */}
                        <div className="flex items-center justify-between bg-[#030712] rounded-xl border border-white/5 p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setQty((q) => ({
                                ...q,
                                [it._id]: Math.max(1, (q[it._id] || 1) - 1),
                              }))
                            }
                            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-all cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="font-black text-white text-xs tracking-widest">
                            {String(qty[it._id] || 1).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQty((q) => ({
                                ...q,
                                [it._id]: (q[it._id] || 1) + 1,
                              }))
                            }
                            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-all cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        {/* Buy Now Button */}
                        <button
                          type="button"
                          onClick={() => handleBuyNow(it)}
                          className={`w-full py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all shadow-xl ${
                            it.inStock
                              ? "bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-900/40 cursor-pointer"
                              : "bg-gray-900 text-gray-600 cursor-not-allowed opacity-50"
                          }`}
                          disabled={!it.inStock}
                        >
                          <ShoppingCart size={14} />
                          {it.inStock ? "Buy Now" : "Out of Stock"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
            <Pagination
              currentPage={page}
              totalItems={filteredItems.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default Products;
