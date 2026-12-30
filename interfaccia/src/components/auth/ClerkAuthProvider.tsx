import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider, useAuth } from "@clerk/react";
import { itLocalization } from "./clerkItalian";
import { setTokenGetter } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";

// Brand Clerk here once: it styles sign-in, sign-up and the user menu.
const appearance = {
  variables: {
    colorPrimary: "#111827",
    colorPrimaryForeground: "#F7F5F0",
    colorBackground: "#FFFFFF",
    colorForeground: "#111827",
    colorInput: "#FFFFFF",
    colorInputForeground: "#111827",
    colorBorder: "#111827",
    fontFamily: "'Plus Jakarta Sans Variable', system-ui, sans-serif",
    borderRadius: "12px",
  },
};

interface ClerkConfig {
  enabled: boolean;
  publishable_key: string;
  proxy_url: string;
}

// Registers Clerk's getToken with the fetch layer and clears cached data when the user changes.
function AuthBridge({ children }: { children: React.ReactNode }) {
  const { getToken, userId, isLoaded } = useAuth();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setTokenGetter(() => getToken());
    setReady(true);
    return () => setTokenGetter(null);
  }, [getToken]);
  useEffect(() => {
    if (isLoaded) queryClient.removeQueries({ predicate: (q) => ["me", "squad", "leagues", "league", "invite", "admin-log"].includes(String(q.queryKey[0])) });
  }, [userId, isLoaded]);
  if (!ready) return null;
  return <>{children}</>;
}

// Starts Clerk from the backend's runtime config, so deploy's live keys need no rebuild.
// Must render inside <BrowserRouter> so Clerk navigates without reloading.
export default function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  // Retries while the backend restarts (e.g. right after provisioning): the app's
  // Clerk components crash if they ever render without <ClerkProvider>.
  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = (await (await fetch(`/api/clerk/config`)).json()) as ClerkConfig;
        if (cfg.enabled) {
          if (!cancelled) setConfig(cfg);
          return;
        }
      } catch {
        // backend restarting — retry below
      }
      if (cancelled) return;
      if (attempt >= 20) {
        setUnavailable(true);
        return;
      }
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable) return <p style={{ padding: 24 }}>Accesso non disponibile al momento. Ricarica la pagina per riprovare.</p>;
  if (!config) return null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      localization={itLocalization}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      <AuthBridge>{children}</AuthBridge>
    </ClerkProvider>
  );
}
