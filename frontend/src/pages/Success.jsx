import { useLocation, useNavigate } from "react-router-dom";
import { jsPDF } from "jspdf";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  ArrowRight,
  ShieldCheck,
  Receipt,
  Check,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getApiUrl } from "../config/api";
import DemoModeBanner from "../components/DemoModeBanner";
import {
  isDemoOrder,
  getEffectiveUnitPrice,
} from "../services/paymentService";

function Success() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [payload, setPayload] = useState(() => {
    if (state && state.items && state.items.length) return state;
    try {
      const saved = JSON.parse(sessionStorage.getItem("last_demo_order") || "null");
      if (saved && saved.items && saved.items.length) return saved;
    } catch {}
    return state || {};
  });
  const [loading, setLoading] = useState(false);
  const [receiptSaved, setReceiptSaved] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState("");

  useEffect(() => {
    if (payload.items && payload.items.length) return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (sessionId) {
      (async () => {
        try {
          setLoading(true);
          const res = await fetch(
            getApiUrl(`/stripe/session/${encodeURIComponent(sessionId)}`)
          );
          if (!res.ok) throw new Error("Session fetch failed");
          const serverPayload = await res.json();
          setPayload(serverPayload);
          try {
            localStorage.removeItem("pending_checkout");
          } catch {}
        } catch (err) {
          console.error("Failed to load payment session:", err);
          try {
            const pending = JSON.parse(
              localStorage.getItem("pending_checkout") || "null"
            );
            if (pending && pending.items) {
              setPayload(pending);
              localStorage.removeItem("pending_checkout");
            }
          } catch {}
        } finally {
          setLoading(false);
        }
      })();
      return;
    }

    try {
      const pending = JSON.parse(localStorage.getItem("pending_checkout") || "null");
      if (pending && pending.items) {
        setPayload(pending);
        localStorage.removeItem("pending_checkout");
      }
    } catch {}
  }, [payload]);

  const demo = isDemoOrder(payload);

  const generatePDF = () => {
    try {
      if (!payload.items || payload.items.length === 0) {
        setReceiptMsg("No order items found to generate a receipt.");
        return;
      }

      const doc = new jsPDF();

      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 44, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.text("KHUZI XCESSORIES", 20, 22);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(
        demo
          ? "DEMO / TEST MODE RECEIPT — NO REAL PAYMENT PROCESSED"
          : "Official Digital Receipt",
        20,
        32
      );

      // Amber Demo Strip inside PDF
      if (demo) {
        doc.setFillColor(245, 158, 11);
        doc.rect(20, 48, 170, 10, "F");
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text(
          "DEMO / TEST MODE — Simulated order for testing. No real money was charged.",
          24,
          54.5
        );
      }

      // Order Info
      const infoStartY = demo ? 68 : 55;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("ORDER INFORMATION", 20, infoStartY);

      const now = payload.date ? new Date(payload.date) : new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 80);
      doc.text(`Order ID: ${payload.orderNumber || "DEMO-ORDER"}`, 20, infoStartY + 9);
      doc.text(`Date: ${dd}/${mm}/${yyyy}`, 20, infoStartY + 16);
      doc.text(`Transaction Ref: ${payload.transactionId || "N/A"}`, 20, infoStartY + 23);
      doc.text(
        `Payment Method: ${String(payload.paymentMethod || "Demo").toUpperCase()}`,
        20,
        infoStartY + 30
      );
      if (payload.address) {
        doc.text(`Delivery Address: ${String(payload.address).substring(0, 70)}`, 20, infoStartY + 37);
      }

      // Table Header
      let y = infoStartY + 48;
      doc.setFillColor(6, 182, 212);
      doc.rect(20, y, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("Product Name", 25, y + 5.5);
      doc.text("Qty", 118, y + 5.5);
      doc.text("Unit Price", 140, y + 5.5);
      doc.text("Total", 172, y + 5.5);

      // Table Rows
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      y += 14;

      payload.items.forEach((item) => {
        const itemPrice = Number(item.unitPrice ?? getEffectiveUnitPrice(item));
        const itemQty = Number(item.quantity || 1);
        const itemTotal = itemPrice * itemQty;

        doc.text(String(item.name || "Product").substring(0, 38), 25, y);
        doc.text(String(itemQty), 120, y);
        doc.text(`Rs ${itemPrice.toLocaleString()}`, 140, y);
        doc.text(`Rs ${itemTotal.toLocaleString()}`, 170, y);

        doc.setDrawColor(235, 235, 235);
        doc.line(20, y + 2, 190, y + 2);
        y += 10;

        if (y > 265) {
          doc.addPage();
          y = 20;
        }
      });

      // Shipping & Grand Total
      if (payload.shippingFee) {
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        doc.text(
          `Shipping Fee: Rs ${Number(payload.shippingFee).toLocaleString()}`,
          120,
          y + 4
        );
        y += 8;
      }

      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(6, 182, 212);
      doc.text(
        `GRAND TOTAL: Rs ${Number(payload.total || 0).toLocaleString()}`,
        110,
        y + 10
      );

      // Footer
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 140);
      doc.text(
        demo
          ? "Khuzi Xcessories — Demo Order Receipt (Test Mode). Not a real financial invoice."
          : "Thank you for shopping with Khuzi Xcessories! Keep this receipt for your records.",
        105,
        285,
        { align: "center" }
      );

      const safeRef = String(payload.orderNumber || payload.transactionId || "Order").replace(
        /[^a-zA-Z0-9-_]/g,
        ""
      );
      const filename = `Receipt-${safeRef}.pdf`;
      doc.save(filename);

      setReceiptSaved(true);
      setReceiptMsg(`Receipt downloaded successfully as ${filename}`);
      setTimeout(() => setReceiptSaved(false), 5000);
    } catch (error) {
      console.error("PDF Generation Error:", error);
      setReceiptMsg("Could not generate PDF receipt. Please try again.");
    }
  };

  if (loading)
    return (
      <div className="h-screen flex items-center justify-center bg-[#030712] text-gray-400">
        Loading order summary...
      </div>
    );

  if (!payload.items || payload.items.length === 0)
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#030712] text-gray-400 p-4 text-center">
        <ShieldCheck size={42} className="mb-4 text-cyan-500/40" />
        <p className="font-bold tracking-widest text-xs uppercase text-white">
          No Active Order Receipt Found
        </p>
        <p className="text-xs text-slate-500 mt-1.5 max-w-xs">
          You can view all previously placed orders in your Order History or return to the Marketplace.
        </p>
        <div className="flex flex-wrap justify-center gap-3 mt-6">
          <button
            onClick={() => navigate("/products", { replace: true })}
            className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Go to Marketplace
          </button>
          <button
            onClick={() => navigate("/order-history", { replace: true })}
            className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            View Order History
          </button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#020617] p-4 py-8 overflow-x-hidden relative font-sans">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-600/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-amber-600/10 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg bg-[#0f172a]/85 backdrop-blur-3xl border border-white/10 rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-cyan-500 to-emerald-500" />

        {/* Prominent DEMO / TEST MODE Banner */}
        <DemoModeBanner className="mb-6" />

        <div className="flex justify-center mb-4">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="bg-amber-500/10 p-3 rounded-2xl border border-amber-500/25"
          >
            <CheckCircle2 size={38} className="text-amber-400" />
          </motion.div>
        </div>

        <div className="text-center mb-6">
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight italic uppercase">
            {demo ? "DEMO ORDER PLACED (TEST MODE)" : "ORDER CONFIRMED"}
          </h2>
          <p className="text-gray-400 text-[11px] font-bold uppercase tracking-[0.2em] mt-1.5">
            {demo
              ? "Simulated order recorded — No real payment charged"
              : "Order process complete"}
          </p>
        </div>

        <div className="space-y-3 mb-6">
          <div className="bg-black/40 border border-white/5 rounded-2xl p-4 flex justify-between items-center shadow-inner">
            <span className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">
              Demo Total Amount
            </span>
            <span className="text-white font-black text-lg">
              Rs {Number(payload.total || 0).toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-black/40 border border-white/5 rounded-2xl p-3 shadow-inner">
              <span className="block text-gray-500 text-[9px] font-bold uppercase mb-1 tracking-widest">
                Payment Method
              </span>
              <span className="text-gray-200 text-xs font-bold uppercase truncate block">
                {payload.paymentMethod || "Demo Payment"}
              </span>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-2xl p-3 shadow-inner">
              <span className="block text-gray-500 text-[9px] font-bold uppercase mb-1 tracking-widest">
                Order ID
              </span>
              <span className="text-cyan-400 text-xs font-mono font-bold truncate block">
                {payload.orderNumber || payload.transactionId || "DEMO-ORDER"}
              </span>
            </div>
          </div>

          <div className="bg-black/40 border border-white/5 rounded-2xl p-3 shadow-inner">
            <span className="block text-gray-500 text-[9px] font-bold uppercase mb-1 tracking-widest">
              Demo Transaction Reference
            </span>
            <span className="text-amber-300 text-xs font-mono font-bold break-all">
              {payload.transactionId || "N/A"}
            </span>
          </div>
        </div>

        {/* Receipt Confirmation Message */}
        {receiptMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <Check size={15} className="shrink-0 text-emerald-400" />
            <span>{receiptMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            onClick={() => navigate("/products", { replace: true })}
            className="w-full py-3.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-2xl font-black text-xs tracking-widest transition-all flex items-center justify-center gap-2 group active:scale-95 shadow-xl cursor-pointer"
          >
            CONTINUE SHOPPING{" "}
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            onClick={() => navigate("/order-history", { replace: true })}
            className="w-full py-3.5 bg-white/5 hover:bg-white/10 text-slate-200 rounded-2xl font-bold text-xs tracking-widest border border-white/10 transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
          >
            <Receipt size={14} /> VIEW ORDER HISTORY
          </button>

          <button
            onClick={generatePDF}
            className={`w-full py-3.5 rounded-2xl font-bold text-[11px] tracking-widest border transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg cursor-pointer ${
              receiptSaved
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-gray-800/40 hover:bg-gray-800/60 text-gray-300 hover:text-white border-white/5"
            }`}
          >
            {receiptSaved ? (
              <>
                <Check size={15} /> RECEIPT SAVED (PDF DOWNLOADED)
              </>
            ) : (
              <>
                <Download size={14} /> SAVE RECEIPT (PDF)
              </>
            )}
          </button>
        </div>

        <div className="mt-6 flex justify-center items-center gap-2 opacity-60">
          <span className="text-[9px] font-bold text-amber-300 tracking-[0.2em] uppercase">
            TEST MODE — NO REAL MONEY CHARGED
          </span>
        </div>
      </motion.div>
    </div>
  );
}

export default Success;
