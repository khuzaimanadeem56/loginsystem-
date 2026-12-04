import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Phone,
  User as UserIcon,
  Search,
  Trash2,
  Edit3,
  ShieldCheck,
  X,
  Save,
  Loader2,
} from "lucide-react";
import Swal from "sweetalert2";
import { API_URL as API, getImageUrl } from "../config/api";
import { getStoredUser, updateStoredUser } from "../utils/auth";
import { cachedFetchJson, invalidateCache } from "../utils/apiCache";
import Pagination from "../components/Pagination";

const USERS_PAGE_SIZE = 9;

function AllUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    gender: "Not Specified",
    bio: "",
    role: "user",
  });
  const [saving, setSaving] = useState(false);

  const currentUser = getStoredUser();

  const fetchUsers = (force = false) => {
    setLoading(true);
    cachedFetchJson(`${API}/auth/users`, { ttlMs: 30000, force })
      .then((data) => {
        setUsers(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const location = useLocation();
  useEffect(() => {
    if (!loading && location.hash) {
      const id = location.hash.replace("#", "");
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, location.hash]);

  // OPEN EDIT MODAL PRE-FILLED
  const openEditModal = (u) => {
    setEditingUser(u);
    setEditForm({
      name: u.name || "",
      email: u.email || "",
      phone: u.phone || "",
      gender:
        !u.gender || u.gender === "undefined" ? "Not Specified" : u.gender,
      bio: u.bio || "",
      role: u.role === "admin" ? "admin" : "user",
    });
  };

  // SAVE USER UPDATE + ROLE CHANGE CONFIRMATION
  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;

    const oldRole = editingUser.role === "admin" ? "admin" : "user";
    const roleChanged = editForm.role !== oldRole;

    if (roleChanged) {
      const confirmRole = await Swal.fire({
        title: "Confirm Role Change",
        text: `Are you sure you want to change ${editingUser.name || editingUser.email}'s role from "${oldRole.toUpperCase()}" to "${editForm.role.toUpperCase()}"?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#06b6d4",
        cancelButtonColor: "#64748b",
        confirmButtonText: `Yes, set as ${editForm.role.toUpperCase()}`,
        background: "#020617",
        color: "#fff",
      });
      if (!confirmRole.isConfirmed) return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${API}/auth/users/${editingUser._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "Failed to update user.");
      }

      const updated = data.user || { ...editingUser, ...editForm };
      setUsers((prev) =>
        prev.map((u) => (u._id === editingUser._id ? updated : u))
      );
      invalidateCache("/auth/users");

      // If admin updated their own profile, sync current session
      if (currentUser && currentUser._id === editingUser._id) {
        updateStoredUser(updated);
      }

      setEditingUser(null);
      Swal.fire({
        title: "User Updated!",
        text: `${updated.name || updated.email} has been updated successfully.`,
        icon: "success",
        timer: 1800,
        showConfirmButton: false,
        background: "#020617",
        color: "#fff",
      });
    } catch (err) {
      Swal.fire({
        title: "Update Failed",
        text: err.message || "Could not update user.",
        icon: "error",
        background: "#020617",
        color: "#fff",
      });
    } finally {
      setSaving(false);
    }
  };

  // DELETE FUNCTION
  const handleDelete = async (id, name) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: `Do you want to delete ${name}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#06b6d4",
      cancelButtonColor: "#ef4444",
      confirmButtonText: "Yes, delete it!",
      background: "#020617",
      color: "#fff",
    });

    if (result.isConfirmed) {
      try {
        const response = await fetch(`${API}/auth/users/${id}`, {
          method: "DELETE",
        });
        if (response.ok) {
          setUsers((prev) => prev.filter((u) => u._id !== id));
          invalidateCache("/auth/users");
          Swal.fire({
            title: "Deleted!",
            icon: "success",
            timer: 1600,
            showConfirmButton: false,
            background: "#020617",
            color: "#fff",
          });
        }
      } catch {
        Swal.fire("Error", "Could not delete user", "error");
      }
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#020617] text-slate-300 font-sans">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 relative">
        <Navbar user={currentUser} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 custom-scrollbar relative z-10">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div className="min-w-0">
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-3xl font-black tracking-tighter text-white uppercase italic"
              >
                User <span className="text-cyan-500">Profiles</span>
              </motion.h1>
              <p className="text-[10px] font-bold tracking-[0.35em] text-slate-500 uppercase mt-1 italic">
                System Registry // {filteredUsers.length} Users Found
              </p>
            </div>

            <div className="relative group w-full md:w-72">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-cyan-500 transition-colors"
                size={16}
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, email, or role..."
                className="bg-white/5 border border-white/10 rounded-full py-2.5 pl-10 pr-5 text-xs focus:outline-none focus:border-cyan-500/50 w-full transition-all backdrop-blur-md font-bold text-white"
              />
            </div>
          </div>

          {/* GRID OF CARDS (Responsive: 1 col on mobile/narrow, 2 col on lg, 3 col on xl so cards NEVER clip at 905px!) */}
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5 pb-10">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-[2rem] bg-white/[0.03] border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-white/10 rounded-3xl text-slate-500 text-xs uppercase font-bold tracking-widest">
              No users match your search.
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5 pb-6">
              <AnimatePresence>
                {filteredUsers
                  .slice((page - 1) * USERS_PAGE_SIZE, page * USERS_PAGE_SIZE)
                  .map((u) => (
                  <UserCard
                    key={u._id}
                    u={u}
                    onEdit={() => openEditModal(u)}
                    onDelete={() => handleDelete(u._id, u.name || u.email)}
                  />
                ))}
              </AnimatePresence>
            </div>
            <Pagination
              currentPage={page}
              totalItems={filteredUsers.length}
              pageSize={USERS_PAGE_SIZE}
              onPageChange={setPage}
            />
            </>
          )}
        </main>
      </div>

      {/* EDIT USER & ROLE MODAL */}
      <AnimatePresence>
        {editingUser && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#0f172a] border border-cyan-500/30 rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xl font-black text-white uppercase italic">
                    Edit <span className="text-cyan-400">User</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 truncate max-w-[280px]">
                    {editingUser.email}
                  </p>
                </div>
                <button
                  onClick={() => setEditingUser(null)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveUser} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                    className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) =>
                      setEditForm({ ...editForm, email: e.target.value })
                    }
                    className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={editForm.phone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, phone: e.target.value })
                      }
                      placeholder="e.g. 0300-1234567"
                      className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                      Gender
                    </label>
                    <select
                      value={editForm.gender}
                      onChange={(e) =>
                        setEditForm({ ...editForm, gender: e.target.value })
                      }
                      className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
                    >
                      <option value="Not Specified">Not Specified</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Role Selector */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                    Account Role
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setEditForm({ ...editForm, role: "user" })}
                      className={`py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer transition-all ${
                        editForm.role === "user"
                          ? "bg-cyan-600/20 border-cyan-500 text-cyan-300"
                          : "bg-[#020617] border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      Standard User
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditForm({ ...editForm, role: "admin" })}
                      className={`py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        editForm.role === "admin"
                          ? "bg-amber-500/20 border-amber-500 text-amber-300"
                          : "bg-[#020617] border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      <ShieldCheck size={14} /> Admin
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-cyan-400 mb-1.5">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={editForm.bio}
                    onChange={(e) =>
                      setEditForm({ ...editForm, bio: e.target.value })
                    }
                    className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500 resize-none"
                    placeholder="User bio..."
                  />
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="flex-1 py-3 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

const UserCard = ({ u, onEdit, onDelete }) => {
  const [imgError, setImgError] = useState(false);
  const avatarSrc = !imgError && (u.image || u.profilePic)
    ? getImageUrl(u.image || u.profilePic)
    : "";

  const cleanGender =
    !u.gender || u.gender === "undefined" ? "Not Specified" : u.gender;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2 }}
      id={u._id}
      className="bg-white/[0.03] border border-white/5 rounded-[2rem] p-5 backdrop-blur-xl relative overflow-hidden group min-w-0"
    >
      <div className="relative z-10 min-w-0">
        {/* Profile Image & Name */}
        <div className="flex items-center gap-3.5 mb-5 min-w-0">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-cyan-500/20 shadow-xl shrink-0">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={u.name || "User"}
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-slate-800 flex items-center justify-center text-cyan-400 font-black text-xl italic uppercase">
                {(u.name || u.email || "U").charAt(0)}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-black text-white italic uppercase tracking-tight truncate">
              {u.name || "Unnamed User"}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`text-[9px] font-black px-2 py-0.5 rounded border uppercase tracking-widest ${
                  u.role === "admin"
                    ? "text-amber-300 bg-amber-500/10 border-amber-500/30"
                    : "text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
                }`}
              >
                {u.role || "user"}
              </span>
              {u.role === "admin" && (
                <ShieldCheck size={13} className="text-amber-400 shrink-0" />
              )}
            </div>
          </div>
        </div>

        {/* User Details */}
        <div className="space-y-2.5 mb-5 min-w-0">
          <DetailRow icon={Mail} value={u.email} label="Email" />
          <DetailRow
            icon={Phone}
            value={u.phone || u.phoneNumber || "Not Connected"}
            label="Phone"
          />
          <DetailRow icon={UserIcon} value={cleanGender} label="Gender" />
        </div>

        {/* Bio Box */}
        <div className="bg-black/40 rounded-2xl p-3.5 border border-white/5 mb-5">
          <p className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">
            Biography
          </p>
          <p className="text-[11px] text-slate-400 italic leading-relaxed line-clamp-2 break-words">
            {u.bio || "No bio added yet."}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2.5">
          <button
            onClick={onEdit}
            className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/50 text-white transition-all py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest cursor-pointer"
          >
            <Edit3 size={12} className="text-cyan-400" /> Edit / Role
          </button>
          <button
            onClick={onDelete}
            className="w-11 flex items-center justify-center bg-rose-500/10 hover:bg-rose-500 border border-rose-500/20 text-rose-500 hover:text-white transition-all py-2.5 rounded-xl cursor-pointer shrink-0"
            aria-label={`Delete ${u.name || u.email}`}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const DetailRow = ({ icon: Icon, value, label }) => (
  <div className="flex items-center gap-3 min-w-0">
    <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-500 group-hover:text-cyan-400 shrink-0">
      <Icon size={12} />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[8px] font-black text-slate-600 uppercase tracking-tighter leading-none mb-0.5">
        {label}
      </p>
      <p className="text-[11px] text-slate-300 font-bold truncate">{value}</p>
    </div>
  </div>
);

export default AllUsers;
