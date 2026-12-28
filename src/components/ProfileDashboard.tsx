"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FullReport } from "@/lib/types";
import { parseGithubUrl } from "@/lib/github";
import { profilePath } from "@/lib/routes";
import { loadClientSettings, SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";
import { clearAllSessionCache, getSessionCache, setSessionCache } from "@/lib/session-cache";
import { Navbar, type NavTabId } from "@/components/Navbar";
import { ScoreBreakdownSection, ScoreSummaryCard } from "@/components/ScoreRing";
import { OverviewTab } from "@/components/OverviewTab";
import { RepositoriesTab } from "@/components/RepositoriesTab";
import { BrandStudioTab } from "@/components/BrandStudioTab";
import { RoadmapTab } from "@/components/RoadmapTab";
import {
  ArrowLeft,
  Building2,
  FileDown,
  GitFork,
  Globe,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  Star,
  Users,
} from "lucide-react";

interface ProfileDashboardProps {
  username: string;
  initialTab?: NavTabId;
}

export function ProfileDashboard({
  username,
  initialTab = "overview",
}: ProfileDashboardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<FullReport | null>(null);
  const [activeTab, setActiveTab] = useState<NavTabId>(initialTab);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [searchQuery, setSearchQuery] = useState(username);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [deepScanning, setDeepScanning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setSearchQuery(username);
  }, [username]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onSettingsUpdate = () => {
      clearAllSessionCache();
      setSettingsVersion((v) => v + 1);
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdate);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdate);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const settings = loadClientSettings();
      const cacheKey = `profile:${username.toLowerCase()}:${settings.githubToken ? "pat" : "pub"}:${settings.includePrivateAggregate ? "priv" : "nopr"}:${settings.geminiApiKey ? "ai" : "noai"}`;
      const cached = getSessionCache<FullReport>(cacheKey);
      if (cached) {
        setReport(cached);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: username,
            ...(settings.geminiApiKey ? { apiKey: settings.geminiApiKey } : {}),
            ...(settings.githubToken
              ? {
                  githubToken: settings.githubToken,
                  includePrivateAggregate: settings.includePrivateAggregate,
                }
              : {}),
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Failed to analyze GitHub profile.");
          setReport(null);
          return;
        }
        setSessionCache(cacheKey, data as FullReport);
        setReport(data as FullReport);
      } catch {
        if (!cancelled) {
          setError("Network error while analyzing profile.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [username, settingsVersion]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseGithubUrl(searchQuery);
    if (!parsed.ok) {
      setSearchError(parsed.error);
      return;
    }
    setSearchError(null);
    router.push(profilePath(parsed.username, activeTab));
  };

  const switchTab = (tab: NavTabId) => {
    setActiveTab(tab);
    router.replace(profilePath(username, tab), { scroll: false });
  };

  const handleExportPdf = () => {
    if (!report) return;
    const prevTitle = document.title;
    document.title = `${report.github.profile.login}-github-report`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 300);
  };

  const handleDeepScanAll = async () => {
    const settings = loadClientSettings();
    if (!settings.githubToken.trim() || deepScanning) return;
    setDeepScanning(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: username,
          refresh: true,
          ...(settings.geminiApiKey ? { apiKey: settings.geminiApiKey } : {}),
          githubToken: settings.githubToken,
          includePrivateAggregate: settings.includePrivateAggregate,
          deepScanAllRepos: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Deep scan failed.");
        return;
      }
      const cacheKey = `profile:${username.toLowerCase()}:pat:${settings.includePrivateAggregate ? "priv" : "nopr"}:${settings.geminiApiKey ? "ai" : "noai"}`;
      setSessionCache(cacheKey, data as FullReport);
      setReport(data as FullReport);
    } catch {
      setError("Network error during deep scan.");
    } finally {
      setDeepScanning(false);
    }
  };

  const handleRefreshAnalysis = async () => {
    if (refreshing || loading) return;
    setRefreshing(true);
    setError(null);
    clearAllSessionCache();
    try {
      const settings = loadClientSettings();
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: username,
          refresh: true,
          ...(settings.geminiApiKey ? { apiKey: settings.geminiApiKey } : {}),
          ...(settings.githubToken
            ? {
                githubToken: settings.githubToken,
                includePrivateAggregate: settings.includePrivateAggregate,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to refresh analysis.");
        return;
      }
      const cacheKey = `profile:${username.toLowerCase()}:${settings.githubToken ? "pat" : "pub"}:${settings.includePrivateAggregate ? "priv" : "nopr"}:${settings.geminiApiKey ? "ai" : "noai"}`;
      setSessionCache(cacheKey, data as FullReport);
      setReport(data as FullReport);
    } catch {
      setError("Network error while refreshing analysis.");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar
        initialQuery={username}
        activeTab={activeTab}
        onSelectTab={switchTab}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:px-0 print:py-0">
        {/* Top Full-Width Account Search Bar + Run */}
        <div className="mx-auto mb-4 max-w-5xl print:hidden">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (searchError) setSearchError(null);
                }}
                placeholder="Account name or github.com/username"
                className="w-full rounded-full border border-zinc-800 bg-zinc-900/90 py-3 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-500 px-8 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Run"}
            </button>
          </form>
          {searchError && (
            <p className="mt-2 pl-4 text-xs font-medium text-rose-400">
              {searchError}
            </p>
          )}
        </div>

        {/* Noticeable BYO-key hint directly under search bar */}
        <div className="mx-auto mb-6 flex max-w-5xl items-center justify-center gap-2.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-center text-xs text-zinc-200 print:hidden">
          <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Want deeper scans, higher rate limits, or extra privacy? Add your own{" "}
            <span className="font-semibold text-emerald-300">GitHub token</span> or{" "}
            <span className="font-semibold text-emerald-300">Gemini API key</span> in{" "}
            <span className="font-semibold text-white">Settings</span> - kept strictly in your browser session.
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            <h2 className="mt-4 text-base font-semibold text-white">
              Analyzing @{username}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Inspecting repositories, tests, CI workflows, and collaboration signals...
            </p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
            <h2 className="text-base font-semibold text-rose-200">Analysis Failed</h2>
            <p className="mt-2 text-xs text-rose-300">{error}</p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Try another profile
            </Link>
          </div>
        ) : report ? (
          <div className="space-y-6">
            {/* Overview-only top-right Export PDF button */}
            {activeTab === "overview" && (
              <>
                <div className="mx-auto flex max-w-5xl items-center justify-end print:hidden">
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                </div>

                {/* Clean print-only report title bar */}
                <div className="hidden border-b border-zinc-300 pb-2.5 print:flex print:items-end print:justify-between print:gap-4">
                  <div className="min-w-0">
                    <h1 className="text-base font-bold text-zinc-900">
                      GitHub Analyzer Report: @{report.github.profile.login}
                    </h1>
                    <p className="text-[11px] text-zinc-600">
                      https://github.com/{report.github.profile.login}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                    {new Date(report.analyzedAt).toISOString().slice(0, 10)}
                  </span>
                </div>
              </>
            )}

            {/* Profile Identity Card + Total Score Beside Each Other */}
            <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-12 print:max-w-none print:grid-cols-12 print:gap-4">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 text-center lg:col-span-6 print:col-span-5 print:p-4">
                <div className="flex flex-col items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={report.github.profile.avatar_url}
                    alt={report.github.profile.login}
                    className="h-20 w-20 rounded-2xl border border-zinc-700 object-cover"
                  />
                  <h2 className="mt-3 text-xl font-bold text-white">
                    {report.github.profile.name || report.github.profile.login}
                  </h2>
                  <a
                    href={report.github.profile.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-emerald-400 hover:underline"
                  >
                    @{report.github.profile.login}
                  </a>

                  {report.github.profile.bio && (
                    <p className="mt-3 max-w-lg text-xs leading-relaxed text-zinc-300">
                      {report.github.profile.bio}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400">
                    {report.github.profile.company && (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.company}
                      </span>
                    )}
                    {report.github.profile.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.location}
                      </span>
                    )}
                    {report.github.profile.blog && (
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.blog}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-4 gap-2 border-t border-zinc-800/80 pt-4 text-center">
                  <div>
                    <div className="font-mono text-sm font-bold text-white tabular-nums">
                      {report.github.repos.length}
                      {report.github.forkCount > 0 && (
                        <span className="ml-1 text-[10px] font-normal text-zinc-500">
                          +{report.github.forkCount}f
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500">Original Repos</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <Star className="h-3 w-3 text-amber-400" />
                      {report.github.totalStars}
                    </div>
                    <div className="text-[10px] text-zinc-500">Stars</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <GitFork className="h-3 w-3 text-zinc-400" />
                      {report.github.totalForks}
                    </div>
                    <div className="text-[10px] text-zinc-500">Forks</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <Users className="h-3 w-3 text-sky-400" />
                      {report.github.profile.followers}
                    </div>
                    <div className="text-[10px] text-zinc-500">Followers</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 print:col-span-7">
                <ScoreSummaryCard
                  gitScore={report.gitScore}
                  recruiterScore={report.recruiterScore}
                />
              </div>
            </div>

            {/* Active Tab Content */}
            {activeTab === "overview" && (
              <>
                <ScoreBreakdownSection
                  gitScore={report.gitScore}
                  recruiterScore={report.recruiterScore}
                />
                <OverviewTab report={report} />
              </>
            )}
            {activeTab === "repos" && (
              <RepositoriesTab
                report={report}
                onRequestDeepScan={handleDeepScanAll}
                deepScanning={deepScanning}
                onRefreshAnalysis={handleRefreshAnalysis}
                refreshing={refreshing}
              />
            )}
            {activeTab === "brand" && <BrandStudioTab />}
            {activeTab === "roadmap" && <RoadmapTab />}

            {/* Print-only creator footer */}
            {activeTab === "overview" && (
              <div className="print-footer hidden items-center justify-between border-t border-zinc-300 pt-2 text-[10px] text-zinc-600 print:flex">
                <span>
                  GitHub Analyzer · Built by{" "}
                  <strong className="font-semibold text-zinc-900">
                    Hemanth Sai Charagundla
                  </strong>
                </span>
                <span className="font-mono">
                  https://hemanth-sai.vercel.app
                </span>
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
