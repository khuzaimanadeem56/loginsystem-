import { useState, useEffect, useRef } from "react";
import {
  Mail,
  MessageCircle,
  HelpCircle,
  Send,
  X,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL as API } from "../config/api";
import { getStoredUser } from "../utils/auth";
import { formatDateTimePK } from "../utils/formatters";

const WELCOME_MESSAGE =
  "Welcome to Khuzi Xcessories Live Support! How can we help you today? Send us your message below and our team will assist you.";

function HelpWidget() {
  const [open, setOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [text, setText] = useState("");

  const user = getStoredUser() || { email: "guest", name: "Guest" };
  const pollRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatOpen]);

  const fetchMessages = async (showSpinner = false) => {
    try {
      if (showSpinner) setLoadingMsgs(true);
      const res = await fetch(
        `${API}/help/messages?email=${encodeURIComponent(user.email)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      setMessages(Array.isArray(data) ? data : []);
    } catch {
      // Ignore transient poll errors
    } finally {
      if (showSpinner) setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    if (chatOpen) {
      fetchMessages(true);
      pollRef.current = setInterval(() => fetchMessages(false), 4000);
    } else {
      if (pollRef.current) clearInterval(pollRef.current);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [chatOpen]);

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setSendError("");
    const payload = {
      userEmail: user.email || "guest",
      userName: user.name || "Guest",
      message: trimmed,
      from: "user",
    };

    try {
      const res = await fetch(`${API}/help/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to send message.");
      const j = await res.json();
      setMessages((prev) => {
        const next = [...prev];
        if (j.msg) next.push(j.msg);
        if (j.autoReply) next.push(j.autoReply);
        return next;
      });
      setText("");
    } catch (e) {
      console.error(e);
      setSendError("Could not send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 sm:bottom-8 right-4 sm:right-8 z-[9999] font-sans">
      {/* CIRCLE HELP BUTTON */}
      <motion.button
        whileHover={{ scale: 1.05, boxShadow: "0 0 20px rgba(6, 182, 212, 0.3)" }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((o) => !o)}
        className="w-12 h-12 sm:w-15 sm:h-15 bg-[#0d1117] text-white rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex items-center justify-center border border-white/10 group relative cursor-pointer"
        aria-label="Support Help"
      >
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <AnimatePresence mode="wait">
          {open ? (
            <motion.div
              key="close"
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 90 }}
            >
              <X size={20} className="text-slate-400" />
            </motion.div>
          ) : (
            <motion.div
              key="help"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center"
            >
              <HelpCircle size={22} className="text-cyan-500" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* SUPPORT HUB DROPDOWN */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.92, transformOrigin: "bottom right" }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.92 }}
            className="absolute bottom-16 sm:bottom-20 right-0 w-60 bg-[#0d1117]/95 backdrop-blur-2xl border border-white/10 rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.7)]"
          >
            <div className="flex flex-col gap-2">
              <div className="px-2 mb-2">
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em]">
                  Support Hub
                </p>
              </div>

              <CompactLink
                icon={<Mail size={16} />}
                label="Direct Email"
                href="mailto:khuzi56@gmail.com"
                color="text-cyan-400"
              />

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setChatOpen(true);
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-white/5 border border-transparent transition-all group text-left cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <span className="text-cyan-400 opacity-80 group-hover:opacity-100 transition-opacity">
                    <MessageCircle size={16} />
                  </span>
                  <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
                    Live Help
                  </span>
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </button>

              <div className="pt-2 border-t border-white/5 mt-1 flex justify-between items-center px-2">
                <span className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">
                  Protocol
                </span>
                <span className="text-[8px] font-mono text-cyan-500/80">KX-v2.5</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE HELP CHAT MODAL */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            className="fixed bottom-16 sm:bottom-24 right-4 sm:right-8 w-[calc(100vw-2rem)] sm:w-80 md:w-[24rem] h-[28rem] sm:h-[30rem] max-h-[82vh] bg-[#020617] border border-white/10 rounded-3xl sm:rounded-[2rem] flex flex-col overflow-hidden z-[10000] shadow-[0_40px_80px_rgba(0,0,0,0.65)]"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 bg-[#0d1117] border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-cyan-600/10 rounded-xl flex items-center justify-center">
                  <HelpCircle size={18} className="text-cyan-500" />
                </div>
                <div>
                  <span className="block text-[10px] font-black text-white uppercase tracking-widest">
                    Live Support
                  </span>
                  <span className="block text-[9px] text-emerald-400 font-bold uppercase tracking-tight">
                    Online — Instant Reply
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="text-slate-400 hover:text-white transition-colors bg-white/5 p-2 rounded-full cursor-pointer"
                aria-label="Close Live Help"
              >
                <X size={16} />
              </button>
            </div>

            {/* Messages Area — Always opens with a clear Welcome Message */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {/* Instant Welcome Message */}
              <div className="flex justify-start">
                <div className="max-w-[88%] px-3.5 py-2.5 rounded-2xl text-[12px] font-medium leading-relaxed bg-[#161b22] text-slate-200 border border-cyan-500/20">
                  <span className="block text-[9px] font-black uppercase tracking-wider text-cyan-400 mb-1">
                    Khuzi Support
                  </span>
                  {WELCOME_MESSAGE}
                </div>
              </div>

              {loadingMsgs ? (
                <div className="flex items-center justify-center py-6 text-slate-500 text-xs gap-2">
                  <Loader2 size={14} className="animate-spin text-cyan-500" />
                  <span>Loading conversation...</span>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={m._id || idx}
                    className={`flex ${
                      m.from === "admin" ? "justify-start" : "justify-end"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[12px] font-medium leading-relaxed ${
                        m.from === "admin"
                          ? "bg-[#161b22] text-slate-200 border border-white/10"
                          : "bg-cyan-600 text-white"
                      }`}
                    >
                      {m.from === "admin" && (
                        <span className="block text-[9px] font-black uppercase tracking-wider text-cyan-400 mb-0.5">
                          {m.userName || "Support"}
                        </span>
                      )}
                      <p className="break-words">{m.message}</p>
                      {m.createdAt && (
                        <span
                          className={`block text-[9px] mt-1 ${
                            m.from === "admin" ? "text-slate-500" : "text-cyan-100/75"
                          }`}
                        >
                          {formatDateTimePK(m.createdAt)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sendError && (
                <p className="text-[11px] text-rose-400 text-center font-semibold">
                  {sendError}
                </p>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3 sm:p-4 bg-[#0d1117] border-t border-white/5">
              <div className="flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Type your message..."
                  disabled={sending}
                  className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-500/50 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={sending || !text.trim()}
                  onClick={send}
                  aria-label="Send message"
                  className="bg-cyan-600 w-10 h-10 rounded-xl text-white hover:bg-cyan-500 transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {sending ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Send size={15} />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CompactLink({ icon, label, href, color }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between p-3 rounded-2xl hover:bg-white/5 border border-transparent transition-all group"
    >
      <div className="flex items-center gap-4">
        <span className={`${color} opacity-80 group-hover:opacity-100 transition-opacity`}>
          {icon}
        </span>
        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
          {label}
        </span>
      </div>
      <ExternalLink size={10} className="text-slate-600 group-hover:text-slate-400" />
    </a>
  );
}

export default HelpWidget;
