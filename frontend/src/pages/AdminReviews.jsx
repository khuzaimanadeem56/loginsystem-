import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Trash2,
  UserCircle,
  Loader2,
  X,
  ChevronDown,
  ChevronUp,
  Eye,
} from "lucide-react";
import Swal from "sweetalert2";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser, isAdminUser } from "../utils/auth";
import { formatDatePK } from "../utils/formatters";
import { cachedFetchJson, invalidateCache } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const REVIEWS_PAGE_SIZE = 9;

function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState({});
  const [selectedReview, setSelectedReview] = useState(null);
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState(null);
  const user = getStoredUser();

  useEffect(() => {
    if (!user || !isAdminUser(user)) {
      window.location.replace("/dashboard");
      return;
    }
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      // Fetch reviews and users in parallel (2 requests instead of N+1!)
      const [revRes, usrRes] = await Promise.allSettled([
        cachedFetchJson(`${API}/reviews`, { ttlMs: 30000 }),
        cachedFetchJson(`${API}/auth/users`, { ttlMs: 45000 }),
      ]);

      const data =
        revRes.status === "fulfilled" && Array.isArray(revRes.value)
          ? revRes.value
          : [];
      const allUsers =
        usrRes.status === "fulfilled" && Array.isArray(usrRes.value)
          ? usrRes.value
          : [];

      const usersMap = {};
      allUsers.forEach((u) => {
        if (u?._id) usersMap[u._id] = u;
      });

      const merged = data.map((r) => ({
        ...r,
        userImage:
          r.userId && usersMap[r.userId]?.image
            ? getImageUrl(usersMap[r.userId].image)
            : null,
        userName:
          r.name ||
          (r.userId && usersMap[r.userId] ? usersMap[r.userId].name : "User"),
      }));

      setReviews(merged);
    } catch (error) {
      console.error("Error fetching reviews:", error);
    } finally {
      setLoading(false);
    }
  };

  const deleteReview = async (review) => {
    const confirm = await Swal.fire({
      title: "Delete Review?",
      text: `Are you sure you want to permanently delete "${review.title || "this review"}" by ${review.userName}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#475569",
      confirmButtonText: "Yes, delete review",
      background: "#020617",
      color: "#fff",
    });

    if (!confirm.isConfirmed) return;

    setDeletingId(review._id);
    try {
      const res = await fetch(`${API}/reviews/${review._id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "Failed to delete review.");
      }

      setReviews((prev) => prev.filter((r) => r._id !== review._id));
      invalidateCache("/reviews");
      if (selectedReview?._id === review._id) setSelectedReview(null);

      Swal.fire({
        title: "Deleted!",
        text: "Review has been permanently removed.",
        icon: "success",
        timer: 1500,
        showConfirmButton: false,
        background: "#020617",
        color: "#fff",
      });
    } catch (err) {
      Swal.fire({
        title: "Delete Failed",
        text: err.message || "Could not delete review.",
        icon: "error",
        background: "#020617",
        color: "#fff",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#030712] text-white scroll-smooth">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <div className="mb-8">
            <motion.h1
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
            >
              User <span className="text-cyan-500">Feedback</span>
            </motion.h1>
            <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
              Manage and moderate all customer reviews ({reviews.length})
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-10">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-56 rounded-2xl bg-[#111827] border border-gray-800 animate-pulse"
                />
              ))}
            </div>
          ) : reviews.length > 0 ? (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-6">
              {reviews
                .slice((page - 1) * REVIEWS_PAGE_SIZE, page * REVIEWS_PAGE_SIZE)
                .map((r) => {
                const isExpanded = Boolean(expandedIds[r._id]);
                const isLong =
                  (r.comment || "").length > 110 || (r.title || "").length > 40;

                return (
                  <div
                    key={r._id}
                    className="bg-[#111827] border border-gray-800 rounded-2xl p-5 shadow-lg hover:border-cyan-500/30 transition-all flex flex-col relative group"
                  >
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {r.userImage ? (
                          <img
                            src={r.userImage}
                            alt={r.userName}
                            loading="lazy"
                            className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                          />
                        ) : (
                          <UserCircle size={36} className="text-gray-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-white truncate">
                            {r.userName}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {formatDatePK(r.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setSelectedReview(r)}
                          title="Read full review"
                          className="p-1.5 bg-white/5 text-slate-400 hover:bg-cyan-600 hover:text-white rounded-lg transition-all cursor-pointer"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => deleteReview(r)}
                          disabled={deletingId === r._id}
                          title="Delete review"
                          className="p-1.5 bg-rose-900/20 text-rose-500 hover:bg-rose-600 hover:text-white rounded-lg transition-all cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === r._id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-0.5 mb-3">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={14}
                          className={
                            star <= r.rating
                              ? "fill-yellow-500 text-yellow-500"
                              : "text-gray-700"
                          }
                        />
                      ))}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h2
                        className={`text-base font-bold mb-2 break-words ${
                          isExpanded ? "" : "line-clamp-1"
                        }`}
                      >
                        {r.title}
                      </h2>
                      <p
                        className={`text-gray-300 text-xs italic leading-relaxed break-words ${
                          isExpanded ? "" : "line-clamp-3"
                        }`}
                      >
                        &ldquo;{r.comment}&rdquo;
                      </p>

                      {isLong && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(r._id)}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              Show less <ChevronUp size={13} />
                            </>
                          ) : (
                            <>
                              Read full review <ChevronDown size={13} />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-800/50 flex justify-between items-center">
                      <span className="text-[10px] text-cyan-500 font-bold uppercase">
                        Verified Feedback
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedReview(r)}
                        className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider cursor-pointer"
                      >
                        Open Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <Pagination
              currentPage={page}
              totalItems={reviews.length}
              pageSize={REVIEWS_PAGE_SIZE}
              onPageChange={setPage}
            />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 border border-dashed border-gray-800 rounded-2xl">
              <p className="text-gray-500 font-bold uppercase text-xs tracking-widest">
                No reviews found
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Full Review Detail Modal */}
      <AnimatePresence>
        {selectedReview && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedReview(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#0f172a] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedReview.userImage ? (
                    <img
                      src={selectedReview.userImage}
                      alt={selectedReview.userName}
                      className="w-11 h-11 rounded-full object-cover border border-cyan-500/40"
                    />
                  ) : (
                    <UserCircle size={42} className="text-slate-500" />
                  )}
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {selectedReview.userName}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Posted on {formatDatePK(selectedReview.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedReview(null)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={16}
                    className={
                      star <= selectedReview.rating
                        ? "fill-yellow-500 text-yellow-500"
                        : "text-gray-700"
                    }
                  />
                ))}
              </div>

              <div>
                <h4 className="text-lg font-black text-white break-words">
                  {selectedReview.title}
                </h4>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap break-words">
                  {selectedReview.comment}
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  onClick={() => setSelectedReview(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => deleteReview(selectedReview)}
                  disabled={deletingId === selectedReview._id}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={13} /> Delete Review
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default AdminReviews;
