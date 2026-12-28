"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  FileText,
  Scale,
  ShieldCheck,
} from "lucide-react";
import {
  JURISDICTION,
  LEGAL_EFFECTIVE_DATE,
  SITE_NAME,
  SITE_OWNER,
} from "@/lib/site-config";

export const LEGAL_ACCEPTED_KEY = "ga_legal_accepted_v1";
export const LEGAL_ACCEPTED_EVENT = "ga:legal-accepted";

type LegalTabId = "terms" | "privacy" | "disclaimer";

const LEGAL_EXEMPT_PATHS = new Set([
  "/privacy",
  "/terms",
  "/cookies",
  "/disclaimer",
  "/sitemap",
]);

const TABS: Array<{
  id: LegalTabId;
  label: string;
  href: string;
  icon: typeof FileText;
}> = [
  { id: "terms", label: "Terms & Conditions", href: "/terms", icon: Scale },
  { id: "privacy", label: "Privacy Policy", href: "/privacy", icon: ShieldCheck },
  { id: "disclaimer", label: "Disclaimer", href: "/disclaimer", icon: FileText },
];

export function LegalConsentModal() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LegalTabId>("terms");
  const [readTabs, setReadTabs] = useState<Record<LegalTabId, boolean>>({
    terms: false,
    privacy: false,
    disclaimer: false,
  });
  const [checked, setChecked] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const accepted = window.localStorage.getItem(LEGAL_ACCEPTED_KEY) === "true";
      if (!accepted && !LEGAL_EXEMPT_PATHS.has(pathname)) {
        setOpen(true);
      } else {
        setOpen(false);
      }
    } catch {
      if (!LEGAL_EXEMPT_PATHS.has(pathname)) setOpen(true);
    }
  }, [pathname]);

  // Reset scroll position to top when switching tabs and unlock immediately if content fits.
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    if (el.scrollHeight <= el.clientHeight + 16) {
      setReadTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
    }
  }, [activeTab, open]);

  if (!mounted || !open) return null;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setReadTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
    }
  };

  const allRead = readTabs.terms && readTabs.privacy && readTabs.disclaimer;
  const activeTabMeta = TABS.find((t) => t.id === activeTab)!;

  const handleContinue = () => {
    if (!allRead || !checked) return;
    try {
      window.localStorage.setItem(LEGAL_ACCEPTED_KEY, "true");
    } catch {
      // ignore storage errors
    }
    setOpen(false);
    window.dispatchEvent(new Event(LEGAL_ACCEPTED_EVENT));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Legal agreement"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:hidden"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-700/80 bg-zinc-900 p-5 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-white">
            Welcome to {SITE_NAME}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Please scroll through each section below ({LEGAL_EFFECTIVE_DATE}) before continuing.
          </p>
        </div>

        {/* 3 Section Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const done = readTabs[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : done
                      ? "border-emerald-500/25 bg-zinc-950/60 text-emerald-400 hover:border-emerald-500/40"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <tab.icon className="h-3.5 w-3.5" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Legal Content Box */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="mt-4 h-64 flex-1 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 text-xs leading-relaxed text-zinc-300"
        >
          {activeTab === "terms" && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Terms &amp; Conditions</h3>
              <p>
                <strong>1. Acceptance:</strong> {SITE_NAME} is operated by{" "}
                <strong>{SITE_OWNER}</strong>. By using this site, you agree to these terms.
              </p>
              <p>
                <strong>2. Intellectual Property (All Rights Reserved):</strong> All source code,
                scoring rubrics, UI design, and original content belong exclusively to{" "}
                <strong>{SITE_OWNER}</strong>. Public access to the website does not grant permission
                to copy, clone, redistribute, or reuse the repository or code without written consent.
              </p>
              <p>
                <strong>3. Acceptable Use:</strong> You agree not to scrape, flood, or automate bulk
                requests against API routes, bypass guest search limits or rate limits, or use
                results for automated hiring rejections without human review.
              </p>
              <p>
                <strong>4. Access &amp; Rate Limits:</strong> Guests receive up to 3 free unique
                profile searches per 24 hours per browser. Continued use requires signing in with
                GitHub (<code className="font-mono">read:user</code> only) or supplying your own
                personal GitHub token in Settings.
              </p>
              <p>
                <strong>5. Third-Party Services:</strong> Data depends on GitHub and (optionally)
                Google Gemini. {SITE_NAME} is not affiliated with GitHub Inc. or Google LLC.
              </p>
              <p>
                <strong>6. Warranties &amp; Liability:</strong> Provided strictly &quot;as is&quot;
                without warranties. To the maximum extent permitted by law, {SITE_OWNER} is not
                liable for indirect or consequential damages arising from use of this tool.
              </p>
              <p>
                <strong>7. Governing Law:</strong> Governed by the laws of <strong>India</strong>,
                with exclusive jurisdiction of the courts in <strong>{JURISDICTION}</strong>.
              </p>
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Privacy Policy</h3>
              <p>
                <strong>1. Data Minimization:</strong> {SITE_NAME} does not run a user database,
                does not sell personal data, and uses no advertising or cross-site trackers.
              </p>
              <p>
                <strong>2. Public GitHub Data:</strong> When analyzing a profile, our server fetches
                public GitHub profile metadata, repositories, READMEs, file tree paths, CI runs,
                commit dates, PRs, reviews, issues, and licenses.
              </p>
              <p>
                <strong>3. Optional GitHub Sign-In (read:user only):</strong> If you sign in, we
                request only basic identity (<code className="font-mono">read:user</code>). Your
                numeric ID, username, name, and avatar are stored in an HMAC-SHA256 signed{" "}
                <code className="font-mono">HttpOnly</code> cookie for up to 7 days, and GitHub&apos;s
                OAuth access token is immediately discarded.
              </p>
              <p>
                <strong>4. Personal Tokens &amp; Private Repo Guard:</strong> Optional personal
                GitHub tokens stay strictly in your browser tab&apos;s{" "}
                <code className="font-mono">sessionStorage</code> and are never logged or cached on
                our server. Cross-user analyses always filter out private repositories.
              </p>
              <p>
                <strong>5. Third-Party Processors:</strong> Requests may interact with GitHub,
                Google Gemini (optional qualitative summaries), Cloudflare Turnstile (optional bot
                protection), and standard hosting infrastructure.
              </p>
              <p>
                <strong>6. Caching &amp; Retention:</strong> Unauthenticated public reports may be
                cached in memory for up to 5 minutes; authenticated or BYO-token requests bypass
                server cache. IP addresses are used transiently in memory solely for rate limiting.
              </p>
              <p>
                <strong>7. Your Rights:</strong> Aligned with India&apos;s DPDP Act 2023 and GDPR
                principles. Clear data anytime by signing out, clearing browser storage, or
                contacting us via GitHub Issues.
              </p>
            </div>
          )}

          {activeTab === "disclaimer" && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Scoring Methodology &amp; AI Disclaimer
              </h3>
              <p>
                <strong>1. Not a Hiring Verdict:</strong> The 1000-point Recruiter-Signal Index and
                independent 0-100 Repo Health Score are grounded in published research and working
                hypotheses (Marlow et al., Saha et al., OpenSSF Scorecard, CHAOSS, StarScout). They
                are exploratory indicators, not hiring guarantees or seniority certifications.
              </p>
              <p>
                <strong>2. Private &amp; Offline Work Is Invisible:</strong> Real-world engineering
                often happens in private company repositories, internal design docs, and team
                reviews. A low or <code className="font-mono">INSUFFICIENT_PUBLIC_DATA</code> score
                reflects limited public evidence, not lack of ability.
              </p>
              <p>
                <strong>3. AI-Assisted Summaries:</strong> Optional Gemini narratives, metadata,
                and repo critiques summarize observable artifacts. Large language models can
                occasionally miss nuance or misinterpret context - always verify linked GitHub
                evidence directly.
              </p>
              <p>
                <strong>4. Domain Fairness:</strong> Projects are evaluated with domain-appropriate
                criteria (including Data Analytics / BI, ML / AI, ETL, Full-Stack, Backend, CLI,
                Libraries, and Systems). Any AI qualitative adjustment on Repo Health Scores is
                strictly bounded to ±5 points.
              </p>
              <p>
                <strong>5. Non-Affiliation:</strong> Independent project not affiliated with,
                endorsed by, or sponsored by GitHub Inc., Microsoft, Google LLC, or Cloudflare.
              </p>
            </div>
          )}
        </div>

        {/* Helper row + full page link */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-zinc-400">
            {!readTabs[activeTab] ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 animate-bounce text-emerald-400" />
                Scroll to the bottom of this section to mark it read
              </>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {activeTabMeta.label} read
              </span>
            )}
          </span>
          <Link
            href={activeTabMeta.href}
            className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
          >
            Read full page
          </Link>
        </div>

        {/* Checkbox appears ONLY after all 3 sections are scrolled to bottom */}
        <div className="mt-4 border-t border-zinc-800 pt-4">
          {allRead ? (
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500"
              />
              <span>
                I have read and agree to the{" "}
                <strong>Terms &amp; Conditions</strong>, <strong>Privacy Policy</strong>, and{" "}
                <strong>Disclaimer</strong>.
              </span>
            </label>
          ) : (
            <p className="text-xs text-zinc-400">
              Sections read:{" "}
              <span className="font-mono font-semibold text-zinc-200">
                {Object.values(readTabs).filter(Boolean).length}/3
              </span>{" "}
              - scroll through all 3 sections to unlock the agreement checkbox.
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!allRead || !checked}
              className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Accept &amp; Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
