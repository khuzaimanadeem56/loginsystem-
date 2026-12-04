import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { jsPDF } from "jspdf";
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  Receipt,
  Eye,
  X,
  MapPin,
  Calendar,
  CreditCard,
  Package,
  Download,
  Check,
  AlertTriangle,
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
import { cachedFetchJson } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const HISTORY_PAGE_SIZE = 8;

function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [receiptMsg, setReceiptMsg] = useState("");
  const user = getStoredUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.email) {
      setLoading(false);
      return;
    }
    setLoading(true);
    cachedFetchJson(`${API}/orders?email=${encodeURIComponent(user.email)}`, {
      ttlMs: 25000,
    })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setOrders(list.sort((a, b) => new Date(b.date) - new Date(a.date)));
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, [user?.email]);

  const getStatusStyle = (status) => {
    const s = (status || "").toLowerCase();
    if (["success", "approved", "succeeded", "paid", "complete", "completed", "delivered"].includes(s)) {
      return "bg-emerald-500/10 text-emerald-400 border-emerald-500/25";
    }
    if (s.includes("demo")) {
      return "bg-amber-500/10 text-amber-300 border-amber-500/30";
    }
    if (s === "pending" || s === "processing" || s === "shipped") {
      return "bg-cyan-500/10 text-cyan-300 border-cyan-500/25";
    }
    if (s === "cancelled" || s === "canceled") {
      return "bg-rose-500/10 text-rose-400 border-rose-500/25";
    }
    return "bg-gray-500/10 text-gray-400 border-gray-500/20";
  };

  const renderStatusLabel = (status) => {
    const s = (status || "").toLowerCase();
    if (["success", "approved", "succeeded", "paid", "complete", "completed", "delivered"].includes(s)) {
      return (
        <>
          <CheckCircle2 size={12} /> {status || "Approved"}
        </>
      );
    }
    if (s.includes("demo")) {
      return (
        <>
          <AlertTriangle size={12} /> Demo Placed
        </>
      );
    }
    if (s === "cancelled" || s === "canceled") {
      return (
        <>
          <XCircle size={12} /> Cancelled
        </>
      );
    }
    return (
      <>
        <Clock size={12} /> {status || "Pending"}
      </>
    );
  };

  const downloadOrderReceipt = (order) => {
    try {
      const demo = isDemoOrder(order);
      const doc = new jsPDF();
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 42, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("KHUZI XCESSORIES", 20, 22);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(
        demo ? "DEMO / TEST MODE RECEIPT — NO REAL PAYMENT" : "Order Receipt",
        20,
        32
      );

      let y = 55;
      if (demo) {
        doc.setFillColor(245, 158, 11);
        doc.rect(20, 46, 170, 9, "F");
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("DEMO / TEST MODE — Simulated order. No real money charged.", 24, 52);
        y = 66;
      }

      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(`Order ID: ${formatOrderId(order)}`, 20, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Date: ${formatDatePK(order.date)}`, 20, y + 8);
      doc.text(`Status: ${order.status || "Pending"}`, 20, y + 15);
      doc.text(`Payment Method: ${order.paymentMethod || "N/A"}`, 20, y + 22);
      doc.text(`Transaction ID: ${order.transactionId || "N/A"}`, 20, y + 29);
      doc.text(`Delivery Address: ${String(order.address || "N/A").slice(0, 70)}`, 20, y + 36);

      doc.setFont("helvetica", "bold");
      doc.text(`Item: ${order.productName} (Qty: ${order.quantity})`, 20, y + 50);
      doc.setFontSize(13);
      doc.setTextColor(6, 182, 212);
      doc.text(`Total: ${formatPKR(order.totalAmount)}`, 20, y + 60);

      const fileName = `Receipt-${formatOrderId(order)}.pdf`;
      doc.save(fileName);
      setReceiptMsg(`Downloaded ${fileName}`);
      setTimeout(() => setReceiptMsg(""), 4000);
    } catch (err) {
      console.error("Receipt PDF error:", err);
      setReceiptMsg("Could not generate PDF receipt.");
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712] text-white">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
          <div className="max-w-6xl mx-auto">
            <header className="mb-8">
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
              >
                My Order <span className="text-cyan-500">History</span>
              </motion.h2>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
                Track your purchases and click any order for full details ({orders.length}{" "}
                {orders.length === 1 ? "Order" : "Orders"})
              </p>
            </header>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-28 rounded-3xl bg-[#111827] border border-gray-800 animate-pulse"
                  />
                ))}
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-20 bg-[#111827] rounded-[2rem] border border-gray-800 space-y-4 px-6">
                <Receipt size={48} className="mx-auto text-gray-700" />
                <p className="text-gray-400 font-bold uppercase tracking-widest text-sm">
                  No orders found yet
                </p>
                <p className="text-xs text-slate-500">
                  Browse our marketplace to place your first order.
                </p>
                <button
                  onClick={() => navigate("/products")}
                  className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Explore Marketplace
                </button>
              </div>
            ) : (
              <>
              <div className="space-y-4 pb-6">
                {orders
                  .slice((page - 1) * HISTORY_PAGE_SIZE, page * HISTORY_PAGE_SIZE)
                  .map((order) => (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={order._id}
                    onClick={() => {
                      setReceiptMsg("");
                      setSelectedOrder(order);
                    }}
                    className="bg-[#111827] border border-gray-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 hover:border-cyan-500/40 transition-all group cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6">
                      {/* Order & Product Info */}
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 w-full sm:w-auto sm:min-w-[220px] flex-1">
                        <div className="w-14 h-14 bg-[#030712] rounded-2xl border border-gray-800 flex items-center justify-center shrink-0 group-hover:border-cyan-500/30 transition-colors">
                          <ShoppingBag className="text-cyan-500/70" size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono font-bold text-cyan-400">
                              {formatOrderId(order)}
                            </span>
                            {isDemoOrder(order) && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase tracking-wider">
                                DEMO
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-white group-hover:text-cyan-400 transition-colors truncate mt-0.5">
                            {order.productName}
                          </h4>
                          <p className="text-[11px] text-gray-400 font-semibold mt-0.5">
                            Qty: {order.quantity} • {formatDatePK(order.date)}
                          </p>
                        </div>
                      </div>

                      {/* Transaction ID */}
                      <div className="flex flex-col min-w-0">
                        <span className="text-[9px] text-gray-500 font-black uppercase tracking-widest">
                          Transaction ID
                        </span>
                        <span className="text-xs font-mono text-cyan-400 font-bold break-all max-w-[190px]">
                          {order.transactionId}
                        </span>
                      </div>

                      {/* Payment Method */}
                      <div className="flex flex-col">
                        <span className="text-[9px] text-gray-500 font-black uppercase tracking-widest">
                          Method
                        </span>
                        <span className="text-xs font-bold text-gray-300 mt-0.5">
                          {order.paymentMethod}
                        </span>
                      </div>

                      {/* Total Amount */}
                      <div className="flex flex-col">
                        <span className="text-[9px] text-gray-500 font-black uppercase tracking-widest">
                          Total Amount
                        </span>
                        <span className="text-lg font-black text-white whitespace-nowrap">
                          {formatPKR(order.totalAmount)}
                        </span>
                      </div>

                      {/* Status & View Action */}
                      <div className="flex items-center gap-2.5 ml-auto">
                        <div
                          className={`px-3.5 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 ${getStatusStyle(
                            order.status
                          )}`}
                        >
                          {renderStatusLabel(order.status)}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReceiptMsg("");
                            setSelectedOrder(order);
                          }}
                          className="p-2 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
                          title="View Order Details"
                        >
                          <Eye size={15} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
              <Pagination
                currentPage={page}
                totalItems={orders.length}
                pageSize={HISTORY_PAGE_SIZE}
                onPageChange={setPage}
              />
              </>
            )}
          </div>
        </main>
      </div>

      {/* Clickable Order Detail View Modal */}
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
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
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
                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <Calendar size={12} /> {formatDateTimePK(selectedOrder.date)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {isDemoOrder(selectedOrder) && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
                  <strong>Demo Order Notice:</strong> Placed in Test Mode. No real payment was charged.
                </div>
              )}

              {/* Item & Pricing Breakdown */}
              <div className="bg-black/30 rounded-2xl border border-white/5 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 shrink-0">
                      <Package size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white break-words">
                        {selectedOrder.productName}
                      </p>
                      <p className="text-xs text-slate-400">
                        Quantity: {selectedOrder.quantity}
                        {selectedOrder.unitPrice
                          ? ` × ${formatPKR(selectedOrder.unitPrice)}`
                          : ""}
                      </p>
                      {selectedOrder.discountPercent > 0 && selectedOrder.originalPrice > 0 && (
                        <p className="text-[11px] text-rose-400">
                          Original: <span className="line-through">{formatPKR(selectedOrder.originalPrice)}</span> (-{selectedOrder.discountPercent}% OFF)
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/5 pt-3 space-y-1.5 text-xs">
                  {selectedOrder.shippingFee > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>Shipping Fee</span>
                      <span className="text-white font-semibold">
                        {formatPKR(selectedOrder.shippingFee)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-slate-400 font-bold uppercase tracking-wider">
                      Grand Total
                    </span>
                    <span className="text-lg font-black text-cyan-400">
                      {formatPKR(selectedOrder.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment & Shipping Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5">
                    <CreditCard size={12} /> Payment Method
                  </p>
                  <p className="text-white font-bold">{selectedOrder.paymentMethod}</p>
                  <p className="text-amber-300 font-mono text-[11px] break-all">
                    {selectedOrder.transactionId}
                  </p>
                </div>

                <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Order Status</p>
                  <div
                    className={`inline-flex mt-1 px-3 py-1 rounded-xl border text-[10px] font-black uppercase tracking-wider items-center gap-1.5 ${getStatusStyle(
                      selectedOrder.status
                    )}`}
                  >
                    {renderStatusLabel(selectedOrder.status)}
                  </div>
                </div>
              </div>

              <div className="bg-black/30 p-3.5 rounded-2xl border border-white/5 text-xs">
                <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5 mb-1">
                  <MapPin size={12} /> Delivery Address
                </p>
                <p className="text-slate-200 leading-relaxed">
                  {selectedOrder.address || "No delivery address recorded."}
                </p>
              </div>

              {receiptMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                  <Check size={14} /> {receiptMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => downloadOrderReceipt(selectedOrder)}
                  className="flex-1 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={14} /> Download Receipt (PDF)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default OrderHistory;
