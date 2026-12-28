"use client";

import { useEffect, useState } from "react";
import { LEGAL_ACCEPTED_EVENT, LEGAL_ACCEPTED_KEY } from "@/components/LegalConsentModal";
import {
  AlertTriangle,
  Check,
  Cookie,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  COOKIE_INVENTORY,
  loadCookieConsent,
  OPEN_COOKIE_SETTINGS_EVENT,
  saveCookieConsent,
  type CookieConsentState,
} from "@/lib/cookie-consent";

export function CookieConsent() {
  const [mounted, setMounted] = useState(false);
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [prefToggle, setPrefToggle] = useState(true);
  const [perfToggle, setPerfToggle] = useState(true);

  useEffect(() => {
    setMounted(true);
    const existing = loadCookieConsent();
    const checkLegalAndShow = () => {
      try {
        const legalDone = window.localStorage.getItem(LEGAL_ACCEPTED_KEY) === "true";
        if (existing) {
          setConsent(existing);
          setPrefToggle(existing.preferences);
          setPerfToggle(existing.performance);
          setShowBanner(false);
        } else if (legalDone) {
          setShowBanner(true);
        } else {
          setShowBanner(false);
        }
      } catch {
        setShowBanner(!existing);
      }
    };

    checkLegalAndShow();

    const onLegalAccepted = () => {
      if (!loadCookieConsent()) setShowBanner(true);
    };

    const onOpen = () => {
      const current = loadCookieConsent();
      if (current) {
        setPrefToggle(current.preferences);
        setPerfToggle(current.performance);
      }
      setShowModal(true);
    };
    window.addEventListener(LEGAL_ACCEPTED_EVENT, onLegalAccepted);
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    return () => {
      window.removeEventListener(LEGAL_ACCEPTED_EVENT, onLegalAccepted);
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    };
  }, []);

  if (!mounted) return null;

  const applyChoice = (next: CookieConsentState) => {
    saveCookieConsent(next);
    setConsent(next);
    setPrefToggle(next.preferences);
    setPerfToggle(next.performance);
    setShowBanner(false);
    setShowModal(false);
  };

  const acceptAll = () =>
    applyChoice({
      mode: "all",
      essential: true,
      preferences: true,
      performance: true,
      updatedAt: new Date().toISOString(),
    });

  const acceptEssentialOnly = () =>
    applyChoice({
      mode: "essential",
      essential: true,
      preferences: false,
      performance: false,
      updatedAt: new Date().toISOString(),
    });

  const rejectAll = () =>
    applyChoice({
      mode: "rejected",
      essential: false,
      preferences: false,
      performance: false,
      updatedAt: new Date().toISOString(),
    });

  const saveCustom = () =>
    applyChoice({
      mode: "custom",
      essential: true,
      preferences: prefToggle,
      performance: perfToggle,
      updatedAt: new Date().toISOString(),
    });

  return (
    <>
      {/* Subtle warning bar if user explicitly rejected all cookies */}
      {consent?.mode === "rejected" && !showBanner && !showModal && (
        <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-zinc-950/95 px-4 py-2.5 text-xs text-amber-200 shadow-xl backdrop-blur print:hidden">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            Cookies are rejected - sign-in, guest quota tracking, theme saving, and caching will not work properly.
          </span>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-medium text-amber-200 hover:bg-amber-500/25"
          >
            Manage Cookies
          </button>
        </div>
      )}

      {/* Initial Bottom Consent Banner */}
      {showBanner && !showModal && (
        <div
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-4xl rounded-2xl border border-zinc-700/80 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-md print:hidden"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-white">We use cookies</p>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  Essential cookies keep sign-in, CSRF security, and guest search limits working.
                  Optional cookies save your theme and speed up tab switching. Rejecting all cookies
                  may prevent core features from working properly.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Inspect
              </button>
              <button
                type="button"
                onClick={rejectAll}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
              >
                Reject All
              </button>
              <button
                type="button"
                onClick={acceptEssentialOnly}
                className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:bg-zinc-700"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
              >
                <Check className="h-3.5 w-3.5" />
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect & Manage Cookies Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm print:hidden">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">Cookie &amp; Storage Settings</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close cookie settings"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {/* Category toggles */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-white">Essential Cookies</p>
                    <p className="text-[11px] text-zinc-400">
                      Required for GitHub Sign-In, CSRF protection, and guest search limits.
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    Always Required
                  </span>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-white">Preferences</p>
                    <p className="text-[11px] text-zinc-400">
                      Saves your theme (Light/Dark/System) and optional browser-only API keys.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefToggle}
                    onChange={(e) => setPrefToggle(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-white">Performance &amp; Caching</p>
                    <p className="text-[11px] text-zinc-400">
                      Temporarily caches reports in your tab so switching pages is instant.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={perfToggle}
                    onChange={(e) => setPerfToggle(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500"
                  />
                </label>
              </div>

              {/* Full Cookie Inventory Table */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Cookies &amp; Browser Storage Used
                </h3>
                <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950/50">
                  {COOKIE_INVENTORY.map((item) => (
                    <div
                      key={item.name}
                      className="flex flex-col gap-1 px-3.5 py-2.5 text-[11px] sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-zinc-200">{item.name}</span>
                        <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                          {item.category}
                        </span>
                        <p className="mt-0.5 text-zinc-400">{item.purpose}</p>
                      </div>
                      <div className="shrink-0 font-mono text-[10px] text-zinc-500 sm:text-right">
                        <div>{item.storage}</div>
                        <div>{item.duration}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
              <button
                type="button"
                onClick={rejectAll}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Reject All
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={acceptEssentialOnly}
                  className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  Essential Only
                </button>
                <button
                  type="button"
                  onClick={saveCustom}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Save Choices
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
