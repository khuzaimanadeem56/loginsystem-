import { AlertTriangle } from "lucide-react";
import { DEMO_NOTICE_TITLE, DEMO_NOTICE_TEXT } from "../services/paymentService";

export default function DemoModeBanner({ compact = false, className = "" }) {
  return (
    <div
      role="status"
      className={`rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-200 ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3.5 sm:px-5 sm:py-4"
      } ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
          <AlertTriangle size={compact ? 15 : 18} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
            {DEMO_NOTICE_TITLE}
          </p>
          <p className="text-[11px] sm:text-xs text-amber-100/85 mt-0.5 leading-relaxed">
            {DEMO_NOTICE_TEXT}
          </p>
        </div>
      </div>
    </div>
  );
}
