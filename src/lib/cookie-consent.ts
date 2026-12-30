export type CookieConsentMode = "all" | "essential" | "rejected" | "custom";

export interface CookieConsentState {
  mode: CookieConsentMode;
  essential: true | false;
  preferences: boolean;
  performance: boolean;
  updatedAt: string;
}

export interface CookieInfo {
  name: string;
  category: "essential" | "preferences" | "performance";
  storage: "HTTP Cookie" | "localStorage" | "sessionStorage";
  duration: string;
  purpose: string;
}

export const CONSENT_COOKIE_NAME = "ga_consent";
export const OPEN_COOKIE_SETTINGS_EVENT = "ga:open-cookie-settings";
export const COOKIE_CONSENT_UPDATED_EVENT = "ga:cookie-consent-updated";

export const COOKIE_INVENTORY: CookieInfo[] = [
  {
    name: "ga_session",
    category: "essential",
    storage: "HTTP Cookie",
    duration: "7 days",
    purpose: "Keeps you signed in via GitHub OAuth (read:user identity only).",
  },
  {
    name: "ga_oauth_state",
    category: "essential",
    storage: "HTTP Cookie",
    duration: "10 minutes",
    purpose: "Protects GitHub Sign-In against cross-site request forgery (CSRF).",
  },
  {
    name: "ga_guest",
    category: "essential",
    storage: "HTTP Cookie",
    duration: "24 hours",
    purpose: "Tracks your 3 free guest profile searches before sign-in is required.",
  },
  {
    name: "ga_consent",
    category: "essential",
    storage: "HTTP Cookie",
    duration: "1 year",
    purpose: "Remembers your cookie consent choice so the banner stays dismissed.",
  },
  {
    name: "ga_theme",
    category: "preferences",
    storage: "localStorage",
    duration: "Persistent",
    purpose: "Saves your Light, Dark, or System default theme selection.",
  },
  {
    name: "ga_github_token / ga_gemini_key",
    category: "preferences",
    storage: "sessionStorage",
    duration: "Tab session",
    purpose: "Optional personal API keys kept strictly inside your browser session.",
  },
  {
    name: "ga_cache_v1:*",
    category: "performance",
    storage: "sessionStorage",
    duration: "15 minutes",
    purpose: "Caches analyzed reports locally for instant tab switching without re-fetching.",
  },
];

export function loadCookieConsent(): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie
      .split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${CONSENT_COOKIE_NAME}=`));
    if (!match) return null;
    const rawValue = match.slice(CONSENT_COOKIE_NAME.length + 1);
    let raw: string;
    try {
      raw = decodeURIComponent(rawValue);
    } catch {
      return null;
    }
    const parsed = JSON.parse(raw) as CookieConsentState;
    if (!parsed || !parsed.mode) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCookieConsent(state: CookieConsentState): void {
  if (typeof document === "undefined") return;
  const encoded = encodeURIComponent(JSON.stringify(state));
  const maxAge = 365 * 24 * 60 * 60;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE_NAME}=${encoded}; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;

  // Clean non-essential storage when disabled or rejected.
  if (!state.preferences) {
    try {
      window.localStorage.removeItem("ga_theme");
    } catch {
      // ignore
    }
  }
  if (!state.performance) {
    try {
      const removeKeys: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith("ga_cache_v1:")) removeKeys.push(k);
      }
      for (const k of removeKeys) window.sessionStorage.removeItem(k);
    } catch {
      // ignore
    }
  }

  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_UPDATED_EVENT, { detail: state }));
}
