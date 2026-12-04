import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import {
  Star,
  Send,
  Sparkles,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL as API } from "../config/api";
import { getStoredUser, updateStoredUser } from "../utils/auth";
import { formatDatePK } from "../utils/formatters";

function Reviews() {
  const stored = getStoredUser();
  const [form, setForm] = useState({
    rating: 0,
    name: stored?.name || "",
    title: "",
    comment: "",
  });
  const [myReviews, setMyReviews] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Prefill name & load user's own submitted reviews
  useEffect(() => {
    if (stored?._id && !stored?.name) {
      fetch(`${API}/auth/profile/${stored._id}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((profile) => {
          if (profile && profile.name) {
            setForm((f) => ({ ...f, name: profile.name }));
            updateStoredUser({ ...stored, name: profile.name });
          }
        })
        .catch(() => {});
    }

    if (stored?._id) {
      setLoadingList(true);
      fetch(`${API}/reviews?userId=${encodeURIComponent(stored._id)}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          setMyReviews(Array.isArray(data) ? data : []);
          setLoadingList(false);
        })
        .catch(() => {
          setMyReviews([]);
          setLoadingList(false);
        });
    } else {
      setLoadingList(false);
    }
  }, [stored?._id]);

  const submitReview = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (!form.name.trim() || !form.title.trim() || !form.comment.trim() || form.rating === 0) {
      setFeedback({
        type: "error",
        text: "Please complete all fields and select a star rating before submitting.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: stored?._id || null,
          name: form.name.trim(),
          title: form.title.trim(),
          comment: form.comment.trim(),
          rating: form.rating,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "Failed to submit review.");
      }

      if (data.review) {
        setMyReviews((prev) => [data.review, ...prev]);
      }

      setFeedback({
        type: "success",
        text:
          data?.message ||
          "Thank you! Your review has been submitted and saved.",
      });
      setForm((f) => ({ ...f, rating: 0, title: "", comment: "" }));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Unable to submit review. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712] text-slate-200">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full relative overflow-hidden min-w-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/10 blur-[120px] rounded-full pointer-events-none" />

        <Navbar user={stored} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 relative z-10 custom-scrollbar">
          <div className="max-w-5xl mx-auto space-y-10 pb-10">
            {/* Top Grid: Branding + Form */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-bold uppercase tracking-widest">
                  <Sparkles size={14} /> Community Feedback
                </div>
                <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight uppercase italic">
                  Your Voice <br />
                  <span className="text-cyan-500 text-4xl sm:text-6xl">Matters.</span>
                </h1>
                <p className="text-slate-400 text-sm sm:text-base max-w-md leading-relaxed">
                  Share your experience with Khuzi Xcessories. Your submitted reviews appear directly below.
                </p>
              </motion.div>

              {/* Form Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative group"
              >
                <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-3xl blur opacity-20 group-hover:opacity-35 transition duration-700 pointer-events-none" />

                <div className="relative bg-[#0b1120]/90 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl sm:rounded-3xl p-5 sm:p-8">
                  <form onSubmit={submitReview} className="space-y-4" noValidate>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-cyan-500/20 rounded-lg text-cyan-400">
                        <MessageSquare size={20} />
                      </div>
                      <h2 className="text-xl font-bold text-white uppercase tracking-tight">
                        Post a Review
                      </h2>
                    </div>

                    <AnimatePresence>
                      {feedback.text && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                            feedback.type === "success"
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                          }`}
                        >
                          {feedback.type === "success" ? (
                            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle size={15} className="shrink-0 mt-0.5" />
                          )}
                          <span>{feedback.text}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="space-y-3.5">
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Full Name"
                        className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-cyan-500/60 transition-all placeholder:text-slate-500 text-sm font-medium"
                        required
                      />

                      <input
                        type="text"
                        placeholder="Review Headline (e.g. Excellent Product!)"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-cyan-500/60 transition-all placeholder:text-slate-500 text-sm font-medium"
                        required
                      />

                      <textarea
                        value={form.comment}
                        onChange={(e) => setForm({ ...form, comment: e.target.value })}
                        className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-cyan-500/60 transition-all placeholder:text-slate-500 text-sm font-medium resize-none"
                        rows="3"
                        placeholder="Tell us about your experience..."
                        required
                      />
                    </div>

                    {/* Star Rating */}
                    <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col items-center gap-2.5">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                        Select Rating {form.rating > 0 ? `(${form.rating}/5)` : ""}
                      </span>
                      <div className="flex gap-3">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <motion.button
                            whileHover={{ scale: 1.2 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            key={star}
                            onClick={() => setForm({ ...form, rating: star })}
                            className="focus:outline-none cursor-pointer"
                            aria-label={`Rate ${star} out of 5`}
                          >
                            <Star
                              className={`transition-all duration-200 ${
                                form.rating >= star
                                  ? "text-yellow-400 fill-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]"
                                  : "text-slate-600 hover:text-slate-400"
                              }`}
                              size={26}
                            />
                          </motion.button>
                        ))}
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={submitting}
                      className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black py-3.5 rounded-2xl transition-all shadow-xl flex items-center justify-center gap-2.5 uppercase tracking-[0.15em] text-xs cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Submitting Review...</span>
                        </>
                      ) : (
                        <>
                          <span>Submit Review</span>
                          <Send size={15} className="rotate-12" />
                        </>
                      )}
                    </motion.button>
                  </form>
                </div>
              </motion.div>
            </div>

            {/* MY SUBMITTED REVIEWS LIST */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-xl font-black text-white uppercase italic tracking-tight">
                    My <span className="text-cyan-500">Reviews</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {myReviews.length}{" "}
                    {myReviews.length === 1 ? "review" : "reviews"} submitted by you
                  </p>
                </div>
              </div>

              {loadingList ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-32 rounded-2xl bg-[#0b1120] border border-white/5 animate-pulse"
                    />
                  ))}
                </div>
              ) : myReviews.length === 0 ? (
                <div className="py-12 px-6 text-center bg-[#0b1120]/60 border border-dashed border-white/10 rounded-3xl">
                  <Star size={32} className="mx-auto text-slate-700 mb-3" />
                  <p className="text-sm font-bold text-slate-300">
                    You haven&apos;t submitted any reviews yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Use the form above to share your feedback and it will appear right here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myReviews.map((r) => (
                    <div
                      key={r._id}
                      className="bg-[#0b1120]/80 border border-white/10 rounded-2xl p-5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={14}
                              className={
                                star <= r.rating
                                  ? "text-yellow-400 fill-yellow-400"
                                  : "text-slate-700"
                              }
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          {formatDatePK(r.createdAt)}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-white break-words">
                        {r.title}
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                        &ldquo;{r.comment}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Reviews;
