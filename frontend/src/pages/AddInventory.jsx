import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  Image as ImageIcon,
  X,
  Edit,
  Trash2,
  PackageSearch,
} from "lucide-react";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser, isAdminUser } from "../utils/auth";
import { formatPKR, getProductPricing } from "../utils/formatters";
import { cachedFetchJson, invalidateCache } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const PAGE_SIZE = 12;

function AddInventory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Accessories");
  const [description, setDescription] = useState("");
  const [sale, setSale] = useState("");
  const [discount, setDiscount] = useState("");
  const [inStock, setInStock] = useState(true);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setSearch(searchParams.get("q") || "");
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

  useEffect(() => {
    if (!imageFile) return;
    const url = URL.createObjectURL(imageFile);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const removeImage = () => {
    setImageFile(null);
    setPreview(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;

    try {
      const res = await fetch(`${API}/inventory/${id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item._id !== id));
        invalidateCache("/inventory");
        setMessage({ type: "success", text: "Product deleted successfully." });
        setTimeout(() => setMessage(null), 3500);
      } else {
        setMessage({ type: "error", text: "Failed to delete product." });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Server error while deleting product." });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("name", name);
    fd.append("category", category || "Accessories");
    fd.append("description", description);
    fd.append("sale", sale);
    fd.append("discount", discount || "0");
    fd.append("inStock", inStock ? "true" : "false");
    if (imageFile) fd.append("image", imageFile);

    try {
      const url = editingId ? `${API}/inventory/${editingId}` : `${API}/inventory`;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, { method, body: fd });
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.message || "Server returned " + res.status);
      }
      const created = await res.json();
      created.discount = created.discount ?? Number(discount || 0);
      if (editingId) {
        setItems((s) => s.map((it) => (it._id === created._id ? created : it)));
      } else {
        setItems((s) => [created, ...s]);
      }
      invalidateCache("/inventory");
      setShowModal(false);
      setName("");
      setCategory("Accessories");
      setDescription("");
      setSale("");
      setDiscount("");
      setEditingId(null);
      removeImage();
      setInStock(true);
      setMessage({
        type: "success",
        text: editingId
          ? "Product updated successfully!"
          : "Product created successfully!",
      });
      setTimeout(() => setMessage(null), 4000);
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: err.message || "Failed to save." });
    } finally {
      setSaving(false);
    }
  };

  const user = getStoredUser();
  const isAdmin = isAdminUser(user);

  const startEdit = (it) => {
    setEditingId(it._id);
    setName(it.name || "");
    setCategory(it.category || "Accessories");
    setDescription(it.description || "");
    setSale(it.sale || "");
    setDiscount(it.discount || "");
    setInStock(Boolean(it.inStock));
    setImageFile(null);
    setPreview(it.image ? getImageUrl(it.image) : null);
    setShowModal(true);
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
    <div className="flex h-screen overflow-hidden bg-[#030712] text-white">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
          {/* Header */}
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between mb-6 sm:mb-8 gap-4">
            <div>
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
              >
                Inventory <span className="text-cyan-500">Control</span>
              </motion.h2>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
                Manage products and pricing in PKR ({filteredItems.length}{" "}
                {filteredItems.length === 1 ? "item" : "items"})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-64 min-w-[200px]">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  size={16}
                />
                <input
                  value={search}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSearch(v);
                    if (v.trim()) setSearchParams({ q: v }, { replace: true });
                    else setSearchParams({}, { replace: true });
                  }}
                  placeholder="Search inventory..."
                  className="w-full bg-[#111827] border border-gray-800 rounded-xl pl-10 pr-8 py-2.5 text-xs sm:text-sm text-white outline-none focus:border-cyan-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSearchParams({}, { replace: true });
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {isAdmin && (
                <button
                  onClick={() => {
                    setEditingId(null);
                    setName("");
                    setCategory("Accessories");
                    setDescription("");
                    setSale("");
                    setDiscount("");
                    setInStock(true);
                    setImageFile(null);
                    setPreview(null);
                    setShowModal(true);
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-cyan-900/20 uppercase text-xs tracking-widest cursor-pointer shrink-0"
                >
                  <Plus size={17} /> Add New Item
                </button>
              )}
            </div>
          </div>

          {message && (
            <div
              className={`mb-6 p-3.5 rounded-xl border text-xs font-bold ${message.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                }`}
            >
              {message.text}
            </div>
          )}

          {/* Create / Edit Modal */}
          {showModal && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 px-4">
              <div className="bg-[#111827] border border-gray-800 rounded-2xl w-full max-w-4xl p-5 sm:p-8 max-h-[92vh] overflow-y-auto custom-scrollbar shadow-2xl relative">
                <div className="flex items-start justify-between mb-6">
                  <h3 className="text-2xl font-bold text-cyan-500 uppercase tracking-widest">
                    {editingId ? "Edit Product" : "Create Product"}
                  </h3>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-gray-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={24} />
                  </button>
                </div>

                {message && message.type === "error" && (
                  <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl text-xs font-bold uppercase tracking-wider">
                    {message.text}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left"
                >
                  <div className="md:col-span-1 flex flex-col items-center">
                    <div className="w-full h-60 bg-[#030712] border border-gray-800 rounded-2xl flex items-center justify-center overflow-hidden relative">
                      {preview ? (
                        <img
                          src={preview}
                          alt="preview"
                          className="object-cover h-full w-full"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-gray-600">
                          <ImageIcon size={44} />
                          <span className="mt-2 text-xs">No Preview</span>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 w-full flex flex-col gap-2">
                      <label
                        htmlFor="imageInput"
                        className="w-full text-center px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl cursor-pointer font-bold text-xs uppercase tracking-wider"
                      >
                        {preview ? "Change Image" : "Select Image"}
                      </label>
                      <input
                        id="imageInput"
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setImageFile(e.target.files?.[0] || null)
                        }
                        className="hidden"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase text-cyan-500 font-bold ml-1">
                          Product Name
                        </label>
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full bg-[#030712] border border-gray-800 rounded-xl px-4 py-3 focus:border-cyan-500 outline-none text-sm"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase text-cyan-500 font-bold ml-1">
                          Category
                        </label>
                        <input
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          placeholder="e.g. Phones, Watches, Audio"
                          className="w-full bg-[#030712] border border-gray-800 rounded-xl px-4 py-3 focus:border-cyan-500 outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase text-cyan-500 font-bold ml-1">
                        Description
                      </label>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-[#030712] border border-gray-800 rounded-xl px-4 py-3 focus:border-cyan-500 outline-none resize-none text-sm"
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase text-cyan-500 font-bold ml-1">
                          Original Price (PKR)
                        </label>
                        <input
                          type="number"
                          value={sale}
                          onChange={(e) => setSale(e.target.value)}
                          className="w-full bg-[#030712] border border-gray-800 rounded-xl px-4 py-3 focus:border-cyan-500 outline-none placeholder:text-gray-600 text-sm"
                          placeholder="e.g. 15000"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase text-cyan-500 font-bold ml-1">
                          Discount (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={discount}
                          onChange={(e) => setDiscount(e.target.value)}
                          className="w-full bg-[#030712] border border-gray-800 rounded-xl px-4 py-3 focus:border-cyan-500 outline-none placeholder:text-gray-600 text-sm"
                          placeholder="e.g. 10"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => setInStock(true)}
                        className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase cursor-pointer ${inStock
                            ? "bg-emerald-600 text-white"
                            : "bg-gray-800 text-gray-500"
                          }`}
                      >
                        In Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => setInStock(false)}
                        className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase cursor-pointer ${!inStock
                            ? "bg-rose-600 text-white"
                            : "bg-gray-800 text-gray-500"
                          }`}
                      >
                        Out of Stock
                      </button>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setShowModal(false)}
                        className="px-6 py-3 rounded-xl bg-gray-800 text-gray-300 font-bold uppercase text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-8 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold uppercase text-xs cursor-pointer disabled:opacity-60"
                      >
                        {saving
                          ? "Processing..."
                          : editingId
                            ? "Update Item"
                            : "Create Item"}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Items Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-10">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-2xl bg-[#111827] border border-gray-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-16 text-center bg-[#111827] border border-dashed border-gray-800 rounded-3xl space-y-2">
              <PackageSearch size={42} className="mx-auto text-slate-600" />
              <p className="text-sm font-bold text-white">No inventory items found</p>
              <p className="text-xs text-slate-500">
                {search.trim()
                  ? `No products match "${search.trim()}".`
                  : "Click 'Add New Item' to create your first product."}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-6">
                {paginatedItems.map((it) => {
                  const { originalPrice, salePrice, discountPercent, hasDiscount } =
                    getProductPricing(it);

                  return (
                    <div
                      key={it._id}
                      className="group bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-xl hover:border-cyan-500/30 transition-all flex flex-col"
                    >
                      {/* Clean Image — NO overlapping price badge */}
                      <div className="relative h-52 bg-[#070b14] overflow-hidden">
                        {it.image ? (
                          <img
                            src={getImageUrl(it.image)}
                            alt={it.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-gray-600 font-bold uppercase text-xs">
                            No Image
                          </div>
                        )}
                        {hasDiscount && (
                          <span className="absolute top-3 left-3 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md shadow-md uppercase">
                            -{discountPercent}% OFF
                          </span>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                            {it.category || "Accessories"}
                          </span>
                          <span
                            className={`text-[9px] font-black uppercase ${it.inStock ? "text-emerald-400" : "text-rose-400"
                              }`}
                          >
                            {it.inStock ? "In Stock" : "Out of Stock"}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-white mb-1.5 line-clamp-1">
                          {it.name}
                        </h3>
                        <p className="text-gray-400 text-xs mb-3 line-clamp-2 min-h-[32px]">
                          {it.description}
                        </p>

                        {/* Non-Overlapping Price Row */}
                        <div className="flex flex-wrap items-baseline gap-2 mb-4 pb-3 border-b border-white/5">
                          <span className="text-lg font-black text-cyan-400">
                            {formatPKR(salePrice)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-slate-500 line-through">
                              {formatPKR(originalPrice)}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex gap-2">
                          {isAdmin ? (
                            <>
                              <button
                                onClick={() => startEdit(it)}
                                className="flex-1 py-2.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold text-[10px] uppercase flex items-center justify-center gap-1.5 border border-gray-700 cursor-pointer"
                              >
                                <Edit size={13} /> Edit
                              </button>
                              <button
                                onClick={() => handleDelete(it._id)}
                                className="flex-1 py-2.5 bg-rose-900/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl font-bold text-[10px] uppercase flex items-center justify-center gap-1.5 border border-rose-900/30 transition-all cursor-pointer"
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() =>
                                navigate(`/products/${it._id}`, {
                                  state: { product: it },
                                })
                              }
                              className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer"
                            >
                              View Details
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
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
export default AddInventory;
