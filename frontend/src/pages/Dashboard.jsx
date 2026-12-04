import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import HelpWidget from "../components/HelpWidget";
import { LoadingContext } from "../contexts/LoadingContext";
import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ShoppingBag,
  MessageSquare,
  Activity,
  Globe,
  CloudSun,
  ListTodo,
  Gift,
  Star,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Loader2,
} from "lucide-react";
import { API_URL as API } from "../config/api";
import { getStoredUser, updateStoredUser } from "../utils/auth";
import { formatPKR, formatDatePK } from "../utils/formatters";

function Dashboard() {
  const [user, setUser] = useState(() => getStoredUser());
  const { setLoading } = useContext(LoadingContext);
  const navigate = useNavigate();
  const [isLight, setIsLight] = useState(
    typeof document !== "undefined" &&
      document.documentElement.classList.contains("light-theme")
  );

  // Weather State (clean skeleton while loading, graceful fallback on failure)
  const [weather, setWeather] = useState({
    loading: true,
    failed: false,
    temp: null,
    condition: "",
    city: "Multan, PK",
  });

  // Real user stats — initialized to 0 (NEVER fake numbers)
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState({
    myOrders: 0,
    myReviews: 0,
    supportMessages: 0,
    totalSpent: 0,
    loyaltyPoints: 0,
    lastRewardClaimedMonth: "",
  });
  const [chartData, setChartData] = useState([]);
  const [claiming, setClaiming] = useState(false);
  const [rewardMsg, setRewardMsg] = useState({ type: "", text: "" });

  const currentMonthKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  })();

  const alreadyClaimedThisMonth =
    stats.lastRewardClaimedMonth === currentMonthKey;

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

  useEffect(() => {
    const storedUser = getStoredUser();
    setUser(storedUser);
    if (setLoading) setLoading(false);

    if (!storedUser) return;

    // Fetch REAL user metrics in parallel
    (async () => {
      setStatsLoading(true);
      try {
        const [ordersRes, reviewsRes, chatsRes, profileRes] =
          await Promise.allSettled([
            storedUser.email
              ? fetch(
                  `${API}/orders?email=${encodeURIComponent(storedUser.email)}`
                ).then((r) => (r.ok ? r.json() : []))
              : Promise.resolve([]),
            storedUser._id
              ? fetch(
                  `${API}/reviews?userId=${encodeURIComponent(storedUser._id)}`
                ).then((r) => (r.ok ? r.json() : []))
              : Promise.resolve([]),
            storedUser.email
              ? fetch(
                  `${API}/help/messages?email=${encodeURIComponent(
                    storedUser.email
                  )}`
                ).then((r) => (r.ok ? r.json() : []))
              : Promise.resolve([]),
            storedUser._id
              ? fetch(`${API}/auth/profile/${storedUser._id}`).then((r) =>
                  r.ok ? r.json() : null
                )
              : Promise.resolve(null),
          ]);

        const orders =
          ordersRes.status === "fulfilled" && Array.isArray(ordersRes.value)
            ? ordersRes.value
            : [];
        const reviews =
          reviewsRes.status === "fulfilled" && Array.isArray(reviewsRes.value)
            ? reviewsRes.value
            : [];
        const chats =
          chatsRes.status === "fulfilled" && Array.isArray(chatsRes.value)
            ? chatsRes.value
            : [];
        const profile =
          profileRes.status === "fulfilled" && profileRes.value
            ? profileRes.value
            : null;

        const validOrders = orders.filter(
          (o) => String(o.status || "").toLowerCase() !== "cancelled"
        );
        const totalSpent = validOrders.reduce(
          (sum, o) => sum + (Number(o.totalAmount) || 0),
          0
        );

        // Build real 6-month purchase history chart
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
            value: 0,
          });
        }
        validOrders.forEach((o) => {
          const d = new Date(o.date || o.createdAt);
          if (Number.isNaN(d.getTime())) return;
          const b = buckets.find(
            (x) => x.key === `${d.getFullYear()}-${d.getMonth()}`
          );
          if (b) b.value += Number(o.totalAmount) || 0;
        });

        setChartData(buckets);
        setStats({
          myOrders: orders.length,
          myReviews: reviews.length,
          supportMessages: chats.length,
          totalSpent,
          loyaltyPoints: Number(profile?.loyaltyPoints ?? storedUser.loyaltyPoints ?? 0) || 0,
          lastRewardClaimedMonth:
            profile?.lastRewardClaimedMonth ||
            storedUser.lastRewardClaimedMonth ||
            "",
        });

        if (profile && profile._id) {
          setUser((prev) => ({ ...prev, ...profile }));
        }
      } catch (err) {
        console.error("Dashboard stats error:", err);
      } finally {
        setStatsLoading(false);
      }
    })();

    // Fetch Multan Weather independently with timeout & fallback
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=30.1575&longitude=71.5249&current_weather=true",
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.current_weather) {
          const code = data.current_weather.weathercode;
          let desc = "Clear Sky";
          if (code > 0 && code <= 3) desc = "Partly Cloudy";
          else if (code > 45 && code <= 60) desc = "Mist / Hazy";
          else if (code > 60) desc = "Rainy";

          setWeather({
            loading: false,
            failed: false,
            temp: Math.round(data.current_weather.temperature),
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

  const handleClaimMonthlyReward = async () => {
    if (!user?._id || claiming) return;
    setClaiming(true);
    setRewardMsg({ type: "", text: "" });
    try {
      const res = await fetch(`${API}/auth/claim-reward/${user._id}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.claimed) {
        setStats((s) => ({
          ...s,
          loyaltyPoints: data.loyaltyPoints,
          lastRewardClaimedMonth: currentMonthKey,
        }));
        if (data.user) {
          setUser(data.user);
          updateStoredUser(data.user);
        }
        setRewardMsg({
          type: "success",
          text: data.message || "+100 loyalty points added!",
        });
      } else {
        setRewardMsg({
          type: "info",
          text:
            data?.message ||
            "You have already claimed your monthly reward for this month.",
        });
        if (data?.alreadyClaimed) {
          setStats((s) => ({ ...s, lastRewardClaimedMonth: currentMonthKey }));
        }
      }
    } catch {
      setRewardMsg({
        type: "error",
        text: "Could not claim reward right now. Please try again.",
      });
    } finally {
      setClaiming(false);
    }
  };

  if (!user) return null;

  const isBrandNewUser =
    !statsLoading &&
    stats.myOrders === 0 &&
    stats.myReviews === 0 &&
    stats.loyaltyPoints === 0;

  const tierLabel =
    stats.loyaltyPoints >= 500
      ? "Gold Tier"
      : stats.loyaltyPoints >= 200
      ? "Silver Tier"
      : "Starter Tier";
  const tierProgress = Math.min(100, Math.round((stats.loyaltyPoints / 500) * 100));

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

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 relative">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-cyan-500/5 blur-[120px] rounded-full pointer-events-none" />

        <Navbar user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 custom-scrollbar relative z-10 space-y-6 sm:space-y-8">
          {/* HEADER WITH TOP-RIGHT WEATHER */}
          <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <div className="min-w-0">
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl sm:text-4xl font-black tracking-tighter text-white uppercase italic break-words"
              >
                Welcome to{" "}
                <span className="text-cyan-500">Khuzi Xcessories</span>,{" "}
                {user?.name?.split(" ")[0] || "Member"}
              </motion.h1>
              <p className="text-[10px] font-black tracking-[0.35em] text-slate-500 uppercase mt-2">
                User Command Station{" "}
                <span className="text-emerald-500 ml-2">● Active</span>
              </p>
            </div>

            {/* LIVE WEATHER WIDGET (Clean loading skeleton + fallback) */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className={`${cardBg} border rounded-2xl px-4 sm:px-5 py-3 flex items-center justify-between sm:justify-start gap-4 w-full sm:w-auto shrink-0`}
            >
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-black text-cyan-500 uppercase tracking-widest leading-none mb-1">
                  {weather.city}
                </p>
                <p className="text-[9px] font-bold text-slate-500 uppercase">
                  {formatDatePK(new Date())}
                </p>
              </div>
              <div className="w-[1px] h-8 bg-white/10" />
              {weather.loading ? (
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-white/10 animate-pulse" />
                  <div className="space-y-1">
                    <div className="h-4 w-12 bg-white/10 rounded animate-pulse" />
                    <div className="h-2.5 w-14 bg-white/5 rounded animate-pulse" />
                  </div>
                </div>
              ) : weather.failed ? (
                <div className="flex items-center gap-2.5 text-slate-400">
                  <CloudSun className="text-slate-500" size={22} />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-300">
                      Weather Unavailable
                    </span>
                    <span className="text-[9px] text-slate-500">Multan, PK</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <CloudSun
                    className={
                      weather.temp < 20 ? "text-cyan-400" : "text-orange-400"
                    }
                    size={24}
                  />
                  <div className="flex flex-col">
                    <span className="text-xl font-black text-white leading-none">
                      {weather.temp}°C
                    </span>
                    <span className="text-[8px] font-bold text-slate-400 uppercase mt-1">
                      {weather.condition}
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          </div>

          {/* WELCOME EMPTY STATE FOR BRAND-NEW USERS */}
          {isBrandNewUser && (
            <div
              className={`${cardBg} border border-cyan-500/20 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}
            >
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400 shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-white">
                    Welcome aboard! Your account is ready.
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    You haven&apos;t placed an order or posted a review yet. Start exploring our accessories marketplace or claim your first monthly loyalty reward below.
                  </p>
                </div>
              </div>
              <button
                onClick={() => navigate("/products")}
                className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shrink-0 cursor-pointer"
              >
                Explore Products <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* 4 MAIN REAL KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <StatCard
              isLight={isLight}
              loading={statsLoading}
              title="Orders Placed"
              displayValue={stats.myOrders.toLocaleString()}
              icon={ShoppingBag}
              color="cyan"
              trend={stats.myOrders > 0 ? "View History" : "No Orders Yet"}
              onClick={() => navigate("/order-history")}
            />
            <StatCard
              isLight={isLight}
              loading={statsLoading}
              title="My Reviews"
              displayValue={stats.myReviews.toLocaleString()}
              icon={Star}
              color="emerald"
              trend={stats.myReviews > 0 ? "Submitted" : "Write One"}
              onClick={() => navigate("/reviews")}
            />
            <StatCard
              isLight={isLight}
              loading={statsLoading}
              title="Support Messages"
              displayValue={stats.supportMessages.toLocaleString()}
              icon={MessageSquare}
              color="purple"
              trend="Live Help"
            />
            <StatCard
              isLight={isLight}
              loading={statsLoading}
              title="Total Spent"
              displayValue={formatPKR(stats.totalSpent)}
              icon={Activity}
              color="blue"
              trend="PKR"
              onClick={() => navigate("/order-history")}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
            {/* Logistics / Tracking Section */}
            <div
              className={`lg:col-span-8 ${cardBg} border rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-8 relative overflow-hidden group`}
            >
              <div className="flex justify-between items-center mb-6 relative z-10">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">
                  Global Logistics Trace
                </h3>
                <Globe size={18} className="text-cyan-500 animate-pulse" />
              </div>
              <div className="h-[200px] sm:h-[260px] flex items-center justify-center opacity-10">
                <img
                  src="https://upload.wikimedia.org/wikipedia/commons/e/ec/World_map_blank_without_borders.svg"
                  loading="lazy"
                  className="w-full h-full object-contain invert"
                  alt="Map"
                />
              </div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="w-2 h-2 bg-cyan-500 rounded-full animate-ping mb-2" />
                <p className="text-[10px] font-black text-white uppercase tracking-widest bg-black/50 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                  Live Tracking Active
                </p>
              </div>
            </div>

            {/* REWARDS & LOYALTY CARD (Real persistence!) */}
            <div className="lg:col-span-4 space-y-5">
              <div
                className={`${
                  isLight
                    ? "bg-gradient-to-br from-blue-50 to-cyan-50 border-gray-200 text-slate-800"
                    : "bg-gradient-to-br from-[#1A1D2B] to-[#11131f] border-white/5 text-white"
                } border rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden group shadow-2xl min-h-[235px]`}
              >
                <Gift
                  className="absolute -right-4 -bottom-4 text-cyan-500/10 group-hover:scale-110 transition-transform pointer-events-none"
                  size={120}
                />
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="p-2 bg-cyan-500/10 rounded-xl text-cyan-500">
                      <Star size={20} fill="currentColor" />
                    </div>
                    <span className="text-[9px] font-black bg-cyan-500 text-black px-2.5 py-1 rounded-lg uppercase tracking-wider">
                      {tierLabel}
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Available Points
                  </p>
                  <h4 className="text-4xl font-black text-white italic tracking-tighter mt-1">
                    {statsLoading ? "—" : stats.loyaltyPoints.toLocaleString()}
                  </h4>
                </div>

                <div className="mt-4 space-y-2 relative z-10">
                  {rewardMsg.text && (
                    <p
                      className={`text-[11px] font-semibold leading-snug ${
                        rewardMsg.type === "success"
                          ? "text-emerald-400"
                          : rewardMsg.type === "error"
                          ? "text-rose-400"
                          : "text-amber-300"
                      }`}
                    >
                      {rewardMsg.text}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={claiming || alreadyClaimedThisMonth}
                    onClick={handleClaimMonthlyReward}
                    className={`w-full py-2.5 px-3 border rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                      alreadyClaimedThisMonth
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 cursor-default"
                        : "bg-cyan-600/20 hover:bg-cyan-600 border-cyan-500/40 text-cyan-200 hover:text-white cursor-pointer"
                    }`}
                  >
                    {claiming ? (
                      <>
                        <Loader2 size={13} className="animate-spin" /> Claiming...
                      </>
                    ) : alreadyClaimedThisMonth ? (
                      <>
                        <CheckCircle2 size={13} /> Monthly Reward Claimed
                      </>
                    ) : (
                      <span>Claim Monthly Reward (+100 pts)</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Real Progress to Gold Tier (500 pts) */}
              <div className={`${cardBg} border rounded-3xl p-5 sm:p-6`}>
                <div className="flex justify-between items-end mb-3">
                  <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest leading-none">
                    Gold Tier Progress (500 pts)
                  </p>
                  <p className="text-[11px] font-black text-white italic leading-none">
                    {tierProgress}%
                  </p>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${tierProgress}%` }}
                    transition={{ duration: 0.9 }}
                    className="h-full bg-gradient-to-r from-cyan-600 to-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM SECTION — Real Purchase Analytics & Clickable Action Items */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 pb-10">
            <div
              className={`lg:col-span-8 ${cardBg} border rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-8`}
            >
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-6">
                Shopping Activity Analytics (Last 6 Months)
              </h3>
              <div className="h-[200px] min-h-[200px] w-full">
                {statsLoading ? (
                  <div className="h-full w-full rounded-2xl bg-white/[0.03] animate-pulse" />
                ) : stats.myOrders === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center border border-dashed border-white/10 rounded-2xl text-center p-4">
                    <p className="text-xs font-bold text-slate-400">
                      No purchase activity yet
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Your monthly spending trend will appear here after your first order.
                    </p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200} minWidth={0}>
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="userGlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#ffffff08"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        stroke="#64748b"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(val) => [formatPKR(val), "Spent"]}
                        contentStyle={{
                          backgroundColor: "#0F111A",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: "12px",
                          fontSize: "11px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#06b6d4"
                        strokeWidth={3}
                        fill="url(#userGlow)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* CLICKABLE ACTION ITEMS */}
            <div
              className={`lg:col-span-4 ${cardBg} border rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-8`}
            >
              <h3
                className={`text-[10px] font-black ${
                  isLight ? "text-slate-600" : "text-slate-500"
                } uppercase tracking-[0.3em] mb-6 flex items-center gap-2`}
              >
                <ListTodo size={14} /> My Action Items
              </h3>
              <div className="space-y-4">
                <ReminderItem
                  isLight={isLight}
                  label="Complete Profile Verification"
                  time="Profile"
                  color="bg-rose-500"
                  onClick={() => navigate("/profile")}
                />
                <ReminderItem
                  isLight={isLight}
                  label="Claim Weekend Discount"
                  time="Offers"
                  color="bg-emerald-500"
                  onClick={() => navigate("/products")}
                />
                <ReminderItem
                  isLight={isLight}
                  label="Leave Product Reviews"
                  time="Reviews"
                  color="bg-cyan-500"
                  onClick={() => navigate("/reviews")}
                />
              </div>
            </div>
          </div>
        </main>
        <HelpWidget />
      </div>
    </div>
  );
}

const StatCard = ({
  isLight,
  loading,
  title,
  displayValue,
  icon: Icon,
  color,
  trend,
  onClick,
}) => {
  const themes = {
    cyan: isLight
      ? "text-cyan-600 bg-cyan-50 border-cyan-200"
      : "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    purple: isLight
      ? "text-purple-600 bg-purple-50 border-purple-200"
      : "text-purple-400 bg-purple-500/10 border-purple-500/20",
    emerald: isLight
      ? "text-emerald-600 bg-emerald-50 border-emerald-200"
      : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    blue: isLight
      ? "text-blue-600 bg-blue-50 border-blue-200"
      : "text-blue-400 bg-blue-500/10 border-blue-500/20",
  };
  const cardBg = isLight
    ? "bg-white border-gray-200 shadow-sm"
    : "bg-[#1A1D2B] border-white/5 shadow-xl";
  return (
    <motion.div
      whileHover={{ y: -4 }}
      onClick={onClick}
      className={`${cardBg} border p-5 sm:p-6 rounded-[2rem] transition-all ${
        onClick ? "cursor-pointer hover:border-cyan-500/30" : ""
      }`}
    >
      <div className={`p-3 rounded-2xl inline-flex mb-4 border ${themes[color]}`}>
        <Icon size={20} />
      </div>
      <p
        className={`text-[9px] font-black ${
          isLight ? "text-slate-600" : "text-slate-500"
        } uppercase tracking-widest italic mb-1`}
      >
        {title}
      </p>
      <div className="flex justify-between items-end gap-2">
        {loading ? (
          <div className="h-8 w-20 bg-white/10 rounded-lg animate-pulse" />
        ) : (
          <h3
            className={`text-2xl sm:text-3xl font-black ${
              isLight ? "text-slate-800" : "text-white"
            } tracking-tighter italic truncate`}
          >
            {displayValue}
          </h3>
        )}
        <span
          className={`text-[9px] font-black ${
            isLight ? "text-slate-500" : "text-slate-500"
          } uppercase tracking-tighter shrink-0`}
        >
          {trend}
        </span>
      </div>
    </motion.div>
  );
};

const ReminderItem = ({ isLight, label, time, color, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center justify-between gap-2 group cursor-pointer ${
      isLight ? "border-slate-200" : "border-white/5"
    } border-b pb-3 last:border-0 text-left`}
  >
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          isLight
            ? "bg-slate-300 group-hover:bg-cyan-500"
            : "bg-slate-700 group-hover:bg-cyan-500"
        } transition-colors`}
      />
      <p
        className={`text-xs font-bold truncate ${
          isLight
            ? "text-slate-700 group-hover:text-cyan-600"
            : "text-slate-300 group-hover:text-cyan-400"
        } transition-all`}
      >
        {label}
      </p>
    </div>
    <span
      className={`text-[8px] font-black px-2.5 py-0.5 rounded-full text-white uppercase tracking-wider shrink-0 flex items-center gap-1 ${color}`}
    >
      {time} <ArrowRight size={9} />
    </span>
  </button>
);

export default Dashboard;
