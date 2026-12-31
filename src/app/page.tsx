"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { parseGithubUrl } from "@/lib/github-url";
import { setActiveUsername } from "@/lib/active-profile";
import { fetchAuthSession } from "@/lib/auth-client";
import { loadClientSettings, SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";
import {
  setPendingTurnstileToken,
  shouldRequireTurnstile,
} from "@/lib/turnstile-client";
import { TAB_PATHS } from "@/lib/routes";
import { Navbar } from "@/components/Navbar";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import {
  ArrowRight,
  FolderGit2,
  Github,
  Layers,
  PenTool,
  Search,
  Sparkles,
  Star,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<{ login: string } | null>(null);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [hasByoToken, setHasByoToken] = useState(false);

  const needsTurnstile = shouldRequireTurnstile({
    siteKey: turnstileSiteKey,
    isSignedIn: Boolean(authUser),
    hasByoToken,
  });

  useEffect(() => {
    const syncToken = () => {
      setHasByoToken(Boolean(loadClientSettings().githubToken.trim()));
    };
    syncToken();
    window.addEventListener(SETTINGS_UPDATED_EVENT, syncToken);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, syncToken);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("authError");
    if (code) {
      const messages: Record<string, string> = {
        not_configured: "GitHub Sign-In is not configured on this deployment yet.",
        invalid_state: "Sign-in session expired or could not be verified. Please try again.",
        token_exchange_failed: "GitHub sign-in could not be completed. Please try again.",
        missing_token: "GitHub did not return a valid sign-in token. Please try again.",
        user_fetch_failed: "Could not read your GitHub profile identity. Please try again.",
        invalid_user: "GitHub returned an incomplete profile. Please try again.",
        oauth_error: "Something went wrong during GitHub sign-in. Please try again.",
      };
      setAuthErrorMsg(messages[code] ?? "GitHub sign-in failed. Please try again.");
      // Remove query param so refreshing doesn't repeat the notice.
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }

    let active = true;
    fetchAuthSession()
      .then((data) => {
        if (!active || !data) return;
        setAuthUser(data.user ?? null);
        setAuthConfigured(Boolean(data.authConfigured));
        setTurnstileSiteKey(data.turnstileSiteKey ?? null);
      });
    return () => {
      active = false;
    };
  }, []);

  const goToDashboard = (inputOverride?: string) => {
    const parsed = parseGithubUrl(inputOverride ?? query);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    if (needsTurnstile && turnstileToken) {
      setPendingTurnstileToken(turnstileToken);
      setTurnstileToken(null);
    }
    setActiveUsername(parsed.username);
    router.push(TAB_PATHS.overview);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    goToDashboard();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
              <Sparkles className="h-3 w-3" />
              GitHub Profile Intelligence &amp; Recruiter Audit
            </div>

            <div className="flex items-center gap-2">
              {authUser ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
                  <Github className="h-3 w-3" />
                  Connected: @{authUser.login}
                </span>
              ) : (
                <a
                  href="/api/auth/github?returnTo=/"
                  title={
                    authConfigured
                      ? "Sign in with GitHub (read:user only)"
                      : "GitHub OAuth (configure AUTH_GITHUB_ID & AUTH_GITHUB_SECRET)"
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  <Github className="h-3 w-3" />
                  Connect GitHub
                </a>
              )}

              <a
                href="https://github.com/Hemanthsai456/GitVeda"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
              >
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                Star on GitHub
              </a>
            </div>
          </div>

          {authErrorMsg && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              <span>{authErrorMsg}</span>
              <button
                type="button"
                onClick={() => setAuthErrorMsg(null)}
                className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                Dismiss
              </button>
            </div>
          )}

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:whitespace-nowrap sm:text-[2.15rem] sm:leading-tight">
            Turn your GitHub into an{" "}
            <span className="text-emerald-400">undeniable signal</span>.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            Paste any GitHub username or profile URL to compute a 1000-point
            deterministic Recruiter-Signal Index, inspect tests &amp; CI hygiene,
            and review verifiable collaboration proof.
          </p>

          <form onSubmit={handleSubmit} className="mt-6">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="home-search-input"
                  name="username"
                  aria-label="GitHub username or profile URL"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="github.com/username or @username"
                  className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 py-3 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
              >
                Analyze Profile
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-2.5 text-xs font-medium text-rose-400">{error}</p>
            )}

            {needsTurnstile && turnstileSiteKey && (
              <div className="mt-3 min-h-[1px]">
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  onVerify={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                />
              </div>
            )}
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>Try:</span>
            {["Hemanthsai456", "tiangolo", "torvalds"].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => goToDashboard(sample)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              >
                @{sample}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">
            Accepted formats:{" "}
            <code className="font-mono text-zinc-300">username</code> ·{" "}
            <code className="font-mono text-zinc-300">@username</code> ·{" "}
            <code className="font-mono text-zinc-300">github.com/username</code> ·{" "}
            <code className="font-mono text-zinc-300">https://github.com/username</code>
          </p>
          <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
            3 free guest searches per browser · Sign in with GitHub or add a personal{" "}
            <span className="font-medium text-emerald-400">GitHub token</span> in{" "}
            <span className="font-medium text-zinc-300">Settings</span> for unlimited scans.
          </p>

          <div className="mt-8 grid gap-3.5 sm:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "1000-Pt Signal Index",
                desc: "4 independent pillars grounded in tests, CI/CD, merged PRs, and flagship system depth.",
              },
              {
                icon: FolderGit2,
                title: "Repository Audit",
                desc: "Per-repo Health Scores, README checks, domain tags, and full-screen audit checklists.",
              },
              {
                icon: PenTool,
                title: "Brand Studio",
                desc: "Upcoming workspace for rewritten GitHub bio, LinkedIn copy, and README templates.",
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4"
              >
                <card.icon className="h-4.5 w-4.5 text-emerald-400" />
                <h3 className="mt-2.5 text-sm font-semibold text-white">
                  {card.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
