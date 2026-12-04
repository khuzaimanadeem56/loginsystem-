// Detect environment variables across Vite, Next.js, and CRA conventions
const getEnvVar = () => {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    return (
      import.meta.env.VITE_API_URL ||
      import.meta.env.NEXT_PUBLIC_API_URL ||
      import.meta.env.VITE_BACKEND_URL ||
      import.meta.env.VITE_API_BASE_URL ||
      ""
    );
  }
  if (typeof process !== "undefined" && process.env) {
    return (
      process.env.REACT_APP_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      process.env.VITE_API_URL ||
      ""
    );
  }
  return "";
};

const raw = getEnvVar().trim();
const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(raw);

// Clean trailing slashes
let cleaned = raw.replace(/\/+$/, "");

// HTTPS / Protocol Mismatch Guard:
// If the frontend is hosted over HTTPS, upgrade any remote HTTP API URLs to HTTPS to prevent mixed content blocking.
const isBrowser = typeof window !== "undefined" && Boolean(window.location);
const isHttpsFrontend = isBrowser && window.location.protocol === "https:";

if (cleaned && !isLocalhost) {
  if (cleaned.startsWith("http://") && (isHttpsFrontend || import.meta.env?.PROD)) {
    cleaned = cleaned.replace(/^http:\/\//i, "https://");
  } else if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://") && !cleaned.startsWith("/")) {
    cleaned = (isHttpsFrontend || import.meta.env?.PROD ? "https://" : "http://") + cleaned;
  }
}

// In production:
// 1. If a valid remote backend URL is provided (e.g. Render, Railway, or separate Vercel deployment), use it.
// 2. If no URL is provided (or if it was left as localhost), use relative "/api" for same-domain Vercel rewrites.
// In local development:
// Use the configured URL or default to "http://localhost:5000".
export const API_URL = import.meta.env?.PROD
  ? (cleaned && !isLocalhost ? cleaned : "/api")
  : (cleaned || "http://localhost:5000");

// Safe helper to construct endpoint URLs without duplicate /api prefixes
export const getApiUrl = (endpoint = "") => {
  const base = (API_URL || "").replace(/\/+$/, "");
  let cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  if (base.endsWith("/api") && cleanEndpoint.startsWith("/api/")) {
    cleanEndpoint = cleanEndpoint.replace(/^\/api/, "");
  }

  return `${base}${cleanEndpoint}`;
};

// Safe helper to resolve image URLs across Cloudinary (with auto WebP/quality optimization), Data URIs, and legacy /uploads paths
export const getImageUrl = (imagePath, { width = 800 } = {}) => {
  if (!imagePath || typeof imagePath !== "string") return "";
  const trimmed = imagePath.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    // Automatically inject Cloudinary f_auto,q_auto optimization for faster page loads
    if (
      trimmed.includes("res.cloudinary.com/") &&
      trimmed.includes("/image/upload/") &&
      !trimmed.includes("/f_auto")
    ) {
      return trimmed.replace(
        "/image/upload/",
        `/image/upload/f_auto,q_auto,w_${width},c_limit/`
      );
    }
    return trimmed;
  }
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/uploads/${trimmed}`;
  const base = (API_URL || "").replace(/\/+$/, "");
  return `${base}${cleanPath}`;
};
