import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import {
  Camera,
  X,
  Check,
  Mail,
  Phone,
  ShieldCheck,
  Globe,
  Cpu,
  Edit3,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser, updateStoredUser } from "../utils/auth";

const cleanField = (val, fallback = "") => {
  if (val === undefined || val === null) return fallback;
  const s = String(val).trim();
  if (!s || s === "undefined" || s === "null") return fallback;
  return s;
};

function Profile() {
  const stored = getStoredUser();
  const [user, setUser] = useState(stored);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: cleanField(stored?.name, ""),
    gender: cleanField(stored?.gender, "Not Specified"),
    bio: cleanField(stored?.bio, ""),
    phone: cleanField(stored?.phone, ""),
  });
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [avatarError, setAvatarError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!stored || !stored._id) return;
    fetch(`${API}/auth/profile/${stored._id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const normalized = {
          ...data,
          gender: cleanField(data.gender, "Not Specified"),
          bio: cleanField(data.bio, ""),
          phone: cleanField(data.phone, ""),
        };
        setUser(normalized);
        setForm({
          name: cleanField(normalized.name, ""),
          gender: normalized.gender,
          bio: normalized.bio,
          phone: normalized.phone,
        });
      })
      .catch((err) => console.error("Profile fetch error:", err));
  }, []);

  // Safely create and revoke object URL for new avatar preview (fixes broken preview image!)
  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.image]);

  const openEditModal = () => {
    setForm({
      name: cleanField(user?.name, ""),
      gender: cleanField(user?.gender, "Not Specified"),
      bio: cleanField(user?.bio, ""),
      phone: cleanField(user?.phone, ""),
    });
    setImage(null);
    setStatusMsg({ type: "", text: "" });
    setOpen(true);
  };

  const saveProfile = async () => {
    if (!user?._id) return;
    setSaving(true);
    setStatusMsg({ type: "", text: "" });
    try {
      const fd = new FormData();
      fd.append("name", cleanField(form.name, user.name || "User"));
      fd.append("gender", cleanField(form.gender, "Not Specified"));
      fd.append("bio", cleanField(form.bio, ""));
      fd.append("phone", cleanField(form.phone, ""));
      if (image) fd.append("image", image);

      const res = await fetch(`${API}/auth/profile/${user._id}`, {
        method: "PUT",
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        throw new Error(data?.message || "Failed to update profile.");
      }

      const normalized = {
        ...data.user,
        gender: cleanField(data.user.gender, "Not Specified"),
        bio: cleanField(data.user.bio, ""),
        phone: cleanField(data.user.phone, ""),
      };

      setUser(normalized);
      updateStoredUser(normalized);
      setImage(null);
      setOpen(false);
      setStatusMsg({ type: "success", text: "Profile updated successfully!" });
      setTimeout(() => setStatusMsg({ type: "", text: "" }), 4000);
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err?.message || "Unable to save profile changes.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!user)
    return (
      <div className="h-screen bg-[#020617] flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full"
        />
      </div>
    );

  const displayName = cleanField(user.name, "User");
  const firstLetter = displayName.charAt(0).toUpperCase();
  const resolvedAvatar =
    !avatarError && user.image ? getImageUrl(user.image) : "";
  const modalPreviewSrc = previewUrl || resolvedAvatar;

  const displayGender = cleanField(user.gender, "Not Specified");
  const displayPhone = cleanField(user.phone, "Not Specified");
  const displayBio = cleanField(
    user.bio,
    "No biography added yet. Click Update Profile to introduce yourself."
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#020617] text-slate-200">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 relative">
        <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-cyan-500/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-12 custom-scrollbar relative z-10">
          {statusMsg.text && (
            <div
              className={`mb-6 p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
                statusMsg.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              {statusMsg.type === "success" ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Top Hero Section */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
            <motion.div
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
            >
              <h1 className="text-3xl sm:text-5xl font-black italic tracking-tighter text-white uppercase leading-none">
                My <span className="text-cyan-500">Profile</span>
              </h1>
              <div className="flex items-center gap-2 mt-2">
                <div className="h-[2px] w-12 bg-cyan-500" />
                <p className="text-xs font-bold tracking-[0.3em] uppercase text-slate-500">
                  Account Identity &amp; Details
                </p>
              </div>
            </motion.div>

            <motion.button
              whileHover={{
                scale: 1.04,
                boxShadow: "0 0 20px rgba(6, 182, 212, 0.4)",
              }}
              whileTap={{ scale: 0.96 }}
              onClick={openEditModal}
              className="px-7 py-3 bg-white text-black font-black uppercase tracking-widest text-[10px] rounded-full flex items-center gap-2 cursor-pointer"
            >
              Update Profile <Edit3 size={14} />
            </motion.button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8">
            {/* 1. Main ID Card */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="lg:col-span-4 bg-white/[0.03] border border-white/10 rounded-[2.5rem] p-6 sm:p-8 backdrop-blur-md relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:opacity-100 transition-opacity">
                <Cpu className="text-cyan-500" size={36} />
              </div>
              <div className="flex flex-col items-center">
                <div className="relative p-2 rounded-full border border-cyan-500/30">
                  <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-white shadow-[0_0_30px_rgba(255,255,255,0.1)]">
                    {resolvedAvatar ? (
                      <img
                        src={resolvedAvatar}
                        onError={() => setAvatarError(true)}
                        className="w-full h-full object-cover"
                        alt={displayName}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-700 flex items-center justify-center text-white font-black text-4xl">
                        {firstLetter}
                      </div>
                    )}
                  </div>
                </div>
                <h2 className="text-2xl font-black mt-6 text-white tracking-tight text-center break-words">
                  {displayName}
                </h2>
                <span className="mt-2 px-4 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-black uppercase tracking-widest text-cyan-400">
                  {user.role === "admin" ? "Administrator" : "Verified Member"}
                </span>

                <div className="w-full mt-8 space-y-3">
                  <DetailLine
                    label="MEMBER ID"
                    value={String(user._id || "").slice(-8).toUpperCase()}
                  />
                  <DetailLine label="EMAIL" value={user.email} />
                </div>
              </div>
            </motion.div>

            {/* 2. Detailed Specs */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-8 bg-white/[0.03] border border-white/10 rounded-[2.5rem] p-6 sm:p-10 backdrop-blur-md"
            >
              <h3 className="text-[10px] font-black tracking-[0.4em] uppercase text-cyan-500 mb-8 flex items-center gap-2">
                <ShieldCheck size={14} /> Account Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <SpecItem
                  icon={<Mail className="text-slate-400" size={18} />}
                  label="Primary Email"
                  value={user.email}
                />
                <SpecItem
                  icon={<Phone className="text-slate-400" size={18} />}
                  label="Phone Number"
                  value={displayPhone}
                />
                <SpecItem
                  icon={<Globe className="text-slate-400" size={18} />}
                  label="Gender"
                  value={displayGender}
                />
                <SpecItem
                  icon={<Check className="text-emerald-500" size={18} />}
                  label="Account Status"
                  value="Active & Verified"
                />
              </div>

              <div className="mt-10 p-6 rounded-3xl bg-black/40 border border-white/5 relative">
                <div className="absolute -top-3 left-6 px-3 bg-[#020617] text-[9px] font-black tracking-widest text-slate-400">
                  BIOGRAPHY
                </div>
                <p className="text-sm italic text-slate-300 leading-relaxed break-words">
                  {displayBio}
                </p>
              </div>
            </motion.div>
          </div>
        </main>

        {/* EDIT PROFILE MODAL */}
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setOpen(false)}
                className="absolute inset-0 bg-black/85 backdrop-blur-xl"
              />

              <motion.div
                initial={{ y: 30, opacity: 0, scale: 0.96 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 30, opacity: 0, scale: 0.96 }}
                className="bg-[#0f172a] border border-cyan-500/30 w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-3xl sm:rounded-[2.5rem] p-1 shadow-[0_0_50px_rgba(6,182,212,0.2)] relative z-10"
              >
                <div className="bg-[#020617] rounded-3xl sm:rounded-[2.3rem] p-5 sm:p-8">
                  <div className="flex justify-between items-start mb-8">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-black text-white italic tracking-tighter uppercase">
                        Edit <span className="text-cyan-500">Profile</span>
                      </h2>
                      <p className="text-[10px] font-bold text-slate-500 tracking-widest uppercase mt-1 italic">
                        Update your personal details &amp; photo
                      </p>
                    </div>
                    <button
                      onClick={() => setOpen(false)}
                      className="p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  {statusMsg.type === "error" && (
                    <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle size={15} /> {statusMsg.text}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                    {/* Left: Avatar Change with GUARANTEED non-broken preview */}
                    <div className="md:col-span-4 flex flex-col items-center space-y-3">
                      <div className="relative group cursor-pointer">
                        <div className="w-32 h-32 rounded-3xl overflow-hidden border-2 border-white/15 group-hover:border-cyan-500 transition-all">
                          {modalPreviewSrc ? (
                            <img
                              src={modalPreviewSrc}
                              onError={() => setAvatarError(true)}
                              className="w-full h-full object-cover"
                              alt="Avatar preview"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-700 flex items-center justify-center text-white font-black text-4xl">
                              {(form.name || displayName).charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <label className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-3xl cursor-pointer">
                          <Camera className="text-white" size={24} />
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setImage(file);
                              setAvatarError(false);
                            }}
                          />
                        </label>
                      </div>
                      <label className="text-[10px] font-black text-cyan-400 hover:text-cyan-300 uppercase tracking-wider cursor-pointer">
                        {image ? "Change Selected Photo" : "Upload New Photo"}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            setImage(file);
                            setAvatarError(false);
                          }}
                        />
                      </label>
                    </div>

                    {/* Right: Form Inputs */}
                    <div className="md:col-span-8 space-y-4">
                      <CyberInput
                        label="Full Name"
                        value={form.name}
                        onChange={(v) => setForm({ ...form, name: v })}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <CyberInput
                          label="Phone Number"
                          value={form.phone}
                          onChange={(v) => setForm({ ...form, phone: v })}
                          type="tel"
                          placeholder="e.g. 0300-1234567"
                        />
                        <div className="space-y-2">
                          <p className="text-[9px] font-black text-cyan-500 uppercase tracking-widest ml-1 italic">
                            Gender
                          </p>
                          <select
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"
                            value={form.gender || "Not Specified"}
                            onChange={(e) =>
                              setForm({ ...form, gender: e.target.value })
                            }
                          >
                            <option value="Not Specified" className="bg-slate-950">
                              Not Specified
                            </option>
                            <option value="Male" className="bg-slate-950">
                              Male
                            </option>
                            <option value="Female" className="bg-slate-950">
                              Female
                            </option>
                            <option value="Other" className="bg-slate-950">
                              Other
                            </option>
                          </select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-[9px] font-black text-cyan-500 uppercase tracking-widest ml-1 italic">
                          Bio
                        </p>
                        <textarea
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white outline-none focus:border-cyan-500 resize-none h-24 placeholder:text-slate-600"
                          value={form.bio || ""}
                          onChange={(e) =>
                            setForm({ ...form, bio: e.target.value })
                          }
                          placeholder="Write a short bio about yourself..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-4 mt-8">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex-1 py-3.5 rounded-2xl border border-white/10 text-white font-black text-[10px] uppercase tracking-[0.2em] hover:bg-white/5 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={saveProfile}
                      className="flex-1 py-3.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {saving ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> Saving...
                        </>
                      ) : (
                        <span>Save Profile</span>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const DetailLine = ({ label, value }) => (
  <div className="flex justify-between gap-3 border-b border-white/5 pb-2">
    <span className="text-[9px] font-black text-slate-500 uppercase tracking-tighter shrink-0">
      {label}
    </span>
    <span className="text-[11px] font-bold text-white truncate">{value}</span>
  </div>
);

const SpecItem = ({ icon, label, value }) => (
  <div className="flex items-start gap-4 min-w-0">
    <div className="p-3 bg-white/5 rounded-2xl border border-white/10 shrink-0">
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">
        {label}
      </p>
      <p className="text-sm font-bold text-white break-words">{value}</p>
    </div>
  </div>
);

const CyberInput = ({ label, value, onChange, type = "text", placeholder = "" }) => (
  <div className="space-y-2">
    <p className="text-[9px] font-black text-cyan-500 uppercase tracking-widest ml-1 italic">
      {label}
    </p>
    <input
      type={type}
      placeholder={placeholder}
      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-cyan-500 transition-all shadow-inner placeholder:text-slate-600"
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);

export default Profile;
