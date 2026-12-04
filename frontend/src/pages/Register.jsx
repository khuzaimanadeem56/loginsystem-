import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { getApiUrl } from "../config/api";
import {
  validatePasswordPolicy,
  getPasswordRequirements,
  saveSession,
  isAdminUser,
} from "../utils/auth";
import GoogleAuthButton from "../components/GoogleAuthButton";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Default UNCHECKED: user must explicitly accept Terms & Conditions
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [successMode, setSuccessMode] = useState("register"); // "register" | "google"
  const navigate = useNavigate();

  const reqs = getPasswordRequirements(password);
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const getPasswordStrength = () => {
    if (!password) return { score: 0, label: "", color: "bg-white/10", text: "" };
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Za-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password) && password.length >= 10) score += 1;

    switch (score) {
      case 1:
        return { score: 25, label: "Weak", color: "bg-rose-500", text: "text-rose-400" };
      case 2:
        return { score: 50, label: "Fair", color: "bg-amber-500", text: "text-amber-400" };
      case 3:
        return { score: 75, label: "Good", color: "bg-cyan-500", text: "text-cyan-400" };
      case 4:
        return { score: 100, label: "Strong", color: "bg-emerald-500", text: "text-emerald-400" };
      default:
        return { score: 15, label: "Weak", color: "bg-rose-500", text: "text-rose-400" };
    }
  };

  const strength = getPasswordStrength();

  const handleGoogleSuccess = (data) => {
    const loggedUser = {
      ...data.user,
      role: isAdminUser(data.user) ? "admin" : data.user?.role || "user",
    };
    saveSession({ user: loggedUser, token: data.token, remember: true });
    setSuccessMode("google");
    setSuccess(true);
    setTimeout(() => {
      loggedUser.role === "admin"
        ? navigate("/admin/dashboard", { replace: true })
        : navigate("/dashboard", { replace: true });
    }, 1300);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    // Enforce strong password policy BEFORE submitting
    const policyError = validatePasswordPolicy(password);
    if (policyError) {
      setError(policyError);
      return;
    }

    // Confirm password check
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify both password fields.");
      return;
    }

    // Terms & Conditions must be explicitly checked
    if (!agreed) {
      setError("Please agree to the Terms & Conditions before creating an account.");
      return;
    }

    setLoading(true);
    try {
      const endpoint = getApiUrl("/auth/register");

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
          confirmPassword,
        }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = { message: `Server error (${res.status})` };
      }

      if (res.ok && data) {
        setSuccessMode("register");
        setSuccess(true);
        setTimeout(() => navigate("/login", { replace: true }), 1600);
      } else {
        setError(data?.message || "Registration failed. Please try again.");
      }
    } catch (err) {
      console.error("Register request error:", err);
      setError(
        err?.message && !err.message.includes("fetch") && !err.message.includes("Failed")
          ? err.message
          : "Unable to connect to server. Please verify backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full flex flex-col items-center justify-center bg-[#0F111A] px-3 py-5 sm:p-6 lg:p-8 relative overflow-x-clip font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Background ambient glow blobs safely clipped inside fixed viewport layer */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -left-40 w-[380px] h-[380px] bg-cyan-500/10 rounded-full blur-[120px]" />
        <div className="absolute -bottom-40 -right-40 w-[380px] h-[380px] bg-cyan-600/8 rounded-full blur-[140px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[280px] bg-cyan-900/10 rounded-full blur-[100px]" />
      </div>

      {/* Success Modal Overlay */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="bg-[#1A1D2B] border border-cyan-500/20 rounded-3xl p-6 sm:p-8 max-w-sm w-full flex flex-col items-center text-center shadow-2xl shadow-black/50 relative overflow-hidden"
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/30 mb-4 text-white">
                <CheckCircle2 size={36} />
              </div>
              <h3 className="text-xl font-bold text-white tracking-tight">
                {successMode === "google" ? "Signed In with Google!" : "Account Created!"}
              </h3>
              <p className="text-slate-400 text-xs mt-1.5">
                {successMode === "google"
                  ? "Redirecting you to your workspace..."
                  : "Your credentials are registered. Redirecting to sign in..."}
              </p>
              <div className="w-full bg-white/5 h-1.5 rounded-full mt-5 overflow-hidden">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 1.4, ease: "easeInOut" }}
                  className="h-full bg-gradient-to-r from-cyan-400 to-cyan-600"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-[900px] bg-[#1A1D2B] border border-white/5 rounded-3xl sm:rounded-[2.25rem] shadow-[0_30px_80px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col md:flex-row relative z-10 my-auto"
      >
        {/* LEFT PANEL — Cyan 3D Spheres + Welcome Hero */}
        <div className="w-full md:w-[45%] bg-gradient-to-br from-[#0a1628] via-[#0c1f3a] to-[#071221] px-6 py-7 sm:p-8 lg:p-11 text-white relative overflow-hidden flex flex-col justify-between min-h-[210px] md:min-h-[520px] lg:min-h-[580px]">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-cyan-500/15 blur-[80px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-56 h-56 rounded-full bg-cyan-600/10 blur-[70px] pointer-events-none" />

          <div
            className="absolute -bottom-14 -left-12 w-48 h-48 sm:w-56 sm:h-56 rounded-full pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 32% 32%, #67e8f9 0%, #06b6d4 30%, #0891b2 60%, #164e63 100%)",
              boxShadow:
                "0 20px 50px -10px rgba(6,182,212,0.35), inset -6px -6px 18px rgba(0,30,50,0.6)",
            }}
          />

          <div
            className="absolute -bottom-6 -right-10 md:-right-14 w-36 h-36 sm:w-44 sm:h-44 rounded-full z-20 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 32% 32%, #a5f3fc 0%, #22d3ee 30%, #0891b2 60%, #0e4f68 100%)",
              boxShadow:
                "0 25px 55px -8px rgba(6,182,212,0.4), inset -8px -8px 22px rgba(0,30,50,0.65)",
            }}
          />

          <div className="relative z-10 pt-2 sm:pt-3">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-wider uppercase text-white drop-shadow leading-[1.2] italic pr-2">
              Welcome
            </h1>
            <p className="text-[11px] sm:text-xs font-bold tracking-[0.26em] text-cyan-400 uppercase mt-2">
              Join Khuzi Xcessories
            </p>
            <p className="text-xs text-slate-400 leading-relaxed mt-4 max-w-[260px] hidden sm:block">
              Create your account in seconds to unlock full store access, real-time inventory tracking, and seamless checkouts.
            </p>
          </div>

          <div className="relative z-10 mt-6 md:mt-0 flex items-center gap-2 text-[11px] text-cyan-300/70 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Encrypted Registration</span>
          </div>
        </div>

        {/* RIGHT PANEL — Dark Card Register Form */}
        <div className="w-full md:w-[55%] bg-[#1A1D2B] px-6 py-7 sm:p-8 lg:p-11 flex flex-col justify-center relative overflow-hidden">
          <div
            className="absolute -bottom-10 -right-10 w-28 h-28 rounded-full pointer-events-none hidden sm:block opacity-80"
            style={{
              background:
                "radial-gradient(circle at 32% 32%, #a5f3fc 0%, #22d3ee 30%, #0891b2 60%, #0e4f68 100%)",
              boxShadow:
                "0 15px 40px -5px rgba(6,182,212,0.3), inset -5px -5px 14px rgba(0,30,50,0.55)",
            }}
          />

          <div className="relative z-10 max-w-[360px] w-full mx-auto">
            <div className="mb-5">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Sign up
              </h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Fill in your details to create a new workspace account.
              </p>
            </div>

            {/* Error Message Alert */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-medium leading-relaxed"
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Registration Form */}
            <form onSubmit={handleRegister} className="space-y-3.5" noValidate>
              {/* Full Name */}
              <div className="group relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 hover:border-white/20 focus-within:border-cyan-500/60 focus-within:bg-slate-950/80 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-all">
                <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center justify-center transition-colors">
                  <User size={17} />
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="w-full py-2.5 sm:py-3 pr-3.5 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                />
              </div>

              {/* Email */}
              <div className="group relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 hover:border-white/20 focus-within:border-cyan-500/60 focus-within:bg-slate-950/80 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-all">
                <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center justify-center transition-colors">
                  <Mail size={17} />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  required
                  className="w-full py-2.5 sm:py-3 pr-3.5 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                />
              </div>

              {/* Password with Show/Hide + policy checklist */}
              <div className="space-y-1.5">
                <div className="group relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 hover:border-white/20 focus-within:border-cyan-500/60 focus-within:bg-slate-950/80 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-all">
                  <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center justify-center transition-colors">
                    <Lock size={17} />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 8 chars, letter & number)"
                    required
                    className="w-full py-2.5 sm:py-3 pr-16 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-[11px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300 px-1 py-1 transition-colors cursor-pointer select-none"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {password && (
                  <div className="space-y-1 px-1">
                    <div className="flex items-center justify-between">
                      <div className="h-1 flex-1 bg-white/5 rounded-full overflow-hidden mr-2">
                        <div
                          className={`h-full ${strength.color} transition-all duration-300 rounded-full`}
                          style={{ width: `${strength.score}%` }}
                        />
                      </div>
                      <span className={`text-[10px] font-bold ${strength.text}`}>
                        {strength.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-semibold">
                      <span className={reqs.minLength ? "text-emerald-400" : "text-rose-400"}>
                        {reqs.minLength ? "✓" : "✗"} 8+ chars
                      </span>
                      <span className={reqs.hasLetter ? "text-emerald-400" : "text-rose-400"}>
                        {reqs.hasLetter ? "✓" : "✗"} 1 letter
                      </span>
                      <span className={reqs.hasNumber ? "text-emerald-400" : "text-rose-400"}>
                        {reqs.hasNumber ? "✓" : "✗"} 1 number
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <div
                  className={`group relative flex items-center rounded-xl bg-slate-950/60 border transition-all ${
                    passwordsMismatch
                      ? "border-rose-500/60 focus-within:border-rose-500"
                      : "border-white/10 hover:border-white/20 focus-within:border-cyan-500/60 focus-within:ring-1 focus-within:ring-cyan-500/20"
                  }`}
                >
                  <div className="pl-3.5 pr-2 text-slate-500 group-focus-within:text-cyan-400 flex items-center justify-center transition-colors">
                    <Lock size={17} />
                  </div>
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm Password"
                    required
                    className="w-full py-2.5 sm:py-3 pr-16 bg-transparent text-white text-xs sm:text-sm placeholder-slate-500 outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 text-[11px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300 px-1 py-1 transition-colors cursor-pointer select-none"
                  >
                    {showConfirmPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {passwordsMismatch && (
                  <p className="text-[10px] text-rose-400 font-semibold px-1">
                    Passwords do not match.
                  </p>
                )}
              </div>

              {/* Terms Checkbox (Unchecked by default) */}
              <div className="pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-400 hover:text-slate-200 transition-colors">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-white/20 accent-cyan-500 cursor-pointer"
                  />
                  <span>I agree to Terms &amp; Conditions</span>
                </label>
              </div>

              {/* Primary Sign Up Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white py-3 px-4 rounded-xl font-bold text-xs sm:text-sm shadow-lg shadow-cyan-900/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <span>Sign up</span>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-4">
              <div className="border-t border-white/10 w-full" />
              <span className="bg-[#1A1D2B] px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500 absolute">
                Or
              </span>
            </div>

            {/* Real Google OAuth Sign Up Button */}
            <GoogleAuthButton
              mode="signup"
              rememberMe={true}
              disabled={loading}
              onSuccess={handleGoogleSuccess}
              onError={setError}
            />

            {/* Footer Nav */}
            <div className="mt-4 text-center text-xs text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-bold text-cyan-400 hover:text-cyan-300 ml-1 transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default Register;
