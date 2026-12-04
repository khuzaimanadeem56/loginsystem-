import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { getStoredUser, isAuthenticated, isAdminUser } from "../utils/auth";

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [authVersion, setAuthVersion] = useState(0);

  useEffect(() => {
    const recheckAuth = () => {
      setAuthVersion((v) => v + 1);
      if (!isAuthenticated()) {
        navigate("/login", { replace: true, state: { from: location.pathname } });
      }
    };

    // Handle browser back/forward cache (bfcache) restoration after logout
    const handlePageShow = (event) => {
      if (event.persisted || !isAuthenticated()) {
        recheckAuth();
      }
    };

    window.addEventListener("auth-change", recheckAuth);
    window.addEventListener("storage", recheckAuth);
    window.addEventListener("popstate", recheckAuth);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("auth-change", recheckAuth);
      window.removeEventListener("storage", recheckAuth);
      window.removeEventListener("popstate", recheckAuth);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [navigate, location.pathname]);

  // Force check on every render (authVersion triggers re-render on storage/auth events)
  void authVersion;

  if (!isAuthenticated()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  const user = getStoredUser();

  if (requireAdmin && !isAdminUser(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
