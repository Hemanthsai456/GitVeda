"use client";

import { useEffect } from "react";
import { KeyRound, RefreshCw, ShieldCheck, Trash2, X } from "lucide-react";
import { clearAllSessionCache } from "@/lib/session-cache";
import { SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  githubToken: string;
  onSaveGithubToken: (token: string) => void;
  includePrivateAggregate: boolean;
  onToggleIncludePrivate: (enabled: boolean) => void;
  onClearAll: () => void;
}

export function SettingsModal({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  githubToken,
  onSaveGithubToken,
  includePrivateAggregate,
  onToggleIncludePrivate,
  onClearAll,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Settings</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            onClose();
          }}
        >
          {/* Personal GitHub Token For Deep Scan(Optional) */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
            <label
              htmlFor="settings-github-token"
              className="flex items-center gap-1.5 text-xs font-semibold text-white"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              GitHub Personal Access Token (Optional)
            </label>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Add a read-only personal token for higher rate limits, full contribution
              history, and all-repository deep scans using your own quota.
            </p>
            <input
              id="settings-github-token"
              name="githubToken"
              type="password"
              autoComplete="off"
              value={githubToken}
              onChange={(e) => onSaveGithubToken(e.target.value)}
              placeholder="github_pat_... or ghp_..."
              className="mt-3 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />

            <label
              htmlFor="settings-include-private"
              className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-zinc-300"
            >
              <input
                id="settings-include-private"
                name="includePrivateAggregate"
                type="checkbox"
                checked={includePrivateAggregate}
                onChange={(e) => onToggleIncludePrivate(e.target.checked)}
                disabled={!githubToken.trim()}
                className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500 disabled:opacity-40"
              />
              <span className={!githubToken.trim() ? "text-zinc-500" : ""}>
                Include my private repo <span className="font-medium text-zinc-200">aggregate counts only</span>{" "}
                when analyzing my own username (no repo names or code exposed).
              </span>
            </label>

            <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
              Kept only in your current browser tab (cleared when closed) and never stored
              or logged on the server. When analyzing someone else, private repositories are
              always excluded.
            </p>
          </div>

          {/* Optional Gemini Override */}
          <div>
            <label
              htmlFor="settings-gemini-key"
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-300"
            >
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
              Gemini API Key (Optional)
            </label>
            <p className="mt-1 text-xs text-zinc-500">
              Add your own Gemini key for higher reliability on AI summaries and repository
              critiques. Stored only in your browser.
            </p>
            <input
              id="settings-gemini-key"
              name="geminiApiKey"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => onSaveApiKey(e.target.value)}
              placeholder="AQ... or AIza..."
              className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAllSessionCache();
                  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Cache
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllSessionCache();
                  onClearAll();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Keys
              </button>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Done
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
