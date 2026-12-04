import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, CheckCircle2, AlertCircle, Loader2, ArrowLeft, ShieldCheck } from "lucide-react";
import { getApiUrl } from "../config/api";
import { validatePasswordPolicy, getPasswordRequirements } from "../utils/auth";

function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const reqs = getPasswordRequirements(password);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(getApiUrl(`/auth/reset-password/${encodeURIComponent(token || "")}`));
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data?.valid) {
          setTokenValid(true);
          setAccountEmail(data.email || "");
        } else {
          setTokenValid(false);
          setError(data?.message || "This reset link is invalid or has expired.");
        }
      } catch {
        if (!active) return;
        setTokenValid(false);
        setError("Unable to verify reset link. Please check your connection.");
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const policyError = validatePasswordPolicy(password);
    if (policyError) {
      setError(policyError);
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter both fields.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/auth/reset-password/${encodeURIComponent(token || "")}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSuccessMsg(data?.message || "Password reset successfully! Redirecting to Sign In...");
        setTimeout(() => navigate("/login", { replace: true }), 1800);
      } else {
        setError(data?.message || "Failed to reset password. Please request a new link.");
      }
    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#0F111A] p-4 sm:p-6 md:p-8 relative overflow-x-hidden font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      <div className="absolute -top-40 -left-40 w-[420px] h-[420px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-[420px] h-[420px] bg-cyan-600/8 rounded-full blur-[140px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-[460px] bg-[#1A1D2B] border border-white/10 rounded-[2rem] shadow-[0_30px_80px_rgba(0,0,0,0.6)] p-7 sm:p-10 relative z-10"
      >
        <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-5">
          <ShieldCheck size={24} />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Reset Password
        </h1>

        {checking ? (
          <div className="py-12 flex flex-col items-center gap-3 text-slate-400 text-xs">
            <Loader2 size={28} className="animate-spin text-cyan-400" />
            <span>Verifying reset link...</span>
          </div>
        ) : !tokenValid ? (
          <div className="mt-5 space-y-5">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 leading-relaxed">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
              <span>{error || "This reset link is invalid or has expired."}</span>
            </div>
            <Link
              to="/forgot-password"
              className="block w-full text-center bg-cyan-600 hover:bg-cyan-500 text-white py-3 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-400 mt-1.5">
              {accountEmail
                ? `Choose a new strong password for ${accountEmail}.`
                : "Choose a new strong password for your account."}
            </p>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-medium"
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </motion.div>
              )}
              {successMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2 font-medium"
                >
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                  <span>{successMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <div className="group relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 focus-within:border-cyan-500/60 transition-all">
                  <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center">
                    <Lock size={17} />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New Password (min. 8 chars, letters & numbers)"
                    required
                    className="w-full py-3 pr-16 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-[11px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {/* Live password rules */}
                <div className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-[10px] font-semibold">
                  <span className={reqs.minLength ? "text-emerald-400" : "text-slate-500"}>
                    {reqs.minLength ? "✓" : "•"} 8+ characters
                  </span>
                  <span className={reqs.hasLetter ? "text-emerald-400" : "text-slate-500"}>
                    {reqs.hasLetter ? "✓" : "•"} 1 letter
                  </span>
                  <span className={reqs.hasNumber ? "text-emerald-400" : "text-slate-500"}>
                    {reqs.hasNumber ? "✓" : "•"} 1 number
                  </span>
                </div>
              </div>

              <div className="group relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 focus-within:border-cyan-500/60 transition-all">
                <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center">
                  <Lock size={17} />
                </div>
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm New Password"
                  required
                  className="w-full py-3 pr-16 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 text-[11px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || Boolean(successMsg)}
                className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-3 px-4 rounded-xl font-bold text-xs sm:text-sm shadow-lg shadow-cyan-900/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Updating password...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </form>
          </>
        )}

        <div className="mt-6 pt-5 border-t border-white/5 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

export default ResetPassword;
