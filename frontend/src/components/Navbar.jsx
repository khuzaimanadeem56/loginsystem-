import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaSearch, FaBell, FaCog, FaStar } from "react-icons/fa";
import { Menu, Bell, Package, MessageCircle, X } from "lucide-react";
import { API_URL, getImageUrl } from "../config/api";
import { clearSession, isAdminUser } from "../utils/auth";
import { cachedFetchJson } from "../utils/apiCache";
import { formatDatePK, formatOrderId, formatPKR } from "../utils/formatters";

function Navbar({ user }) {
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("theme") || "dark";
    } catch {
      return "dark";
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const fetchController = useRef(null);
  const debounceRef = useRef(null);
  const notifRef = useRef(null);
  const menuRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = isAdminUser(user);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.image]);

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light-theme");
      document.documentElement.classList.remove("dark-theme");
    } else {
      document.documentElement.classList.add("dark-theme");
      document.documentElement.classList.remove("light-theme");
    }
    try {
      localStorage.setItem("theme", theme);
    } catch {}
    try {
      window.dispatchEvent(new Event("theme-change"));
    } catch {}
  }, [theme]);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Load real notifications when bell is opened
  const loadNotifications = async () => {
    if (!user?.email) {
      setNotifications([]);
      return;
    }
    setNotifLoading(true);
    try {
      if (isAdmin) {
        const [oRes, hRes] = await Promise.allSettled([
          fetch(`${API_URL}/orders/admin/all`).then((r) => (r.ok ? r.json() : [])),
          fetch(`${API_URL}/help/threads`).then((r) => (r.ok ? r.json() : [])),
        ]);
        const items = [];
        if (oRes.status === "fulfilled" && Array.isArray(oRes.value)) {
          oRes.value.slice(0, 4).forEach((o) => {
            items.push({
              id: `order-${o._id}`,
              kind: "order",
              title: `Order ${formatOrderId(o)} (${o.status})`,
              desc: `${o.userName} • ${o.productName} • ${formatPKR(o.totalAmount)}`,
              date: formatDatePK(o.date),
              path: "/admin/orders",
            });
          });
        }
        if (hRes.status === "fulfilled" && Array.isArray(hRes.value)) {
          hRes.value.slice(0, 3).forEach((t) => {
            items.push({
              id: `chat-${t._id}`,
              kind: "chat",
              title: `Support message from ${t._id}`,
              desc: t.lastMessage?.message?.slice(0, 65) || "New support inquiry",
              date: formatDatePK(t.lastMessage?.createdAt),
              path: "/admin/help",
            });
          });
        }
        setNotifications(items);
      } else {
        const res = await fetch(
          `${API_URL}/orders?email=${encodeURIComponent(user.email)}`
        );
        const orders = res.ok ? await res.json() : [];
        const items = (Array.isArray(orders) ? orders : [])
          .slice(0, 5)
          .map((o) => ({
            id: `order-${o._id}`,
            kind: "order",
            title: `Order ${formatOrderId(o)} — ${o.status || "Pending"}`,
            desc: `${o.productName} (×${o.quantity}) • ${formatPKR(o.totalAmount)}`,
            date: formatDatePK(o.date),
            path: "/order-history",
          }));
        setNotifications(items);
      }
    } catch {
      setNotifications([]);
    } finally {
      setNotifLoading(false);
    }
  };

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setOpen(false);
    if (next) loadNotifications();
  };

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const prettify = (str) =>
    str
      .replace(/[-_]/g, " ")
      .split(" ")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" ");

  const getTitleFromPath = (path) => {
    if (!path) return "Dashboard";
    if (path === "/" || path === "/login") return "Login";
    if (path === "/register") return "Register";
    if (path === "/dashboard") return "Dashboard";
    if (path === "/profile") return "Profile";
    if (path === "/settings") return "Settings";
    if (path === "/reviews") return "Reviews";
    if (path.startsWith("/products")) return "Marketplace";
    if (path === "/cart") return "My Cart";
    if (path === "/checkout") return "Checkout";
    if (path === "/order-history") return "Order History";
    if (path === "/inventory") return "Inventory Control";
    if (path.startsWith("/admin/dashboard")) return "Admin Dashboard";
    if (path.startsWith("/admin/users")) return "All Users";
    if (path.startsWith("/admin/reviews")) return "Admin Reviews";
    if (path.startsWith("/admin/orders")) return "Manage Orders";
    if (path.startsWith("/admin/help")) return "Help Chats";
    const segs = path.split("/").filter(Boolean);
    const last = segs[segs.length - 1] || "";
    return prettify(last) || "Dashboard";
  };

  const title = getTitleFromPath(location.pathname);

  const logout = () => {
    setOpen(false);
    setNotifOpen(false);
    clearSession();
    navigate("/login", { replace: true });
    try {
      window.history.replaceState(null, "", "/login");
    } catch {}
  };

  const fuzzyMatch = (text, q) => {
    text = text.toLowerCase();
    q = q.toLowerCase();
    let i = 0,
      j = 0;
    while (i < text.length && j < q.length) {
      if (text[i] === q[j]) j++;
      i++;
    }
    return j === q.length;
  };

  const getRouteSuggestions = (q) => {
    if (isAdmin) {
      const adminRoutes = [
        { keys: ["dashboard", "home"], path: "/admin/dashboard", label: "Admin Dashboard" },
        { keys: ["inventory", "products", "items"], path: "/inventory", label: "Inventory" },
        { keys: ["users", "all users"], path: "/admin/users", label: "All Users" },
        { keys: ["orders", "manage orders"], path: "/admin/orders", label: "Manage Orders" },
        { keys: ["reviews", "feedback"], path: "/admin/reviews", label: "Admin Reviews" },
        { keys: ["help", "chats", "support"], path: "/admin/help", label: "Help Chats" },
        { keys: ["settings", "config"], path: "/settings", label: "Settings" },
      ];
      const out = [];
      for (const r of adminRoutes) {
        for (const k of r.keys) {
          if (k.includes(q.toLowerCase()) || fuzzyMatch(k, q)) {
            out.push({ type: "route", label: r.label, path: r.path });
            break;
          }
        }
      }
      return out;
    }

    const routes = [
      { keys: ["profile", "account", "my profile"], path: "/profile", label: "Profile" },
      { keys: ["dashboard", "home"], path: "/dashboard", label: "Dashboard" },
      { keys: ["cart", "tray"], path: "/cart", label: "My Cart" },
      { keys: ["orders", "order", "billing", "history"], path: "/order-history", label: "Order History" },
      { keys: ["reviews", "my reviews"], path: "/reviews", label: "Reviews" },
      { keys: ["settings", "setting", "password"], path: "/settings", label: "Settings" },
      {
        keys: ["products", "market", "marketplace", "shop", "store"],
        path: `/products?q=${encodeURIComponent(q)}`,
        label: `Search products for "${q}"`,
      },
    ];
    const res = [];
    for (const r of routes) {
      for (const k of r.keys) {
        if (k.includes(q.toLowerCase()) || fuzzyMatch(k, q)) {
          res.push({ type: "route", label: r.label, path: r.path });
          break;
        }
      }
    }
    return res;
  };

  const fetchProductSuggestions = async (q) => {
    if (!q) return [];
    try {
      const items = await cachedFetchJson(`${API_URL}/inventory`, { ttlMs: 60000 });
      if (!Array.isArray(items)) return [];
      return items
        .filter((it) => {
          const name = (it.name || "").toString().toLowerCase();
          const category = (it.category || "").toString().toLowerCase();
          const desc = (it.description || "").toString().toLowerCase();
          const needle = q.toLowerCase();
          return name.includes(needle) || category.includes(needle) || desc.includes(needle);
        })
        .slice(0, 6)
        .map((it) => ({
          type: "product",
          label: it.name,
          path: isAdmin
            ? `/inventory?q=${encodeURIComponent(it.name)}`
            : `/products/${it._id}`,
          id: it._id,
        }));
    } catch {
      return [];
    }
  };

  const updateSuggestions = (q) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const trimmed = q.trim();
      if (!trimmed) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }
      const routeSug = getRouteSuggestions(trimmed);
      const prodSug = await fetchProductSuggestions(trimmed);
      const merged = [...routeSug, ...prodSug];
      setSuggestions(merged);
      setActiveIndex(-1);
      setShowSuggestions(true);
    }, 250);
  };

  const performFallbackSearch = (q) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (isAdmin) {
      navigate(`/inventory?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    }
    setShowSuggestions(false);
  };

  const handleSelectSuggestion = (sugg) => {
    if (!sugg) return;
    navigate(sugg.path);
    setSearchQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveIndex(-1);
  };

  const handleInputKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === "Enter") performFallbackSearch(searchQuery);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        performFallbackSearch(searchQuery);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  const imageUrl = !avatarError && user?.image ? getImageUrl(user.image) : null;
  const firstLetter = (user?.name || user?.email || "U").charAt(0).toUpperCase();

  const navBase =
    "px-3 sm:px-5 py-2.5 sm:py-3 flex justify-between items-center gap-2 relative border-b flex-shrink-0 z-30";
  const navClass =
    theme === "light"
      ? `${navBase} bg-white text-black border-gray-200`
      : `${navBase} bg-[#0a192f] text-white border-gray-800`;

  const searchBg =
    theme === "light"
      ? "bg-gray-100 text-black placeholder:text-gray-500"
      : "bg-[#112240] text-white text-xs sm:text-sm placeholder:text-slate-400";

  return (
    <nav className={navClass}>
      {/* LEFT SIDE */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("toggle-sidebar"))}
          className="p-2 -ml-1 text-slate-300 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 md:hidden transition-colors cursor-pointer shrink-0"
          aria-label="Toggle Sidebar Navigation"
        >
          <Menu size={19} />
        </button>

        <h2
          className="font-bold text-sm sm:text-lg lg:text-xl tracking-tight cursor-pointer truncate"
          onClick={() => navigate(isAdmin ? "/admin/dashboard" : "/dashboard")}
        >
          {title}
        </h2>
      </div>

      {/* RIGHT SIDE — Sized cleanly so 905px NEVER clips search bar */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Search Bar — responsive widths so 768px and 905px NEVER clip */}
        <div className="relative hidden md:block">
          <input
            type="text"
            placeholder="Search products or page..."
            className={`${searchBg} rounded-full py-1.5 px-3.5 pl-9 focus:outline-none focus:ring-1 focus:ring-cyan-400 w-36 md:w-44 lg:w-56 xl:w-64 transition-all`}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              updateSuggestions(e.target.value);
            }}
            onKeyDown={handleInputKeyDown}
            onFocus={() => {
              if (searchQuery.trim()) setShowSuggestions(true);
            }}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
          />
          <FaSearch
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            size={12}
          />

          {/* Suggestions Dropdown */}
          {showSuggestions && searchQuery.trim() && (
            <div className="absolute mt-2 right-0 w-72 bg-[#0b1724] text-white rounded-xl shadow-2xl overflow-hidden z-50 border border-white/10">
              {suggestions.length > 0 ? (
                <ul>
                  {suggestions.map((s, idx) => (
                    <li
                      key={`${s.type}-${s.label}-${idx}`}
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        handleSelectSuggestion(s);
                      }}
                      className={`px-4 py-2.5 cursor-pointer hover:bg-white/5 ${
                        idx === activeIndex ? "bg-white/10" : ""
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{s.label}</div>
                      <div className="text-[10px] text-gray-400">
                        {s.type === "route" ? "Page" : "Product"}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    performFallbackSearch(searchQuery);
                  }}
                  className="px-4 py-3 text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
                >
                  Press Enter to search for &ldquo;{searchQuery.trim()}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          title="Toggle light/dark theme"
          aria-label="Toggle theme"
          className="flex items-center rounded-full p-1 cursor-pointer hover:bg-white/5"
        >
          <div
            className={
              theme === "light"
                ? "bg-black rounded-full p-1.5"
                : "bg-white rounded-full p-1.5"
            }
          >
            <FaStar
              className={
                theme === "light"
                  ? "text-white preserve-white text-[10px]"
                  : "text-[#00bcd4] text-[10px]"
              }
            />
          </div>
        </button>

        {/* Working Notifications Bell & Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={toggleNotifications}
            className={`p-2 rounded-lg transition-colors cursor-pointer relative ${
              notifOpen
                ? "text-cyan-400 bg-white/10"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
            aria-label="Notifications"
            title="Notifications"
          >
            <FaBell size={15} />
            {notifications.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-cyan-400" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-11 w-72 sm:w-80 bg-[#112240] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Bell size={13} /> Notifications
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto custom-scrollbar divide-y divide-white/5">
                {notifLoading ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-1.5">
                    <Bell size={24} className="mx-auto text-slate-600" />
                    <p className="text-xs font-bold text-slate-300">
                      No notifications yet
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Order updates and account alerts will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(n.path);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors flex items-start gap-3 cursor-pointer"
                    >
                      <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 shrink-0 mt-0.5">
                        {n.kind === "chat" ? (
                          <MessageCircle size={13} />
                        ) : (
                          <Package size={13} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                          {n.desc}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1">{n.date}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Working Settings Button */}
        <button
          type="button"
          onClick={() => navigate("/settings")}
          className="text-gray-400 hover:text-white hover:bg-white/5 p-2 rounded-lg transition-colors hidden sm:flex items-center justify-center cursor-pointer"
          aria-label="Settings"
          title="Settings"
        >
          <FaCog size={15} />
        </button>

        {/* Profile Avatar & Dropdown */}
        <div
          ref={menuRef}
          className="relative flex items-center cursor-pointer ml-0.5"
          onClick={() => {
            setOpen(!open);
            setNotifOpen(false);
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="profile"
              onError={() => setAvatarError(true)}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border-2 border-cyan-500"
            />
          ) : (
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-cyan-600 text-white flex items-center justify-center font-bold text-xs sm:text-sm">
              {firstLetter}
            </div>
          )}

          {open && (
            <div
              className={
                theme === "light"
                  ? "absolute right-0 top-11 bg-white text-black rounded-xl shadow-2xl w-44 overflow-hidden border border-gray-200 z-50"
                  : "absolute right-0 top-11 bg-[#112240] text-white rounded-xl shadow-2xl w-44 overflow-hidden border border-gray-700 z-50"
              }
            >
              <div
                className={
                  theme === "light"
                    ? "p-3 border-b border-gray-200 text-xs text-gray-600"
                    : "p-3 border-b border-gray-700 text-xs text-gray-400"
                }
              >
                Logged in as:
                <br />
                <span
                  className={
                    theme === "light"
                      ? "text-black font-semibold truncate block"
                      : "text-white font-semibold truncate block"
                  }
                >
                  {user?.name || user?.email}
                </span>
              </div>
              <ul className="text-sm">
                <li
                  onClick={() => {
                    setOpen(false);
                    navigate("/profile");
                  }}
                  className={`p-3 cursor-pointer ${
                    theme === "light" ? "hover:bg-gray-100" : "hover:bg-[#1d3557]"
                  }`}
                >
                  Profile
                </li>
                <li
                  onClick={() => {
                    setOpen(false);
                    navigate("/settings");
                  }}
                  className={`p-3 cursor-pointer ${
                    theme === "light" ? "hover:bg-gray-100" : "hover:bg-[#1d3557]"
                  }`}
                >
                  Settings
                </li>
                <li
                  onClick={logout}
                  className={
                    theme === "light"
                      ? "p-3 hover:bg-red-50 cursor-pointer text-red-600 border-t border-gray-200"
                      : "p-3 hover:bg-red-900/30 cursor-pointer text-red-400 border-t border-gray-700"
                  }
                >
                  Logout
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
