"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { setActiveUsername } from "@/lib/active-profile";
import { OPEN_COOKIE_SETTINGS_EVENT } from "@/lib/cookie-consent";
import {
  Cookie,
  ExternalLink,
  GitBranch,
  Github,
  Globe,
  KeyRound,
  MessageSquarePlus,
  ShieldCheck,
} from "lucide-react";

export function Footer() {
  const router = useRouter();
  const year = new Date().getFullYear();

  const openSampleProfile = (sample: string) => {
    setActiveUsername(sample);
    router.push("/overview");
  };

  return (
    <footer className="mt-16 border-t border-zinc-800/80 bg-zinc-950/60 print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Mission */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <GitBranch className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight text-white">
                GitVeda
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-zinc-400">
              Evidence-first 1000-point Recruiter-Signal Index built on deterministic GitHub
              repository, CI/CD, and collaboration signals - with optional AI-modeled summaries.
            </p>
            <div className="mt-4 space-y-2">
              <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-1.5 text-[11px] text-zinc-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Public signals only · Private work is invisible · Not a hiring verdict</span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-1.5 text-[11px] text-zinc-400">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Optional personal GitHub token &amp; Gemini key stay in your browser</span>
              </div>
            </div>
          </div>

          {/* Signal Weights Snapshot */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Signal Index
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li className="flex items-center justify-between gap-2">
                <span>Craft &amp; Hygiene</span>
                <span className="font-mono text-[11px] text-zinc-500">35%</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Third-Party Collaboration</span>
                <span className="font-mono text-[11px] text-zinc-500">30%</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>System Depth &amp; Docs</span>
                <span className="font-mono text-[11px] text-zinc-500">25%</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Navigation &amp; Cadence</span>
                <span className="font-mono text-[11px] text-zinc-500">10%</span>
              </li>
            </ul>
          </div>

          {/* Product Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/" className="transition-colors hover:text-emerald-400">
                  Analyze a Profile
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openSampleProfile("Hemanthsai456")}
                  className="transition-colors hover:text-emerald-400"
                >
                  Sample Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openSampleProfile("tiangolo")}
                  className="transition-colors hover:text-emerald-400"
                >
                  Try @tiangolo
                </button>
              </li>
              <li className="pt-2 border-t border-zinc-800/70">
                <Link href="/privacy" className="transition-colors hover:text-emerald-400">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition-colors hover:text-emerald-400">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition-colors hover:text-emerald-400">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link href="/disclaimer" className="transition-colors hover:text-emerald-400">
                  Disclaimer
                </Link>
              </li>
              <li>
                <Link href="/sitemap" className="transition-colors hover:text-emerald-400">
                  Sitemap
                </Link>
              </li>
            </ul>
          </div>

          {/* Creator & Feedback */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Built By &amp; Feedback
            </h3>
            <p className="mt-3 text-xs font-medium text-white">
              Hemanth Sai Charagundla
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              AI/ML Engineer · Data Analytics &amp; Full-Stack Builder
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="https://github.com/Hemanthsai456"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400"
              >
                <Github className="h-3.5 w-3.5" />
                GitHub
              </a>
              <a
                href="https://hemanth-sai.vercel.app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400"
              >
                <Globe className="h-3.5 w-3.5" />
                Portfolio
              </a>
            </div>
            <a
              href="https://github.com/Hemanthsai456"
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Share Feedback
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Bottom Legal / Copyright Bar */}
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-zinc-800/80 pt-5 text-[11px] text-zinc-500 sm:flex-row">
          <span>
            © {year} GitVeda · Built by{" "}
            <a
              href="https://hemanth-sai.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-300 hover:text-emerald-400"
            >
              Hemanth Sai Charagundla
            </a>
          </span>
          <span>
            All Rights Reserved · No user tokens stored on server ·{" "}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
              className="inline-flex items-center gap-1 underline decoration-zinc-700 underline-offset-2 hover:text-emerald-400"
            >
              <Cookie className="h-3 w-3" />
              Cookie Settings
            </button>
          </span>
        </div>
      </div>
    </footer>
  );
}
