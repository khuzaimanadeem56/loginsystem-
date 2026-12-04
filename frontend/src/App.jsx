import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LoadingProvider } from "./contexts/LoadingContext";
import GlobalLoader from "./components/GlobalLoader";
import ProtectedRoute from "./components/ProtectedRoute";
import { isAuthenticated, getStoredUser, isAdminUser } from "./utils/auth";

// Keep auth entry pages eagerly loaded for instant first paint
import Login from "./pages/Login";
import Register from "./pages/Register";

// Lazy-load secondary & heavy pages (charts, PDF, admin tables) to keep initial bundle fast
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Reviews = lazy(() => import("./pages/Reviews"));
const Products = lazy(() => import("./pages/Products"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Cart = lazy(() => import("./pages/Cart"));
const Success = lazy(() => import("./pages/Success"));
const Cancel = lazy(() => import("./pages/Cancel"));
const OrderHistory = lazy(() => import("./pages/OrderHistory"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AllUsers = lazy(() => import("./pages/AllUsers"));
const AdminReviews = lazy(() => import("./pages/AdminReviews"));
const AddInventory = lazy(() => import("./pages/AddInventory"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const AdminHelp = lazy(() => import("./pages/AdminHelp"));

function RouteFallback() {
  return (
    <div className="h-screen w-full bg-[#0F111A] flex flex-col items-center justify-center gap-3 text-slate-400">
      <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
      <p className="text-xs font-bold uppercase tracking-widest">Loading page...</p>
    </div>
  );
}

function FallbackRedirect() {
  if (isAuthenticated()) {
    const user = getStoredUser();
    return (
      <Navigate
        to={isAdminUser(user) ? "/admin/dashboard" : "/dashboard"}
        replace
      />
    );
  }
  return <Navigate to="/login" replace />;
}

function App() {
  return (
    <LoadingProvider>
      <BrowserRouter>
        <GlobalLoader />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* PUBLIC AUTH ROUTES */}
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />

            {/* PROTECTED USER ROUTES */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reviews"
              element={
                <ProtectedRoute>
                  <Reviews />
                </ProtectedRoute>
              }
            />
            <Route
              path="/products"
              element={
                <ProtectedRoute>
                  <Products />
                </ProtectedRoute>
              }
            />
            <Route
              path="/products/:id"
              element={
                <ProtectedRoute>
                  <ProductDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute>
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cart"
              element={
                <ProtectedRoute>
                  <Cart />
                </ProtectedRoute>
              }
            />
            <Route
              path="/success"
              element={
                <ProtectedRoute>
                  <Success />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cancel"
              element={
                <ProtectedRoute>
                  <Cancel />
                </ProtectedRoute>
              }
            />
            <Route
              path="/order-history"
              element={
                <ProtectedRoute>
                  <OrderHistory />
                </ProtectedRoute>
              }
            />

            {/* PROTECTED ADMIN ROUTES */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireAdmin>
                  <AllUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reviews"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminReviews />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory"
              element={
                <ProtectedRoute requireAdmin>
                  <AddInventory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminOrders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/help"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminHelp />
                </ProtectedRoute>
              }
            />

            {/* CATCH-ALL FALLBACK */}
            <Route path="*" element={<FallbackRedirect />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </LoadingProvider>
  );
}

export default App;
