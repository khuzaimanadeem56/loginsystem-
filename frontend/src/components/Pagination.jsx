import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  const getPages = () => {
    const pages = [];
    const maxVisible = 5;
    let from = Math.max(1, currentPage - 2);
    let to = Math.min(totalPages, from + maxVisible - 1);
    if (to - from + 1 < maxVisible) {
      from = Math.max(1, to - maxVisible + 1);
    }
    for (let p = from; p <= to; p++) pages.push(p);
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 pb-6 border-t border-white/10">
      <p className="text-xs text-slate-400 font-medium">
        Showing <span className="text-white font-bold">{start}</span>–
        <span className="text-white font-bold">{end}</span> of{" "}
        <span className="text-white font-bold">{totalItems}</span>
      </p>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft size={14} /> Prev
        </button>

        {getPages().map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            className={`w-8 h-8 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              page === currentPage
                ? "bg-cyan-600 border-cyan-500 text-white"
                : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
