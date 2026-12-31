"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { FlagshipRepoInspection, FullReport } from "@/lib/types";
import { REPO_AUDIT_PATH } from "@/lib/routes";
import { setActiveRepo } from "@/lib/active-profile";
import { computeRepoScore } from "@/lib/repo-score";
import { buildRepositoriesCsv, buildRepositoriesMarkdown } from "@/lib/repo-export";
import { loadClientSettings, SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileX2,
  FlaskConical,
  GitFork,
  Globe,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Workflow,
} from "lucide-react";

interface RepositoriesTabProps {
  report: FullReport;
  onRequestDeepScan?: () => void;
  deepScanning?: boolean;
  onRefreshAnalysis?: () => void;
  refreshing?: boolean;
}

type RepoFilterMode = "all" | "flagship" | "hygiene" | "no-readme";
type RepoSortMode = "flagship" | "health" | "updated" | "stars" | "size";

interface SavedRepoViewState {
  filter: string;
  mode: RepoFilterMode;
  sortBy: RepoSortMode;
  domainFilter: string;
  hideArchived: boolean;
  scrollY: number;
}

const repoViewStateCache = new Map<string, SavedRepoViewState>();

const LANG_COLORS = [
  "bg-emerald-400",
  "bg-sky-400",
  "bg-amber-400",
  "bg-violet-400",
  "bg-rose-400",
  "bg-teal-400",
];

export function RepositoriesTab({
  report,
  onRequestDeepScan,
  deepScanning = false,
  onRefreshAnalysis,
  refreshing = false,
}: RepositoriesTabProps) {
  const { github, ai } = report;
  const loginKey = github.profile.login.toLowerCase();
  const savedView = repoViewStateCache.get(loginKey);

  const [filter, setFilter] = useState(savedView?.filter ?? "");
  const [mode, setMode] = useState<RepoFilterMode>(savedView?.mode ?? "all");
  const [sortBy, setSortBy] = useState<RepoSortMode>(savedView?.sortBy ?? "flagship");
  const [domainFilter, setDomainFilter] = useState<string>(savedView?.domainFilter ?? "all");
  const [hideArchived, setHideArchived] = useState(savedView?.hideArchived ?? false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [hasUserKey, setHasUserKey] = useState(false);
  const [hasUserGitHubToken, setHasUserGitHubToken] = useState(false);

  // Restore scroll position when returning from /repo-audit.
  useEffect(() => {
    const scrollTarget = repoViewStateCache.get(loginKey)?.scrollY ?? 0;
    if (scrollTarget > 0) {
      requestAnimationFrame(() => window.scrollTo({ top: scrollTarget }));
    }
  }, [loginKey]);

  // Persist current filters whenever they change.
  useEffect(() => {
    const prevScroll = repoViewStateCache.get(loginKey)?.scrollY ?? 0;
    repoViewStateCache.set(loginKey, {
      filter,
      mode,
      sortBy,
      domainFilter,
      hideArchived,
      scrollY: prevScroll,
    });
  }, [loginKey, filter, mode, sortBy, domainFilter, hideArchived]);

  const rememberScrollBeforeAudit = () => {
    repoViewStateCache.set(loginKey, {
      filter,
      mode,
      sortBy,
      domainFilter,
      hideArchived,
      scrollY: window.scrollY,
    });
  };

  useEffect(() => {
    const sync = () => {
      const s = loadClientSettings();
      setHasUserGitHubToken(Boolean(s.githubToken.trim()));
      setHasUserKey(Boolean(s.githubToken.trim() || s.geminiApiKey.trim()));
    };
    sync();
    window.addEventListener(SETTINGS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, sync);
  }, []);

  const flagships = useMemo(
    () => github.flagshipInspections ?? [],
    [github.flagshipInspections],
  );
  const deepScanned = useMemo(
    () => github.deepScannedInspections ?? [],
    [github.deepScannedInspections],
  );
  const secondaryFlagships = useMemo(
    () => github.secondaryFlagships ?? [],
    [github.secondaryFlagships],
  );
  const contributingForks = useMemo(
    () => github.contributingForks ?? [],
    [github.contributingForks],
  );

  const inspectionMap = useMemo(
    () => new Map<string, FlagshipRepoInspection>(flagships.map((f) => [f.full_name, f])),
    [flagships],
  );
  const allInspectionMap = useMemo(() => {
    const map = new Map<string, FlagshipRepoInspection>(
      deepScanned.map((d) => [d.full_name, d]),
    );
    for (const f of flagships) map.set(f.full_name, f);
    return map;
  }, [flagships, deepScanned]);
  const flagshipRankMap = useMemo(
    () => new Map<string, number>(flagships.map((f, idx) => [f.full_name, idx])),
    [flagships],
  );
  const secondaryMap = useMemo(
    () => new Map(secondaryFlagships.map((s, idx) => [s.full_name, { item: s, rank: idx }])),
    [secondaryFlagships],
  );

  const aiRatingsMap = useMemo(
    () => new Map((ai?.repoRatings ?? []).map((r) => [r.name.toLowerCase(), r])),
    [ai],
  );

  const langEntries = Object.entries(github.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const totalLangRepos = langEntries.reduce((s, [, c]) => s + c, 0) || 1;
  const maxWeekCommits = Math.max(1, ...github.commitActivity.map((w) => w.commits));

  const readmeCount = github.repos.filter((r) => r.has_readme).length;
  const archivedCount = github.repos.filter((r) => r.archived).length;
  const inspectedTrees = flagships.filter((f) => f.treeInspected);
  const withTestsCount = inspectedTrees.filter((f) => f.hasTests).length;
  const withCICount = inspectedTrees.filter((f) => f.hasCI).length;
  const ciPassingCount = flagships.filter((f) => f.ciPassing === true).length;
  const untouchedForksCount = Math.max(0, github.forkCount - contributingForks.length);

  const healthScoreMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of github.repos) {
      const insp = allInspectionMap.get(r.full_name);
      if (insp) map.set(r.full_name, computeRepoScore(r, insp).total);
    }
    return map;
  }, [github.repos, allInspectionMap]);

  const hygieneMatrix = useMemo(() => {
    if (inspectedTrees.length === 0) return [];
    const checks: Array<{ key: string; label: string; ok: (r: FlagshipRepoInspection) => boolean }> = [
      { key: "tests", label: "Automated Tests", ok: (r) => r.hasTests },
      { key: "ci", label: "CI Workflow", ok: (r) => r.hasCI },
      { key: "repro", label: "Lockfile / Docker", ok: (r) => r.hasLockfile || r.hasDocker },
      { key: "lint", label: "Linter / Formatter", ok: (r) => r.hasLinterOrFormatter },
      { key: "sec", label: "Security / Dependabot", ok: (r) => r.hasSecurityOrDependabot },
      { key: "license", label: "OSI License", ok: (r) => r.hasOsiLicense },
    ];
    return checks.map((c) => ({
      key: c.key,
      label: c.label,
      present: inspectedTrees.filter(c.ok).length,
      total: inspectedTrees.length,
      missing: inspectedTrees.filter((r) => !c.ok(r)),
    }));
  }, [inspectedTrees]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildRepositoriesMarkdown(report, computeRepoScore));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // Clipboard unavailable in some browsers
    }
  };

  const handleDownload = (format: "md" | "csv") => {
    const content =
      format === "md"
        ? buildRepositoriesMarkdown(report, computeRepoScore)
        : buildRepositoriesCsv(report, computeRepoScore);
    const blob = new Blob([content], {
      type: format === "md" ? "text/markdown;charset=utf-8" : "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${github.profile.login}-repo-audit.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const availableDomains = useMemo(() => {
    const set = new Set<string>();
    for (const f of flagships) {
      if (f.meta?.projectType) set.add(f.meta.projectType);
    }
    for (const s of secondaryFlagships) {
      if (s.meta?.projectType) set.add(s.meta.projectType);
    }
    return Array.from(set).sort();
  }, [flagships, secondaryFlagships]);

  const displayedRepos = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const filtered = github.repos.filter((r) => {
      const insp = inspectionMap.get(r.full_name);
      const sec = secondaryMap.get(r.full_name)?.item;
      const meta = insp?.meta ?? sec?.meta;
      if (mode === "flagship" && !insp && !sec) return false;
      const anyInsp = allInspectionMap.get(r.full_name);
      if (mode === "hygiene" && !(anyInsp && (anyInsp.hasTests || anyInsp.hasCI))) return false;
      if (mode === "no-readme" && r.has_readme) return false;
      if (hideArchived && r.archived) return false;
      if (domainFilter !== "all" && meta?.projectType !== domainFilter) return false;

      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        (r.language ?? "").toLowerCase().includes(q) ||
        (r.topics ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "flagship") {
        const ar = flagshipRankMap.get(a.full_name);
        const br = flagshipRankMap.get(b.full_name);
        if (ar !== undefined || br !== undefined) {
          return (ar ?? Number.MAX_SAFE_INTEGER) - (br ?? Number.MAX_SAFE_INTEGER);
        }
        const as = secondaryMap.get(a.full_name)?.rank;
        const bs = secondaryMap.get(b.full_name)?.rank;
        if (as !== undefined || bs !== undefined) {
          return (as ?? Number.MAX_SAFE_INTEGER) - (bs ?? Number.MAX_SAFE_INTEGER);
        }
        return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
      }
      if (sortBy === "health") {
        const ah = healthScoreMap.get(a.full_name);
        const bh = healthScoreMap.get(b.full_name);
        if (ah !== undefined || bh !== undefined) {
          return (bh ?? -1) - (ah ?? -1);
        }
        return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
      }
      if (sortBy === "stars") return b.stargazers_count - a.stargazers_count;
      if (sortBy === "size") return b.size - a.size;
      return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
    });
  }, [github.repos, inspectionMap, allInspectionMap, healthScoreMap, flagshipRankMap, secondaryMap, filter, mode, hideArchived, domainFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Quick Hygiene Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Flagship Inspected",
            value: `${flagships.length}`,
            sub: `of ${github.repos.length} original repos`,
            icon: Layers,
          },
          {
            label: "Automated Tests",
            value: inspectedTrees.length > 0 ? `${withTestsCount}/${inspectedTrees.length}` : "N/A",
            sub: "in inspected flagships",
            icon: FlaskConical,
          },
          {
            label: "CI Workflows",
            value: inspectedTrees.length > 0 ? `${withCICount}/${inspectedTrees.length}` : "N/A",
            sub: ciPassingCount > 0 ? `${ciPassingCount} passing recently` : "GitHub Actions",
            icon: Workflow,
          },
          {
            label: "Contributing Forks",
            value: `${contributingForks.length}`,
            sub: `${untouchedForksCount} untouched excluded`,
            icon: GitFork,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">{stat.label}</span>
              <stat.icon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {stat.value}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Language Distribution + 12-Week Push Cadence */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">Language Footprint</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Distribution across {github.repos.length} public non-fork repositories
          </p>

          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-zinc-800">
            {langEntries.map(([lang, count], idx) => (
              <div
                key={lang}
                className={LANG_COLORS[idx % LANG_COLORS.length]}
                style={{ width: `${(count / totalLangRepos) * 100}%` }}
                title={`${lang}: ${count} repos`}
              />
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {langEntries.map(([lang, count], idx) => (
              <div key={lang} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${LANG_COLORS[idx % LANG_COLORS.length]}`}
                  />
                  <span className="text-zinc-200">{lang}</span>
                </div>
                <span className="font-mono text-zinc-400">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">12-Week Push Cadence</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Repositories pushed per week over the last 12 weeks
          </p>
          <div className="mt-6 flex h-24 items-end gap-2">
            {github.commitActivity.map((bucket) => {
              const heightPct =
                bucket.commits > 0
                  ? Math.max(12, Math.round((bucket.commits / maxWeekCommits) * 100))
                  : 4;
              return (
                <div
                  key={bucket.week}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <div className="flex h-20 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        bucket.commits > 0 ? "bg-emerald-400/80" : "bg-zinc-800"
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${bucket.week}: ${bucket.commits} repo pushes`}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {bucket.week}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Contributing Forks */}
      {contributingForks.length > 0 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <GitFork className="h-4 w-4 text-emerald-400" />
                Active Contributing Forks ({contributingForks.length})
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Forks with commits authored by @{github.profile.login} (upstream stars are not counted)
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {contributingForks.map((fork) => (
              <a
                key={fork.full_name}
                href={fork.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <span className="font-mono font-medium">{fork.name}</span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  {fork.userCommitsCount} commit{fork.userCommitsCount === 1 ? "" : "s"}
                </span>
                <ExternalLink className="h-3 w-3 text-zinc-500" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Portfolio Hygiene Quick-Win Matrix */}
      {hygieneMatrix.length > 0 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Flagship Hygiene Summary
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Missing checks across {inspectedTrees.length} inspected flagship{inspectedTrees.length === 1 ? "" : "s"} - click a repository name to audit.
              </p>
            </div>
          </div>

          <ul className="divide-y divide-zinc-800/70">
            {hygieneMatrix.map((row) => {
              const allGood = row.missing.length === 0;
              return (
                <li
                  key={row.key}
                  className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-4"
                >
                  <div className="flex shrink-0 items-center gap-2.5 sm:w-52">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        allGood ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                    <span className="text-xs font-medium text-zinc-200">
                      {row.label}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-xs font-semibold tabular-nums sm:w-10 ${
                      allGood ? "text-emerald-400" : "text-zinc-300"
                    }`}
                  >
                    {row.present}/{row.total}
                  </span>

                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    {allGood ? (
                      <span className="text-emerald-400">
                        All inspected flagships pass
                      </span>
                    ) : (
                      <span className="text-zinc-400">
                        {row.missing.map((m, idx) => (
                          <span key={m.full_name}>
                            {idx > 0 && (
                              <span className="mx-1.5 text-zinc-600">·</span>
                            )}
                            <Link
                              href={REPO_AUDIT_PATH}
                              onClick={() => {
                                rememberScrollBeforeAudit();
                                setActiveRepo(github.profile.login, m.name);
                              }}
                              className="font-mono text-[11px] text-zinc-300 underline decoration-zinc-700 underline-offset-2 transition-colors hover:text-emerald-300 hover:decoration-emerald-400"
                            >
                              {m.name}
                            </Link>
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Repository Audit Cards */}
      <div>
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Repositories ({displayedRepos.length} of {github.repos.length})
              </h3>
              <p className="text-xs text-zinc-400">
                {readmeCount}/{github.repos.length} original repositories have a README.md
                {untouchedForksCount > 0 ? ` (${untouchedForksCount} untouched forks excluded)` : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Flagship Rank (#1-#6) reflects project relevance &amp; scope; Health Score (/100) reflects tests, CI, docs &amp; standards.
              </p>
            </div>

            {/* Clean Export & Refresh Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                title="Copy human- & AI-agent-friendly Markdown audit report"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              >
                {copiedMd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied MD
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy MD
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownload("csv")}
                title="Download structured CSV spreadsheet"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => handleDownload("md")}
                title="Download Markdown audit report"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                MD
              </button>
              {onRefreshAnalysis && (
                <button
                  type="button"
                  onClick={onRefreshAnalysis}
                  disabled={refreshing}
                  title="Clear session cache and re-fetch fresh data from GitHub"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                id="repo-filter-input"
                name="repoFilter"
                aria-label="Filter repositories by name, description, or tech"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter repos, tech..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {availableDomains.length > 0 && (
              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                aria-label="Filter by project domain"
                className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">Domain: All</option>
                {availableDomains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as RepoSortMode)}
              aria-label="Sort repositories"
              className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 focus:border-emerald-500 focus:outline-none"
            >
              <option value="flagship">Sort: Flagship first</option>
              <option value="health">Sort: Health Score</option>
              <option value="updated">Sort: Recently updated</option>
              <option value="stars">Sort: Stars</option>
              <option value="size">Sort: Size</option>
            </select>
          </div>
        </div>

        {/* Filter Pills + User-Token Deep Scan Control */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All (${github.repos.length})` },
                { id: "flagship", label: `Flagship (${flagships.length}${secondaryFlagships.length > 0 ? `+${secondaryFlagships.length}` : ""})` },
                { id: "hygiene", label: "Has Tests / CI" },
                { id: "no-readme", label: `No README (${github.repos.length - readmeCount})` },
              ] as const
            ).map((pill) => {
              const active = mode === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setMode(pill.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-emerald-500 text-zinc-950"
                      : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
            {archivedCount > 0 && (
              <button
                type="button"
                onClick={() => setHideArchived((v) => !v)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  hideArchived
                    ? "border border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {hideArchived
                  ? `Active Only (${github.repos.length - archivedCount})`
                  : `Hide Archived (${archivedCount})`}
              </button>
            )}
          </div>

          {github.deepScanComplete ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Deep Scan Complete ({flagships.length + deepScanned.length} inspected)
            </span>
          ) : hasUserGitHubToken && onRequestDeepScan ? (
            <button
              type="button"
              onClick={onRequestDeepScan}
              disabled={deepScanning}
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/20 disabled:opacity-60"
            >
              {deepScanning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Deep Scanning...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Deep Scan All Repos
                </>
              )}
            </button>
          ) : (
            <span className="text-[11px] text-zinc-400">
              Add your GitHub token in Settings to deep-scan all repos.
            </span>
          )}
        </div>

        {displayedRepos.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-8 text-center">
            <p className="text-sm font-medium text-zinc-200">No repositories match this filter.</p>
            <button
              type="button"
              onClick={() => {
                setFilter("");
                setMode("all");
                setDomainFilter("all");
              }}
              className="mt-3 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {displayedRepos.map((repo) => {
              const rating = aiRatingsMap.get(repo.name.toLowerCase());
              const flagshipInsp = inspectionMap.get(repo.full_name);
              const insp = allInspectionMap.get(repo.full_name);
              const flagshipRank = flagshipRankMap.get(repo.full_name);
              const repoHealth = insp ? computeRepoScore(repo, insp) : null;
              const secondary = secondaryMap.get(repo.full_name)?.item;
              const meta = flagshipInsp?.meta ?? secondary?.meta ?? insp?.meta;
              const updatedLabel = new Date(repo.pushed_at).toLocaleDateString(undefined, {
                month: "short",
                year: "numeric",
              });
              const referenceMs = new Date(report.analyzedAt).getTime();
              const isStale =
                referenceMs - new Date(repo.pushed_at).getTime() > 365 * 24 * 60 * 60 * 1000;

              return (
                <div
                  key={repo.full_name}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors hover:border-zinc-700 ${
                    insp
                      ? "border-emerald-500/25 bg-zinc-900/60"
                      : secondary
                        ? "border-sky-500/20 bg-zinc-900/55"
                        : "border-zinc-800/80 bg-zinc-900/50"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 font-mono text-sm font-semibold text-white hover:text-emerald-300"
                        >
                          <span className="truncate">{repo.name}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        </a>
                        {flagshipInsp && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                            <ShieldCheck className="h-3 w-3" />
                            Flagship{flagshipRank !== undefined ? ` #${flagshipRank + 1}` : ""}
                          </span>
                        )}
                        {!flagshipInsp && secondary && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                              secondary.meta.aiPick
                                ? "border-violet-500/35 bg-violet-500/10 text-violet-300"
                                : "border-sky-500/30 bg-sky-500/10 text-sky-300"
                            }`}
                          >
                            {secondary.meta.aiPick && <Sparkles className="h-3 w-3" />}
                            {secondary.meta.aiPick ? "Gemini Pick" : "Near Flagship"}
                          </span>
                        )}
                        {insp && repoHealth && (
                          <span
                            title="Independent 0-100 Repo Health Score (docs, tests, CI, standards, maintenance)"
                            className="inline-flex shrink-0 items-center rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200"
                          >
                            Health {repoHealth.total}/100
                          </span>
                        )}
                        {repo.archived ? (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-300">
                            Archived
                          </span>
                        ) : isStale ? (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                            Inactive 1y+
                          </span>
                        ) : null}
                      </div>

                      {rating ? (
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            rating.assessment === "Strong"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : rating.assessment === "Solid"
                                ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                                : rating.assessment === "Needs Hygiene"
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                                  : "border-zinc-700 bg-zinc-800 text-zinc-300"
                          }`}
                        >
                          {rating.assessment}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                      {meta?.whatItDoes || repo.description || "No description provided."}
                    </p>

                    {/* Domain Type & Scale tags for Flagship / Near-Flagship repos */}
                    {meta && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-medium">
                        <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-indigo-300">
                          {meta.projectType}
                        </span>
                        <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                          {meta.projectScale}
                        </span>
                      </div>
                    )}

                    {/* Engineering Hygiene Pills for Inspected Flagship Repos */}
                    {insp && (
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-medium">
                        {insp.hasTests && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            <FlaskConical className="h-3 w-3" /> Tests
                          </span>
                        )}
                        {insp.ciPassing === true ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> CI Passing
                          </span>
                        ) : insp.hasCI ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                            <Workflow className="h-3 w-3" /> CI
                          </span>
                        ) : null}
                        {insp.hasDocker && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            Docker
                          </span>
                        )}
                        {insp.hasLockfile && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            Lockfile
                          </span>
                        )}
                        {insp.hasOsiLicense && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            License
                          </span>
                        )}
                        {insp.liveUrlOk === true && insp.homepage && (
                          <a
                            href={insp.homepage}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300 hover:underline"
                          >
                            <Globe className="h-3 w-3" /> Live
                          </a>
                        )}
                      </div>
                    )}

                    {rating?.note && (
                      <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs leading-relaxed text-zinc-300">
                        {rating.note}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3 text-xs text-zinc-400">
                    <div className="flex flex-wrap items-center gap-3">
                      {repo.language && (
                        <span className="font-mono text-zinc-200">{repo.language}</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 text-amber-400" />
                        {repo.stargazers_count}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="h-3.5 w-3.5 text-zinc-500" />
                        {repo.forks_count}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {updatedLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {(insp || hasUserKey) && (
                        <Link
                          href={REPO_AUDIT_PATH}
                          onClick={() => {
                            rememberScrollBeforeAudit();
                            setActiveRepo(github.profile.login, repo.name);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            insp
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                              : "border-zinc-700 bg-zinc-800/70 text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300"
                          }`}
                        >
                          {insp ? "Full Audit" : "Inspect"}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                      {repo.has_readme ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <FileCheck2 className="h-3.5 w-3.5" /> README
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400">
                          <FileX2 className="h-3.5 w-3.5" /> No README
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
