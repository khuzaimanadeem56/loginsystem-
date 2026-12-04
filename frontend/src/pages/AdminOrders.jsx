import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import {
  Search,
  Eye,
  X,
  Receipt,
  RefreshCw,
  MapPin,
  Calendar,
  CreditCard,
  User as UserIcon,
  Package,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL as API } from "../config/api";
import { getStoredUser } from "../utils/auth";
import { isDemoOrder } from "../services/paymentService";
import {
  formatPKR,
  formatDatePK,
  formatDateTimePK,
  formatOrderId,
} from "../utils/formatters";
import { cachedFetchJson, invalidateCache } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const ORDERS_PAGE_SIZE = 10;

const ORDER_STATUSES = [
  "Pending",
  "Demo Placed",
  "Approved",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [feedback, setFeedback] = useState("");
  const user = getStoredUser();

  const fetchOrders = async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await cachedFetchJson(`${API}/orders/admin/all`, {
        ttlMs: 25000,
        force,
      });
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch admin orders:", err);
      setError("Could not load orders from server. Please try again.");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateStatus = async (id, newStatus) => {
    setUpdatingId(id);
    setFeedback("");
    try {
      const res = await fetch(`${API}/orders/status/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to update status");

      setOrders((prev) =>
        prev.map((o) => (o._id === id ? { ...o, status: newStatus } : o))
      );
      invalidateCache("/orders");
      setSelectedOrder((prev) =>
        prev && prev._id === id ? { ...prev, status: newStatus } : prev
      );
      setFeedback(`Order status updated to "${newStatus}".`);
      setTimeout(() => setFeedback(""), 3500);
    } catch (err) {
      console.error("Status update error:", err);
      setError(err?.message || "Failed to update order status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadgeStyle = (status) => {
    const s = String(status || "").toLowerCase();
    if (["approved", "delivered", "completed", "paid"].includes(s)) {
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
    }
    if (s.includes("demo")) {
      return "border-amber-500/30 bg-amber-500/10 text-amber-300";
    }
    if (s === "cancelled" || s === "canceled") {
      return "border-rose-500/30 bg-rose-500/10 text-rose-400";
    }
    if (s === "processing" || s === "shipped") {
      return "border-cyan-500/30 bg-cyan-500/10 text-cyan-300";
    }
    return "border-amber-500/30 bg-amber-500/10 text-amber-400";
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== "All") {
      if (String(o.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
    }
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      formatOrderId(o).toLowerCase().includes(q) ||
      String(o.transactionId || "").toLowerCase().includes(q) ||
      String(o.userName || "").toLowerCase().includes(q) ||
      String(o.userEmail || "").toLowerCase().includes(q) ||
      String(o.productName || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-screen bg-[#030712] text-white overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          {/* Header */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-6 gap-4">
            <div>
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
              >
                Order <span className="text-cyan-500">Management</span>
              </motion.h2>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
                Verify Orders &amp; Manage Shipments ({filteredOrders.length}{" "}
                {filteredOrders.length === 1 ? "Order" : "Orders"})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-72 min-w-[200px]">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                  size={16}
                />
                <input
                  value={search}
                  placeholder="Search Order ID, TID, Customer..."
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-[#111827] border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-sm outline-none focus:border-cyan-500 transition-colors"
                />
              </div>
              <button
                onClick={() => fetchOrders(true)}
                disabled={loading}
                className="p-2.5 rounded-xl bg-[#111827] border border-gray-800 hover:border-cyan-500/40 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Refresh Orders"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 mb-5">
            {["All", "Demo Placed", "Pending", "Approved", "Processing", "Shipped", "Delivered", "Cancelled"].map(
              (st) => (
                <button
                  key={st}
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                    statusFilter === st
                      ? "bg-cyan-600 border-cyan-500 text-white"
                      : "bg-[#111827] border-gray-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          {feedback && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
              {feedback}
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle size={15} /> {error}
              </span>
              <button
                onClick={fetchOrders}
                className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading ? (
            <div className="bg-[#111827] border border-gray-800 rounded-2xl p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-white/[0.04] animate-pulse"
                />
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-[#111827] border border-dashed border-gray-800 rounded-3xl py-16 px-6 text-center">
              <Receipt size={44} className="mx-auto text-slate-700 mb-3" />
              <h3 className="text-base font-bold text-white">No Orders Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                {orders.length === 0
                  ? "No customer orders have been placed yet."
                  : "No orders match your current search or status filter."}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table (xl and up so 768px & 905px never clip columns) */}
              <div className="hidden xl:block bg-[#111827] border border-gray-800 rounded-2xl sm:rounded-[2rem] overflow-x-auto shadow-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-900/50 text-[10px] font-black uppercase tracking-[0.18em] text-gray-500 border-b border-gray-800">
                      <th className="px-4 py-4">Order ID &amp; Date</th>
                      <th className="px-4 py-4">Customer &amp; Product</th>
                      <th className="px-4 py-4">Payment</th>
                      <th className="px-4 py-4">Total</th>
                      <th className="px-4 py-4">Status</th>
                      <th className="px-4 py-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/50">
                    {filteredOrders
                      .slice((page - 1) * ORDERS_PAGE_SIZE, page * ORDERS_PAGE_SIZE)
                      .map((order) => (
                      <tr
                        key={order._id}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs font-mono font-bold text-cyan-400">
                            {formatOrderId(order)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatDatePK(order.date)}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="font-bold text-white text-sm">
                            {order.userName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {order.userEmail}
                          </p>
                          <p className="text-xs text-cyan-400 font-medium mt-0.5">
                            {order.productName} (×{order.quantity})
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-slate-300 font-bold uppercase">
                              {order.paymentMethod}
                            </span>
                            {isDemoOrder(order) && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase tracking-wider">
                                DEMO
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-slate-500 mt-1 break-all max-w-[180px]">
                            {order.transactionId}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top font-black text-white text-sm whitespace-nowrap">
                          {formatPKR(order.totalAmount)}
                        </td>
                        <td className="px-4 py-4 align-top">
                          <select
                            value={order.status || "Pending"}
                            disabled={updatingId === order._id}
                            onChange={(e) =>
                              updateStatus(order._id, e.target.value)
                            }
                            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border outline-none cursor-pointer bg-[#0f172a] ${getStatusBadgeStyle(
                              order.status
                            )}`}
                          >
                            {!ORDER_STATUSES.includes(order.status) && order.status && (
                              <option value={order.status} className="bg-[#0f172a] text-white">
                                {order.status}
                              </option>
                            )}
                            {ORDER_STATUSES.map((st) => (
                              <option
                                key={st}
                                value={st}
                                className="bg-[#0f172a] text-white"
                              >
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-4 align-top text-right">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/40 text-xs font-bold text-slate-200 hover:text-cyan-300 transition-all cursor-pointer"
                          >
                            <Eye size={13} /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Responsive Cards View (Mobile 360px, Tablet 768px, Small Laptop 905px) */}
              <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3 pb-6">
                {filteredOrders
                  .slice((page - 1) * ORDERS_PAGE_SIZE, page * ORDERS_PAGE_SIZE)
                  .map((order) => (
                  <div
                    key={order._id}
                    className="bg-[#111827] border border-gray-800 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-mono font-bold text-cyan-400">
                            {formatOrderId(order)}
                          </span>
                          {isDemoOrder(order) && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-white mt-0.5">
                          {order.userName}
                        </p>
                        <p className="text-xs text-cyan-400">
                          {order.productName} (×{order.quantity})
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-white">
                          {formatPKR(order.totalAmount)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {formatDatePK(order.date)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-800">
                      <select
                        value={order.status || "Pending"}
                        disabled={updatingId === order._id}
                        onChange={(e) => updateStatus(order._id, e.target.value)}
                        className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border outline-none bg-[#0f172a] ${getStatusBadgeStyle(
                          order.status
                        )}`}
                      >
                        {!ORDER_STATUSES.includes(order.status) && order.status && (
                          <option value={order.status} className="bg-[#0f172a] text-white">
                            {order.status}
                          </option>
                        )}
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-[#0f172a] text-white">
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye size={13} /> Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                currentPage={page}
                totalItems={filteredOrders.length}
                pageSize={ORDERS_PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </main>
      </div>

      {/* Order Detail Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#0f172a] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-white font-mono">
                      {formatOrderId(selectedOrder)}
                    </h3>
                    {isDemoOrder(selectedOrder) && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase">
                        DEMO / TEST MODE
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Placed on {formatDateTimePK(selectedOrder.date)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5">
                    <UserIcon size={12} /> Customer
                  </p>
                  <p className="text-white font-bold">{selectedOrder.userName}</p>
                  <p className="text-slate-400 break-all">{selectedOrder.userEmail}</p>
                </div>

                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5">
                    <Package size={12} /> Item Ordered
                  </p>
                  <p className="text-white font-bold">{selectedOrder.productName}</p>
                  <p className="text-cyan-400 font-semibold">
                    Quantity: {selectedOrder.quantity}
                  </p>
                </div>

                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5">
                    <CreditCard size={12} /> Payment Details
                  </p>
                  <p className="text-white font-bold">{selectedOrder.paymentMethod}</p>
                  <p className="text-amber-300 font-mono text-[11px] break-all">
                    {selectedOrder.transactionId}
                  </p>
                </div>

                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5">
                    <Calendar size={12} /> Total Amount
                  </p>
                  <p className="text-xl font-black text-cyan-400">
                    {formatPKR(selectedOrder.totalAmount)}
                  </p>
                  {selectedOrder.shippingFee > 0 && (
                    <p className="text-[10px] text-slate-500">
                      Includes {formatPKR(selectedOrder.shippingFee)} shipping
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5">
                <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5 mb-1">
                  <MapPin size={12} /> Delivery Address
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {selectedOrder.address || "No address provided"}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Update Order Status
                </label>
                <select
                  value={selectedOrder.status || "Pending"}
                  disabled={updatingId === selectedOrder._id}
                  onChange={(e) =>
                    updateStatus(selectedOrder._id, e.target.value)
                  }
                  className={`text-xs font-bold px-3.5 py-2 rounded-xl border outline-none cursor-pointer bg-[#020617] ${getStatusBadgeStyle(
                    selectedOrder.status
                  )}`}
                >
                  {!ORDER_STATUSES.includes(selectedOrder.status) &&
                    selectedOrder.status && (
                      <option
                        value={selectedOrder.status}
                        className="bg-[#020617] text-white"
                      >
                        {selectedOrder.status}
                      </option>
                    )}
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st} className="bg-[#020617] text-white">
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default AdminOrders;
