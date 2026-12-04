import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Lock,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Shield,
} from "lucide-react";
import { getApiUrl } from "../config/api";
import {
  getStoredUser,
  validatePasswordPolicy,
  getPasswordRequirements,
} from "../utils/auth";

function Settings() {
  const user = getStoredUser();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("theme") || "dark";
    } catch {
      return "dark";
    }
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

  const reqs = getPasswordRequirements(newPassword);

  useEffect(() => {
    const syncTheme = () => {
      setTheme(
        document.documentElement.classList.contains("light-theme")
          ? "light"
          : "dark"
      );
    };
    window.addEventListener("theme-change", syncTheme);
    return () => window.removeEventListener("theme-change", syncTheme);
  }, []);

  const applyTheme = (nextTheme) => {
    setTheme(nextTheme);
    if (nextTheme === "light") {
      document.documentElement.classList.add("light-theme");
      document.documentElement.classList.remove("dark-theme");
    } else {
      document.documentElement.classList.add("dark-theme");
      document.documentElement.classList.remove("light-theme");
    }
    try {
      localStorage.setItem("theme", nextTheme);
      window.dispatchEvent(new Event("theme-change"));
    } catch {}
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess("");

    if (!user?._id) {
      setPwError("Session unavailable. Please sign in again.");
      return;
    }

    const policyErr = validatePasswordPolicy(newPassword);
    if (policyErr) {
      setPwError(policyErr);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwError("New password and confirm password do not match.");
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch(getApiUrl(`/auth/change-password/${user._id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwError(data?.message || "Could not update password.");
      } else {
        setPwSuccess(data?.message || "Password updated successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwError("Unable to reach server. Please try again.");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#0F111A] text-slate-200 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 custom-scrollbar">
          <div className="max-w-4xl mx-auto space-y-6 pb-10">
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase italic"
              >
                Account <span className="text-cyan-500">Settings</span>
              </motion.h1>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1">
                Manage profile preferences, password, and display theme
              </p>
            </div>

            {/* 1. Profile Summary Card */}
            <div className="bg-[#1A1D2B] border border-white/10 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                  <User size={22} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white truncate">
                    {user?.name || "User"}
                  </h2>
                  <p className="text-xs text-slate-400 truncate">{user?.email}</p>
                  <span className="inline-block mt-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    {user?.role === "admin" ? "Administrator" : "Standard Account"}
                  </span>
                </div>
              </div>
              <button
                onClick={() => navigate("/profile")}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-cyan-600 border border-white/10 hover:border-cyan-500 text-xs font-bold uppercase tracking-wider text-white transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                Edit Profile <ArrowRight size={14} />
              </button>
            </div>

            {/* 2. Theme / Appearance Card */}
            <div className="bg-[#1A1D2B] border border-white/10 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
                  {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">
                    Appearance &amp; Theme
                  </h3>
                  <p className="text-xs text-slate-400">
                    Switch between Dark Mode and Light Mode across the portal.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => applyTheme("dark")}
                  className={`p-4 rounded-2xl border flex items-center justify-center gap-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    theme === "dark"
                      ? "bg-cyan-500/15 border-cyan-500 text-cyan-300"
                      : "bg-black/20 border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  <Moon size={16} /> Dark Theme
                </button>
                <button
                  type="button"
                  onClick={() => applyTheme("light")}
                  className={`p-4 rounded-2xl border flex items-center justify-center gap-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    theme === "light"
                      ? "bg-cyan-500/15 border-cyan-500 text-cyan-400"
                      : "bg-black/20 border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  <Sun size={16} /> Light Theme
                </button>
              </div>
            </div>

            {/* 3. Change Password Card */}
            <div className="bg-[#1A1D2B] border border-white/10 rounded-3xl p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
                  <Shield size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">
                    Change Password
                  </h3>
                  <p className="text-xs text-slate-400">
                    Password must be at least 8 characters with at least 1 letter and 1 number.
                  </p>
                </div>
              </div>

              <AnimatePresence>
                {pwError && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2"
                  >
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{pwError}</span>
                  </motion.div>
                )}
                {pwSuccess && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2"
                  >
                    <CheckCircle2 size={15} className="shrink-0" />
                    <span>{pwSuccess}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                    Current Password
                  </label>
                  <div className="relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 focus-within:border-cyan-500/60">
                    <Lock size={15} className="ml-3.5 text-slate-500 shrink-0" />
                    <input
                      type={showCurrent ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password (leave blank if Google-only account)"
                      className="w-full py-2.5 px-3 pr-14 bg-transparent text-white text-sm outline-none placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute right-3 text-[10px] font-bold uppercase text-cyan-400 cursor-pointer"
                    >
                      {showCurrent ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                      New Password
                    </label>
                    <div className="relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 focus-within:border-cyan-500/60">
                      <Lock size={15} className="ml-3.5 text-slate-500 shrink-0" />
                      <input
                        type={showNew ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars, letter & number"
                        className="w-full py-2.5 px-3 pr-14 bg-transparent text-white text-sm outline-none placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        className="absolute right-3 text-[10px] font-bold uppercase text-cyan-400 cursor-pointer"
                      >
                        {showNew ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative flex items-center rounded-xl bg-slate-950/60 border border-white/10 focus-within:border-cyan-500/60">
                      <Lock size={15} className="ml-3.5 text-slate-500 shrink-0" />
                      <input
                        type={showNew ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full py-2.5 px-3 bg-transparent text-white text-sm outline-none placeholder:text-slate-600"
                      />
                    </div>
                  </div>
                </div>

                {newPassword && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold">
                    <span className={reqs.minLength ? "text-emerald-400" : "text-rose-400"}>
                      {reqs.minLength ? "✓" : "✗"} 8+ characters
                    </span>
                    <span className={reqs.hasLetter ? "text-emerald-400" : "text-rose-400"}>
                      {reqs.hasLetter ? "✓" : "✗"} 1 letter
                    </span>
                    <span className={reqs.hasNumber ? "text-emerald-400" : "text-rose-400"}>
                      {reqs.hasNumber ? "✓" : "✗"} 1 number
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingPw}
                  className="px-6 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingPw ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Updating...
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </form>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Settings;
