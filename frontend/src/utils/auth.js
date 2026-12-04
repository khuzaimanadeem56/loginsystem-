// Centralized session & auth storage utility
// Supports both persistent (localStorage via Remember Me) and tab/browser session (sessionStorage)

const ADMIN_FALLBACK_EMAIL = "khuzi56@gmail.com";

export function getStoredToken() {
  try {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token") ||
      null
    );
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (!raw || raw === "undefined" || raw === "null") return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function isAdminUser(user) {
  if (!user) return false;
  return (
    user.role === "admin" ||
    String(user.email || "").trim().toLowerCase() === ADMIN_FALLBACK_EMAIL
  );
}

export function isAuthenticated() {
  const user = getStoredUser();
  const token = getStoredToken();
  return Boolean(user && (user._id || user.email || token));
}

export function saveSession({ user, token, remember = true }) {
  try {
    // Clear any stale session from the other storage first
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    sessionStorage.removeItem("user");
    sessionStorage.removeItem("token");

    const target = remember ? localStorage : sessionStorage;
    if (token) {
      target.setItem("token", token);
    }
    if (user) {
      const normalizedUser = {
        ...user,
        role: isAdminUser(user) ? "admin" : user.role || "user",
      };
      target.setItem("user", JSON.stringify(normalizedUser));
    }
    window.dispatchEvent(new Event("auth-change"));
  } catch (err) {
    console.error("Failed to save auth session:", err);
  }
}

export function updateStoredUser(updatedUser) {
  if (!updatedUser) return;
  try {
    const normalizedUser = {
      ...updatedUser,
      role: isAdminUser(updatedUser) ? "admin" : updatedUser.role || "user",
    };
    const inSession = Boolean(sessionStorage.getItem("user"));
    const target = inSession ? sessionStorage : localStorage;
    target.setItem("user", JSON.stringify(normalizedUser));
    window.dispatchEvent(
      new CustomEvent("userUpdated", { detail: normalizedUser })
    );
    window.dispatchEvent(new Event("auth-change"));
  } catch (err) {
    console.error("Failed to update stored user:", err);
  }
}

export function clearSession() {
  try {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem("pending_checkout");
    sessionStorage.removeItem("user");
    sessionStorage.removeItem("token");
    window.dispatchEvent(new Event("auth-change"));
  } catch (err) {
    console.error("Failed to clear auth session:", err);
  }
}

export function getAuthHeaders() {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
