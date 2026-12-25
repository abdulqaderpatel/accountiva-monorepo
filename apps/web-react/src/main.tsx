import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import App from "./App";
import { configureApi, setActiveOrganizationId } from "@accountiva/api";
import { apiBaseURL } from "./lib/api-base";
import { authClient } from "./lib/auth-client";
import { logoutAndRedirect } from "./lib/logout";

const initialOrgId = typeof window !== "undefined" ? localStorage.getItem("accountiva_org_id") : null;
if (initialOrgId) {
  setActiveOrganizationId(initialOrgId);
}

let isHandlingUnauthorized = false;

// Configure @accountiva/api to target correct API base URL, organization ID, and 401 handler
configureApi({
  baseURL: apiBaseURL,
  getOrganizationId: () => (typeof window !== "undefined" ? localStorage.getItem("accountiva_org_id") : null),
  onUnauthorized: async () => {
    if (typeof window === "undefined" || isHandlingUnauthorized) return;
    const publicPaths = [
      "/login",
      "/signup",
      "/verify-email",
      "/reset-password",
      "/forgot-password",
      "/accept-invitation",
    ];
    const isPublicPath =
      publicPaths.includes(window.location.pathname) ||
      window.location.pathname.startsWith("/invoices/") ||
      window.location.pathname.startsWith("/invite/");
    if (!isPublicPath) {
      isHandlingUnauthorized = true;
      try {
        // Verify whether the auth session itself is actually invalid before logging out.
        const session = await (authClient as any).getSession();
        if (session?.data?.user) {
          isHandlingUnauthorized = false;
          return;
        }
      } catch {
        // Proceed with logout if session verification fails.
      }
      const redirect = `${window.location.pathname}${window.location.search}`;
      void logoutAndRedirect({
        signOut: (signal) => (authClient as any).signOut({ fetchOptions: { signal } }),
        clearPersistentState: () => {
          localStorage.removeItem("accountiva_session");
          localStorage.removeItem("accountiva_org_id");
          localStorage.removeItem("accountiva_cached_organizations");
          localStorage.removeItem("accountiva_org_currency");
          localStorage.removeItem("accountiva_onboarding_completed");
        },
        search: { redirect },
      });
    }
  },
});

// Clean up transient OAuth query parameters (?code=...&state=...) from browser URL if present
if (typeof window !== "undefined" && window.location.search) {
  const params = new URLSearchParams(window.location.search);
  if (params.has("code") || params.has("state")) {
    params.delete("code");
    params.delete("state");
    params.delete("scope");
    params.delete("authuser");
    params.delete("prompt");
    const cleanSearch = params.toString();
    const cleanUrl = window.location.pathname + (cleanSearch ? `?${cleanSearch}` : "") + window.location.hash;
    window.history.replaceState(null, "", cleanUrl);
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
