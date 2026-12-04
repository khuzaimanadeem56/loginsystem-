import { useEffect, useState } from "react";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";
import { FcGoogle } from "react-icons/fc";
import { Loader2 } from "lucide-react";
import { getApiUrl } from "../config/api";

const BUILD_GOOGLE_CLIENT_ID = (
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  import.meta.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  ""
).trim();

let cachedRuntimeClientId = BUILD_GOOGLE_CLIENT_ID;
let configRequestPromise = null;

async function resolveGoogleClientId() {
  if (cachedRuntimeClientId) return cachedRuntimeClientId;

  if (!configRequestPromise) {
    configRequestPromise = fetch(getApiUrl("/auth/config"))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const id = typeof data?.googleClientId === "string" ? data.googleClientId.trim() : "";
        if (id) {
          cachedRuntimeClientId = id;
        }
        return id;
      })
      .catch(() => "")
      .finally(() => {
        configRequestPromise = null;
      });
  }

  return configRequestPromise;
}

function GoogleButtonInner({ mode = "signin", rememberMe = false, onSuccess, onError, disabled = false }) {
  const [loading, setLoading] = useState(false);

  const label = mode === "signup" ? "Sign up with Google" : "Sign in with Google";

  const login = useGoogleLogin({
    scope: "openid email profile",
    onSuccess: async (tokenResponse) => {
      if (!tokenResponse?.access_token) {
        onError?.("Google did not return an access token. Please try again.");
        return;
      }

      setLoading(true);
      onError?.("");
      try {
        const res = await fetch(getApiUrl("/auth/google"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accessToken: tokenResponse.access_token,
            rememberMe,
          }),
        });

        let data = null;
        try {
          data = await res.json();
        } catch {
          data = { message: `Server error (${res.status})` };
        }

        if (!res.ok || !data?.user) {
          onError?.(
            data?.message || "Google authentication failed. Please try again."
          );
          return;
        }

        onSuccess?.(data);
      } catch (err) {
        console.error("Google OAuth backend exchange error:", err);
        onError?.(
          "Could not complete Google sign-in with the server. Please check your connection and try again."
        );
      } finally {
        setLoading(false);
      }
    },
    onError: (errResponse) => {
      console.error("Google OAuth popup error:", errResponse);
      const errCode = errResponse?.error;
      if (errCode === "access_denied") {
        onError?.("Google sign-in was cancelled. Please grant permission to continue.");
      } else if (errCode === "popup_closed_by_user") {
        onError?.("Google sign-in window was closed before completing login.");
      } else {
        onError?.(
          errResponse?.error_description ||
            "Google sign-in failed. Please verify popups are allowed and try again."
        );
      }
    },
    onNonOAuthError: (nonOAuthErr) => {
      if (nonOAuthErr?.type === "popup_closed") {
        onError?.("Google sign-in window was closed before completing login.");
      } else if (nonOAuthErr?.type === "popup_failed_to_open") {
        onError?.("Popup was blocked by your browser. Please allow popups for this site and try again.");
      } else {
        onError?.("Unable to open Google sign-in. Please try again.");
      }
    },
  });

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={() => {
        onError?.("");
        login();
      }}
      className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {loading ? (
        <>
          <Loader2 size={16} className="animate-spin text-cyan-400" />
          <span>Connecting to Google...</span>
        </>
      ) : (
        <>
          <FcGoogle size={18} />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export default function GoogleAuthButton(props) {
  const label = props.mode === "signup" ? "Sign up with Google" : "Sign in with Google";
  const [clientId, setClientId] = useState(() => cachedRuntimeClientId);
  const [configLoading, setConfigLoading] = useState(() => !cachedRuntimeClientId);

  useEffect(() => {
    if (clientId) {
      setConfigLoading(false);
      return;
    }

    let cancelled = false;
    setConfigLoading(true);
    resolveGoogleClientId().then((resolvedId) => {
      if (cancelled) return;
      if (resolvedId) {
        setClientId(resolvedId);
      }
      setConfigLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled={props.disabled || configLoading}
        onClick={async () => {
          props.onError?.("");
          setConfigLoading(true);
          const resolvedId = await resolveGoogleClientId();
          setConfigLoading(false);
          if (resolvedId) {
            setClientId(resolvedId);
            return;
          }
          props.onError?.(
            "Google Sign-In is not configured yet. Please set GOOGLE_CLIENT_ID or VITE_GOOGLE_CLIENT_ID in your environment variables."
          );
        }}
        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {configLoading ? (
          <>
            <Loader2 size={16} className="animate-spin text-cyan-400" />
            <span>Loading Google Sign-In...</span>
          </>
        ) : (
          <>
            <FcGoogle size={18} />
            <span>{label}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <GoogleButtonInner {...props} />
    </GoogleOAuthProvider>
  );
}
