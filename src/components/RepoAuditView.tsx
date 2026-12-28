"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FlagshipRepoInspection, GitHubRepo, RepoAuditAI } from "@/lib/types";
import { profilePath } from "@/lib/routes";
import { computeRepoScore } from "@/lib/repo-score";
import { loadClientSettings, SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";
import { clearAllSessionCache, getSessionCache, setSessionCache } from "@/lib/session-cache";
import { Navbar, type NavTabId } from "@/components/Navbar";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  GitFork,
  Globe,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";

interface RepoAuditViewProps {
  username: string;
  repoName: string;
}

interface RepoAuditPayload {
  repo: GitHubRepo;
  inspection: FlagshipRepoInspection;
  rateLimited: boolean;
  aiAudit?: RepoAuditAI | null;
  auditSource?: "gemini" | "deterministic";
  auditedAt: string;
}

export function RepoAuditView({ username, repoName }: RepoAuditViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RepoAuditPayload | null>(null);
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    const onUpdate = () => {
      clearAllSessionCache();
      setSettingsVersion((v) => v + 1);
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const settings = loadClientSettings();
      const cacheKey = `repo:${username.toLowerCase()}/${repoName.toLowerCase()}:${settings.githubToken ? "pat" : "pub"}:${settings.geminiApiKey ? "ai" : "srv"}`;
      const cached = getSessionCache<RepoAuditPayload>(cacheKey);
      if (cached) {
        setData(cached);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/repo-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            repo: repoName,
            ...(settings.githubToken ? { githubToken: settings.githubToken } : {}),
            ...(settings.geminiApiKey ? { apiKey: settings.geminiApiKey } : {}),
          }),
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "Could not inspect this repository.");
          setData(null);
          return;
        }
        setSessionCache(cacheKey, json as RepoAuditPayload);
        setData(json as RepoAuditPayload);
      } catch {
        if (!cancelled) {
          setError("Network error while auditing repository.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [username, repoName, settingsVersion]);

  const repoScore = useMemo(() => {
    if (!data) return null;
    return computeRepoScore(data.repo, data.inspection);
  }, [data]);

  const aiAdjustment = data?.aiAudit?.scoreAdjustment ?? 0;
  const displayedScore = repoScore
    ? Math.max(0, Math.min(100, repoScore.total + aiAdjustment))
    : 0;
  const displayedBand =
    displayedScore >= 80
      ? "Strong Repo Health"
      : displayedScore >= 60
        ? "Solid Foundation"
        : displayedScore >= 40
          ? "Developing"
          : "Early / Minimal";
  const isGeminiEnhanced = Boolean(data?.aiAudit && data.auditSource === "gemini");

  const handleSelectTab = (tab: NavTabId) => {
    router.push(profilePath(username, tab));
  };

  const circumference = 2 * Math.PI * 46;
  const ringOffset = repoScore
    ? circumference - (displayedScore / 100) * circumference
    : circumference;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar
        initialQuery={username}
        activeTab="repos"
        onSelectTab={handleSelectTab}
      />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          href={profilePath(username, "repos")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-emerald-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to @{username} Repositories
        </Link>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            <h1 className="mt-4 text-base font-semibold text-white">
              Auditing {username}/{repoName}
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Scoring documentation, tests, CI workflows, standards, and repo architecture...
            </p>
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
            <h1 className="text-base font-semibold text-rose-200">Audit Unavailable</h1>
            <p className="mt-2 text-xs text-rose-300">{error}</p>
            <Link
              href={profilePath(username, "repos")}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Repositories
            </Link>
          </div>
        ) : data && repoScore ? (
          <div className="mt-5 space-y-6">
            {/* Hero Header + Independent 0-100 Repo Health Score */}
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    Repository Audit
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      isGeminiEnhanced
                        ? "border-violet-500/35 bg-violet-500/10 text-violet-300"
                        : "border-zinc-700 bg-zinc-800/70 text-zinc-300"
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {isGeminiEnhanced ? "Gemini Enhanced" : "Deterministic Fallback"}
                  </span>
                  {data.inspection.meta && (
                    <>
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-300">
                        {data.inspection.meta.projectType}
                      </span>
                      <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 text-[10px] font-medium text-zinc-300">
                        {data.inspection.meta.projectScale}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                          data.inspection.meta.originality === "Original Build"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : data.inspection.meta.originality === "Customized Template"
                              ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        }`}
                      >
                        {data.inspection.meta.originality === "Original Build" ? (
                          <BadgeCheck className="h-3 w-3" />
                        ) : data.inspection.meta.originality === "Customized Template" ? (
                          <Layers className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {data.inspection.meta.originality}
                      </span>
                    </>
                  )}
                </div>

                <h1 className="mt-3 break-words font-mono text-2xl font-bold text-white">
                  {data.repo.name}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {data.inspection.meta?.whatItDoes ||
                    data.repo.description ||
                    "No description provided."}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <a
                    href={data.repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                  >
                    Open on GitHub
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {data.inspection.liveUrlOk === true && data.inspection.homepage && (
                    <a
                      href={data.inspection.homepage}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Live Site
                    </a>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-zinc-800/80 pt-4 text-xs text-zinc-400">
                  {data.repo.language && (
                    <span className="font-mono font-medium text-zinc-200">
                      {data.repo.language}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-amber-400" />
                    {data.repo.stargazers_count} stars
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="h-3.5 w-3.5 text-zinc-500" />
                    {data.repo.forks_count} forks
                  </span>
                  <span className="font-mono">
                    {data.repo.size.toLocaleString()} KB
                  </span>
                  <span className="font-mono">
                    {data.inspection.activeCommitDays} active days ·{" "}
                    {data.inspection.lifespanDays}d span
                  </span>
                </div>
              </div>

              {/* Independent 0-100 Repo Health Score Card */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/25 bg-zinc-900/60 p-6 text-center lg:col-span-5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Independent Repo Health Score
                </span>
                <div className="relative mt-3 h-32 w-32">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 110 110">
                    <circle
                      cx="55"
                      cy="55"
                      r="46"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="9"
                      className="text-zinc-800"
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r="46"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={ringOffset}
                      className="text-emerald-500 transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-3xl font-bold text-white tabular-nums">
                      {displayedScore}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">/100</span>
                  </div>
                </div>
                <h2 className="mt-2 text-base font-bold text-white">{displayedBand}</h2>
                <span className="mt-1 rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 font-mono text-[10px] text-zinc-300">
                  {repoScore.profileUsed === "data-ml"
                    ? "Data / ML Weighting"
                    : "Software Weighting"}
                </span>
                {isGeminiEnhanced && aiAdjustment !== 0 && (
                  <p className="mt-2 rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-1 font-mono text-[10px] text-violet-200">
                    Base {repoScore.total}{" "}
                    {aiAdjustment > 0 ? `+${aiAdjustment}` : aiAdjustment} AI = {displayedScore}/100
                  </p>
                )}
                {isGeminiEnhanced && data.aiAudit?.scoreAdjustmentReason && aiAdjustment !== 0 && (
                  <p className="mt-1 max-w-xs text-[10px] leading-snug text-zinc-400">
                    {data.aiAudit.scoreAdjustmentReason}
                  </p>
                )}
                <p className="mt-2.5 max-w-xs text-[11px] leading-relaxed text-zinc-400">
                  {repoScore.summary}
                </p>
                <p className="mt-2 max-w-xs text-[10px] leading-snug text-zinc-500">
                  Note: Flagship rank reflects project relevance &amp; scope, so a #1 Flagship
                  repo can still have a moderate Health Score until tests, CI, or docs are added.
                </p>
              </div>
            </div>

            {data.rateLimited && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                Some GitHub checks hit rate limits during this inspection. Add a read-only personal
                GitHub token in Settings for a complete audit.
              </div>
            )}

            {/* 4 Plain-English Score Categories */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {repoScore.categories.map((cat) => (
                <div
                  key={cat.key}
                  className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-200">
                      {cat.label}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {cat.percent}%
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold text-white tabular-nums">
                      {cat.score}
                    </span>
                    <span className="font-mono text-xs text-zinc-500">/{cat.max}</span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${cat.percent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] leading-snug text-zinc-400">
                    {cat.explanation}
                  </p>
                </div>
              ))}
            </div>

            {/* AI Repository Critique (Gemini Enhanced) or calm fallback note */}
            {isGeminiEnhanced && data.aiAudit ? (
              <div className="rounded-2xl border border-violet-500/25 bg-violet-500/5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                    <Sparkles className="h-4 w-4" />
                    AI Repository Critique
                  </div>
                  <span className="font-mono text-[10px] text-zinc-400">
                    AI-modeled from README &amp; inspection facts
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-200">
                  {data.aiAudit.executiveVerdict}
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Observed Strengths
                    </div>
                    <ul className="mt-2.5 space-y-2">
                      {data.aiAudit.strengths.map((s) => (
                        <li key={s} className="flex items-start gap-2 text-xs text-zinc-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      Key Gaps to Address
                    </div>
                    <ul className="mt-2.5 space-y-2">
                      {data.aiAudit.gaps.map((g) => (
                        <li key={g} className="flex items-start gap-2 text-xs text-zinc-200">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-5 py-3.5 text-xs text-zinc-400">
                Running in deterministic audit mode. AI narrative critique is unavailable right now -{" "}
                <span className="font-medium text-emerald-300">
                  try again later or add your own Gemini API key in Settings
                </span>{" "}
                for AI-enhanced repo critique and tailored improvement steps.
              </div>
            )}

            {/* Beginner-Friendly "How to Raise This Score" */}
            {((data.aiAudit?.actionPlan?.length ?? 0) > 0 || repoScore.topActions.length > 0) && (
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    <Sparkles className="h-4 w-4" />
                    How to Raise This Score
                  </div>
                  {isGeminiEnhanced && (data.aiAudit?.actionPlan?.length ?? 0) > 0 && (
                    <span className="font-mono text-[10px] text-violet-300">
                      Tailored by Gemini
                    </span>
                  )}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {(isGeminiEnhanced && (data.aiAudit?.actionPlan?.length ?? 0) > 0
                    ? data.aiAudit!.actionPlan
                    : repoScore.topActions
                  ).map((action) => (
                    <div
                      key={action.label}
                      className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-3.5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
                          {action.label}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-zinc-400">
                          {action.reason}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        ~+{action.impactPts}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Engineering Hygiene Checklist */}
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Engineering Hygiene Checklist
                </h2>
                <span className="font-mono text-xs text-zinc-400">
                  {data.inspection.treeInspected ? "Git tree inspected" : "Tree unavailable"}
                </span>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: "Automated Tests", ok: data.inspection.hasTests },
                  { label: "Test Script", ok: data.inspection.hasTestScript },
                  { label: "CI Workflow", ok: data.inspection.hasCI },
                  { label: "CI Passing Recently", ok: data.inspection.ciPassing === true },
                  { label: "SHA-pinned Actions", ok: data.inspection.hasShaPinnedActions },
                  { label: "Linter / Formatter", ok: data.inspection.hasLinterOrFormatter },
                  { label: "Security / Dependabot", ok: data.inspection.hasSecurityOrDependabot },
                  { label: "CODEOWNERS / Contributing", ok: data.inspection.hasCodeownersOrContributing },
                  { label: "Lockfile Committed", ok: data.inspection.hasLockfile },
                  { label: "Docker / Compose", ok: data.inspection.hasDocker },
                  { label: "GitHub Releases", ok: data.inspection.hasReleases },
                  { label: "OSI License", ok: data.inspection.hasOsiLicense },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                      item.ok
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-zinc-800/80 bg-zinc-950/60 text-zinc-500"
                    }`}
                  >
                    {item.ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-zinc-600" />
                    )}
                    <span className="font-medium">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* README Depth + Architecture Layers */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">README Depth</h2>
                  <span className="font-mono text-xs font-semibold text-emerald-400">
                    {Math.round(data.inspection.readmeDepth.scoreRatio * 100)}%
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.round(data.inspection.readmeDepth.scoreRatio * 100)}%`,
                    }}
                  />
                </div>
                <ul className="mt-4 space-y-2">
                  {[
                    { label: "Overview / Architecture", ok: data.inspection.readmeDepth.hasOverview },
                    { label: "Setup / Installation", ok: data.inspection.readmeDepth.hasSetup },
                    { label: "Env / Configuration", ok: data.inspection.readmeDepth.hasEnvOrConfig },
                    { label: "Usage / API Examples", ok: data.inspection.readmeDepth.hasUsageOrApi },
                    { label: "Demo / Visuals", ok: data.inspection.readmeDepth.hasDemoOrVisuals },
                  ].map((doc) => (
                    <li
                      key={doc.label}
                      className={`flex items-center gap-2 text-xs ${
                        doc.ok ? "text-emerald-300" : "text-zinc-500"
                      }`}
                    >
                      {doc.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                      )}
                      <span>{doc.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-6">
                <h2 className="text-sm font-semibold text-white">
                  Architecture &amp; Activity Context
                </h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                      Detected Layers
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {data.inspection.architectureLayers.length > 0 ? (
                        data.inspection.architectureLayers.map((layer) => (
                          <span
                            key={layer}
                            className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono text-xs text-sky-300"
                          >
                            {layer}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-500">
                          Single-layer / domain-focused repository
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-zinc-800/80 pt-4 text-center">
                    <div>
                      <div className="font-mono text-lg font-bold text-white tabular-nums">
                        {data.inspection.commitSampleSize}
                      </div>
                      <div className="text-[10px] text-zinc-500">Sampled Commits</div>
                    </div>
                    <div>
                      <div className="font-mono text-lg font-bold text-white tabular-nums">
                        {data.inspection.activeCommitDays}
                      </div>
                      <div className="text-[10px] text-zinc-500">Active Days</div>
                    </div>
                    <div>
                      <div className="font-mono text-lg font-bold text-white tabular-nums">
                        {data.inspection.lifespanDays}d
                      </div>
                      <div className="text-[10px] text-zinc-500">Span</div>
                    </div>
                  </div>

                  {data.inspection.aiTraces.length > 0 && (
                    <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-400">
                      AI-assisted workflow signals detected (context only, not penalized):{" "}
                      {data.inspection.aiTraces.join(", ")}.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
