import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import {
  Users,
  Package,
  ShoppingBag,
  MessageSquare,
  TrendingUp,
  CloudSun,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Wallet,
  RefreshCw,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { LoadingContext } from "../contexts/LoadingContext";
import { API_URL } from "../config/api";
import { getStoredUser } from "../utils/auth";
import { formatPKR, formatDatePK, formatOrderId } from "../utils/formatters";
import { isDemoOrder } from "../services/paymentService";
import { cachedFetchJson } from "../utils/apiCache";

function AdminDashboard() {
  const user = getStoredUser();
  const navigate = useNavigate();
  const { setLoading } = useContext(LoadingContext);
  const [isLight, setIsLight] = useState(
    typeof document !== "undefined" &&
      document.documentElement.classList.contains("light-theme")
  );

  // Weather State (clean loading & error fallback — no "--°C / Syncing")
  const [weather, setWeather] = useState({
    loading: true,
    failed: false,
    temp: null,
    condition: "",
    city: "Multan, PK",
  });

  const [dataLoading, setDataLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    adminCount: 0,
    totalProducts: 0,
    inStockProducts: 0,
    outOfStockProducts: 0,
    totalOrders: 0,
    totalSales: 0,
    totalFeedback: 0,
    openChats: 0,
    statusBreakdown: [],
    monthlySales: [],
    recentOrders: [],
  });

  useEffect(() => {
    const onTheme = () =>
      setIsLight(document.documentElement.classList.contains("light-theme"));
    window.addEventListener("theme-change", onTheme);
    const observer = new MutationObserver(onTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      window.removeEventListener("theme-change", onTheme);
      observer.disconnect();
    };
  }, []);

  const loadDashboardData = async (force = false) => {
    setDataLoading(true);
    try {
      const [uRes, pRes, oRes, rRes, hRes] = await Promise.allSettled([
        cachedFetchJson(`${API_URL}/auth/users`, { ttlMs: 30000, force }),
        cachedFetchJson(`${API_URL}/inventory`, { ttlMs: 45000, force }),
        cachedFetchJson(`${API_URL}/orders/admin/all`, { ttlMs: 25000, force }),
        cachedFetchJson(`${API_URL}/reviews`, { ttlMs: 30000, force }),
        cachedFetchJson(`${API_URL}/help/threads`, { ttlMs: 25000, force }),
      ]);

      const users =
        uRes.status === "fulfilled" && Array.isArray(uRes.value) ? uRes.value : [];
      const products =
        pRes.status === "fulfilled" && Array.isArray(pRes.value) ? pRes.value : [];
      const orders =
        oRes.status === "fulfilled" && Array.isArray(oRes.value) ? oRes.value : [];
      const reviews =
        rRes.status === "fulfilled" && Array.isArray(rRes.value) ? rRes.value : [];
      const threads =
        hRes.status === "fulfilled" && Array.isArray(hRes.value) ? hRes.value : [];

      const adminCount = users.filter((u) => u.role === "admin").length;
      const inStockProducts = products.filter((p) => p.inStock !== false).length;
      const outOfStockProducts = Math.max(0, products.length - inStockProducts);

      // Calculate REAL total sales from non-cancelled orders
      const validOrders = orders.filter(
        (o) => String(o.status || "").toLowerCase() !== "cancelled"
      );
      const totalSales = validOrders.reduce(
        (sum, o) => sum + (Number(o.totalAmount) || 0),
        0
      );

      // Compute REAL order status distribution
      const counts = {
        approved: 0,
        demo: 0,
        pending: 0,
        cancelled: 0,
      };
      orders.forEach((o) => {
        const s = String(o.status || "").toLowerCase();
        if (s === "cancelled" || s === "canceled") counts.cancelled++;
        else if (s.includes("demo")) counts.demo++;
        else if (["approved", "delivered", "completed", "paid"].includes(s))
          counts.approved++;
        else counts.pending++;
      });

      const totalOrderDenominator = orders.length || 1;
      const statusBreakdown = [
        {
          label: "Approved / Delivered",
          count: counts.approved,
          pct: Math.round((counts.approved / totalOrderDenominator) * 100),
          color: "bg-emerald-500",
        },
        {
          label: "Demo Orders (Test Mode)",
          count: counts.demo,
          pct: Math.round((counts.demo / totalOrderDenominator) * 100),
          color: "bg-amber-500",
        },
        {
          label: "Pending / Processing",
          count: counts.pending,
          pct: Math.round((counts.pending / totalOrderDenominator) * 100),
          color: "bg-cyan-500",
        },
        {
          label: "Cancelled",
          count: counts.cancelled,
          pct: Math.round((counts.cancelled / totalOrderDenominator) * 100),
          color: "bg-rose-500",
        },
      ];

      // Build REAL monthly sales chart over the last 6 months
      const now = new Date();
      const monthNames = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];
      const buckets = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        buckets.push({
          key: `${d.getFullYear()}-${d.getMonth()}`,
          name: monthNames[d.getMonth()],
          sales: 0,
          orders: 0,
        });
      }
      validOrders.forEach((o) => {
        const d = new Date(o.date || o.createdAt);
        if (Number.isNaN(d.getTime())) return;
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const b = buckets.find((x) => x.key === key);
        if (b) {
          b.sales += Number(o.totalAmount) || 0;
          b.orders += 1;
        }
      });

      setStats({
        totalUsers: users.length,
        adminCount,
        totalProducts: products.length,
        inStockProducts,
        outOfStockProducts,
        totalOrders: orders.length,
        totalSales,
        totalFeedback: reviews.length,
        openChats: threads.length,
        statusBreakdown,
        monthlySales: buckets,
        recentOrders: orders.slice(0, 5),
      });
    } catch (e) {
      console.error("Admin dashboard fetch error:", e);
    } finally {
      setDataLoading(false);
      if (typeof setLoading === "function") setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();

    // Fetch Multan weather independently so weather issues never affect store stats
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=30.1575&longitude=71.5249&current_weather=true",
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((weatherData) => {
        if (weatherData && weatherData.current_weather) {
          const code = weatherData.current_weather.weathercode;
          let desc = "Clear Sky";
          if (code > 0 && code <= 3) desc = "Partly Cloudy";
          else if (code > 45 && code <= 60) desc = "Haze / Mist";
          else if (code > 60) desc = "Rainy";

          setWeather({
            loading: false,
            failed: false,
            temp: Math.round(weatherData.current_weather.temperature),
            condition: desc,
            city: "Multan, PK",
          });
        } else {
          setWeather((w) => ({ ...w, loading: false, failed: true }));
        }
      })
      .catch(() => {
        setWeather((w) => ({ ...w, loading: false, failed: true }));
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [setLoading]);

  const cardBg = isLight
    ? "bg-white border-gray-200 shadow-sm"
    : "bg-[#1A1D2B] border-white/5 shadow-xl";

  return (
    <div
      className={`flex h-screen overflow-hidden ${
        isLight ? "bg-[#F8FAFC] text-slate-800" : "bg-[#0F111A] text-slate-300"
      } font-sans`}
    >
      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar user={user} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar space-y-5 sm:space-y-6">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase italic">
                Admin <span className="text-cyan-500">Overview</span>
              </h1>
              <p className="text-[10px] font-bold tracking-[0.3em] text-slate-500 uppercase mt-1">
                Live Store Metrics — Real Database Figures
              </p>
            </div>
            <button
              onClick={() => loadDashboardData(true)}
              disabled={dataLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={dataLoading ? "animate-spin" : ""} />
              <span>{dataLoading ? "Refreshing..." : "Refresh Stats"}</span>
            </button>
          </div>

          {/* 1. TOP 4 REAL KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatsCard
              isLight={isLight}
              loading={dataLoading}
              label="Total Users"
              displayValue={stats.totalUsers.toLocaleString()}
              subtitle={`${stats.adminCount} Admin${stats.adminCount === 1 ? "" : "s"}`}
              icon={Users}
              color="text-emerald-500"
              onClick={() => navigate("/admin/users")}
            />
            <StatsCard
              isLight={isLight}
              loading={dataLoading}
              label="Total Products"
              displayValue={stats.totalProducts.toLocaleString()}
              subtitle={`${stats.inStockProducts} In Stock`}
              icon={Package}
              color="text-cyan-400"
              onClick={() => navigate("/inventory")}
            />
            <StatsCard
              isLight={isLight}
              loading={dataLoading}
              label="Unique Orders"
              displayValue={stats.totalOrders.toLocaleString()}
              subtitle={`${stats.totalFeedback} Customer Reviews`}
              icon={ShoppingBag}
              color="text-purple-400"
              onClick={() => navigate("/admin/orders")}
            />
            <StatsCard
              isLight={isLight}
              loading={dataLoading}
              label="Total Sales (PKR)"
              displayValue={formatPKR(stats.totalSales)}
              subtitle="Non-cancelled orders"
              icon={Wallet}
              color="text-amber-400"
              onClick={() => navigate("/admin/orders")}
            />
          </div>

          {/* 2. REAL MONTHLY SALES CHART + ORDER STATUS BREAKDOWN */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={`lg:col-span-2 ${cardBg} border rounded-3xl p-5 sm:p-6`}>
              <div className="flex flex-wrap justify-between items-end mb-6 gap-2">
                <div>
                  <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-2">
                    <TrendingUp size={14} className="text-cyan-500" />
                    Monthly Sales Trend (Last 6 Months)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Computed from actual orders stored in MongoDB
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl sm:text-2xl font-black text-white italic tracking-tighter">
                    {formatPKR(stats.totalSales)}
                  </p>
                  <p className="text-[10px] text-slate-500 uppercase font-bold">
                    Cumulative Revenue
                  </p>
                </div>
              </div>

              <div className="h-[220px] min-h-[220px] w-full">
                {dataLoading ? (
                  <div className="h-full w-full rounded-2xl bg-white/[0.03] animate-pulse flex items-center justify-center text-xs text-slate-500">
                    Loading chart data...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220} minWidth={0}>
                    <LineChart data={stats.monthlySales}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff08" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} stroke="#64748b" />
                      <YAxis axisLine={false} tickLine={false} fontSize={10} stroke="#64748b" />
                      <Tooltip
                        formatter={(val) => [formatPKR(val), "Sales"]}
                        contentStyle={{
                          backgroundColor: "#0d1117",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: "12px",
                          fontSize: "11px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="sales"
                        stroke="#06b6d4"
                        strokeWidth={3}
                        dot={{ r: 4, fill: "#06b6d4" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* REAL Order Breakdown & Inventory Status */}
            <div className="flex flex-col gap-5">
              <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 space-y-4`}>
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Order Status Distribution
                </h3>
                {dataLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-6 bg-white/5 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : (
                  stats.statusBreakdown.map((item) => (
                    <StatusBar
                      key={item.label}
                      label={item.label}
                      pct={item.pct}
                      color={item.color}
                      count={`${item.count} (${item.pct}%)`}
                    />
                  ))
                )}
              </div>

              {/* Clean Weather + Quick Store Health */}
              <div className="grid grid-cols-2 gap-4">
                <div
                  className={`${cardBg} border rounded-3xl p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden`}
                >
                  <CloudSun
                    className={`${
                      weather.temp !== null && weather.temp > 28
                        ? "text-orange-500"
                        : "text-cyan-400"
                    }`}
                    size={22}
                  />
                  {weather.loading ? (
                    <div className="space-y-1.5 mt-3">
                      <div className="h-6 w-14 bg-white/10 rounded animate-pulse" />
                      <div className="h-2.5 w-20 bg-white/5 rounded animate-pulse" />
                    </div>
                  ) : weather.failed ? (
                    <div className="mt-3">
                      <p className="text-sm font-bold text-slate-300">Unavailable</p>
                      <p className="text-[9px] font-bold uppercase text-cyan-500">
                        {weather.city}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3">
                      <p className="text-2xl font-black tracking-tighter text-white">
                        {weather.temp}°C
                      </p>
                      <p className="text-[9px] font-black uppercase tracking-wider text-cyan-500">
                        {weather.city}
                      </p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">
                        {weather.condition}
                      </p>
                    </div>
                  )}
                </div>

                <div
                  onClick={() => navigate("/admin/help")}
                  className="bg-gradient-to-br from-cyan-600 to-blue-700 rounded-3xl p-4 sm:p-5 text-white flex flex-col justify-between shadow-lg cursor-pointer hover:brightness-110 transition-all"
                >
                  <MessageSquare size={20} className="opacity-85" />
                  <div className="mt-3">
                    <p className="text-2xl font-black italic tracking-tighter">
                      {stats.openChats}
                    </p>
                    <p className="text-[9px] font-black uppercase tracking-widest opacity-80">
                      Help Threads
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. RECENT ORDERS + REAL STORE MANAGEMENT ACTIONS (No personal TODOs!) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-8">
            <div className={`lg:col-span-2 ${cardBg} border rounded-3xl p-5 sm:p-6`}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Recent Orders
                </h3>
                <button
                  onClick={() => navigate("/admin/orders")}
                  className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {dataLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 rounded-xl bg-white/5 animate-pulse" />
                  ))}
                </div>
              ) : stats.recentOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-white/10 rounded-2xl">
                  No orders have been placed yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {stats.recentOrders.map((o) => (
                    <div
                      key={o._id}
                      onClick={() => navigate("/admin/orders")}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-black/20 hover:bg-white/[0.04] border border-white/5 cursor-pointer transition-all"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-cyan-400">
                            {formatOrderId(o)}
                          </span>
                          {isDemoOrder(o) && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-white truncate mt-0.5">
                          {o.userName} — {o.productName} (×{o.quantity})
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-white">
                          {formatPKR(o.totalAmount)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {formatDatePK(o.date)} • {o.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Store Operations Checklist (Site-Related Only!) */}
            <div className={`${cardBg} border rounded-3xl p-5 sm:p-6`}>
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">
                Store Operations
              </h3>
              <div className="space-y-3">
                <ActionRow
                  icon={ShoppingBag}
                  label="Manage Customer Orders"
                  badge={`${stats.totalOrders} Total`}
                  badgeColor="bg-cyan-500/15 text-cyan-400"
                  onClick={() => navigate("/admin/orders")}
                />
                <ActionRow
                  icon={Package}
                  label="Out of Stock Products"
                  badge={`${stats.outOfStockProducts} Items`}
                  badgeColor={
                    stats.outOfStockProducts > 0
                      ? "bg-rose-500/15 text-rose-400"
                      : "bg-emerald-500/15 text-emerald-400"
                  }
                  onClick={() => navigate("/inventory")}
                />
                <ActionRow
                  icon={Users}
                  label="Manage Users & Roles"
                  badge={`${stats.totalUsers} Users`}
                  badgeColor="bg-purple-500/15 text-purple-400"
                  onClick={() => navigate("/admin/users")}
                />
                <ActionRow
                  icon={CheckCircle2}
                  label="Moderate Product Reviews"
                  badge={`${stats.totalFeedback} Reviews`}
                  badgeColor="bg-amber-500/15 text-amber-400"
                  onClick={() => navigate("/admin/reviews")}
                />
                <ActionRow
                  icon={AlertCircle}
                  label="Respond to Help Chats"
                  badge={`${stats.openChats} Threads`}
                  badgeColor="bg-emerald-500/15 text-emerald-400"
                  onClick={() => navigate("/admin/help")}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

const StatsCard = ({
  isLight,
  loading,
  label,
  displayValue,
  subtitle,
  icon: Icon,
  color,
  onClick,
}) => (
  <motion.div
    whileHover={{ y: -3 }}
    onClick={onClick}
    className={`p-5 sm:p-6 rounded-[2rem] border transition-all cursor-pointer ${
      isLight
        ? "bg-white border-gray-100 shadow-sm hover:border-cyan-300"
        : "bg-[#1A1D2B] border-white/5 shadow-xl hover:border-cyan-500/30"
    }`}
  >
    <div className="flex justify-between items-center mb-3">
      <div className={`p-2.5 rounded-xl bg-white/5 border border-white/5 ${color}`}>
        <Icon size={18} />
      </div>
      <span className="text-[10px] font-bold text-slate-400 truncate max-w-[120px]">
        {subtitle}
      </span>
    </div>
    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.18em] mb-1">
      {label}
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-white/10 rounded-lg animate-pulse mt-1" />
    ) : (
      <h3 className="text-2xl font-black tracking-tight italic text-white truncate">
        {displayValue}
      </h3>
    )}
  </motion.div>
);

const StatusBar = ({ label, pct, color, count }) => (
  <div className="space-y-1.5">
    <div className="flex justify-between items-end gap-2">
      <p className="text-[10px] font-bold text-slate-400 uppercase truncate">{label}</p>
      <p className="text-[10px] font-black text-white shrink-0">{count}</p>
    </div>
    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9 }}
        className={`h-full ${color}`}
      />
    </div>
  </div>
);

const ActionRow = ({ icon: Icon, label, badge, badgeColor, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-black/20 hover:bg-white/[0.05] border border-white/5 transition-all cursor-pointer text-left"
  >
    <div className="flex items-center gap-3 min-w-0">
      <Icon size={16} className="text-cyan-400 shrink-0" />
      <span className="text-xs font-bold text-slate-200 truncate">{label}</span>
    </div>
    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 ${badgeColor}`}>
      {badge}
    </span>
  </button>
);

export default AdminDashboard;
