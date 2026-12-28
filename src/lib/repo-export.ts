import type { RepoScoreResult } from "./repo-score";
import type { FlagshipRepoInspection, FullReport, GitHubRepo } from "./types";

type RepoScorer = (repo: GitHubRepo, inspection: FlagshipRepoInspection) => RepoScoreResult;

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildInspectionMap(report: FullReport): Map<string, FlagshipRepoInspection> {
  const map = new Map<string, FlagshipRepoInspection>();
  for (const d of report.github.deepScannedInspections ?? []) {
    map.set(d.full_name, d);
  }
  for (const f of report.github.flagshipInspections ?? []) {
    map.set(f.full_name, f);
  }
  return map;
}

function buildTierMap(report: FullReport): Map<string, string> {
  const map = new Map<string, string>();
  const flagships = report.github.flagshipInspections ?? [];
  flagships.forEach((f, idx) => {
    map.set(f.full_name, `Flagship #${idx + 1}`);
  });
  for (const s of report.github.secondaryFlagships ?? []) {
    if (!map.has(s.full_name)) {
      map.set(s.full_name, s.meta.aiPick ? "Gemini Pick" : "Near Flagship");
    }
  }
  return map;
}

export function buildRepositoriesMarkdown(
  report: FullReport,
  scoreRepo: RepoScorer,
): string {
  const { github, recruiterScore } = report;
  const inspMap = buildInspectionMap(report);
  const tierMap = buildTierMap(report);
  const flagships = github.flagshipInspections ?? [];
  const inspectedTrees = flagships.filter((f) => f.treeInspected);

  const lines: string[] = [
    `# GitHub Repository Audit: @${github.profile.login}`,
    ``,
    `- **Profile:** https://github.com/${github.profile.login}`,
    `- **Generated:** ${new Date(report.analyzedAt).toISOString().slice(0, 10)}`,
    ...(recruiterScore
      ? [
          `- **Recruiter-Signal Index (RSI):** ${recruiterScore.total}/1000 (${recruiterScore.confidence} confidence, status=${recruiterScore.status})`,
        ]
      : []),
    `- **Original Public Repos:** ${github.repos.length}`,
    `- **Inspected Flagships:** ${flagships.length} (${inspectedTrees.length} with full file-tree scan)`,
    `- **Deep Scan All Repos:** ${github.deepScanComplete ? `Yes (${inspMap.size} total inspected)` : "No (Flagships only)"}`,
    ``,
  ];

  if (inspectedTrees.length > 0) {
    const checks: Array<{ label: string; ok: (r: FlagshipRepoInspection) => boolean }> = [
      { label: "Automated Tests", ok: (r) => r.hasTests },
      { label: "CI Workflow", ok: (r) => r.hasCI },
      { label: "Lockfile or Docker", ok: (r) => r.hasLockfile || r.hasDocker },
      { label: "Linter / Formatter", ok: (r) => r.hasLinterOrFormatter },
      { label: "Security / Dependabot", ok: (r) => r.hasSecurityOrDependabot },
      { label: "OSI License", ok: (r) => r.hasOsiLicense },
    ];

    lines.push(`## Flagship Hygiene Quick-Win Matrix`, ``);
    lines.push(`| Check | Present | Missing in |`);
    lines.push(`| --- | --- | --- |`);
    for (const check of checks) {
      const present = inspectedTrees.filter(check.ok).length;
      const missing = inspectedTrees.filter((r) => !check.ok(r)).map((r) => r.name);
      lines.push(
        `| ${check.label} | ${present}/${inspectedTrees.length} | ${missing.length > 0 ? missing.join(", ") : "None"} |`,
      );
    }
    lines.push(``);
  }

  lines.push(`## Repositories`, ``);
  lines.push(
    `| Repository | Tier | Domain | Scale | Health (/100) | Tests | CI | Lockfile/Docker | License | README | Archived | Stars | Last Pushed | URL |`,
  );
  lines.push(
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  );

  const sorted = [...github.repos].sort((a, b) => {
    const ar = flagships.findIndex((f) => f.full_name === a.full_name);
    const br = flagships.findIndex((f) => f.full_name === b.full_name);
    if (ar >= 0 || br >= 0) {
      return (ar >= 0 ? ar : 999) - (br >= 0 ? br : 999);
    }
    return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
  });

  for (const repo of sorted) {
    const insp = inspMap.get(repo.full_name);
    const score = insp ? scoreRepo(repo, insp).total : "N/A";
    const tier = tierMap.get(repo.full_name) ?? "Standard";
    const domain = insp?.meta?.projectType ?? "N/A";
    const scale = insp?.meta?.projectScale ?? "N/A";
    const yn = (val: boolean | undefined) => (insp ? (val ? "Yes" : "No") : "N/A");
    const lastPushed = repo.pushed_at.slice(0, 10);

    lines.push(
      `| ${repo.name} | ${tier} | ${domain} | ${scale} | ${score} | ${yn(insp?.hasTests)} | ${yn(insp?.hasCI)} | ${yn(Boolean(insp?.hasLockfile || insp?.hasDocker))} | ${yn(insp?.hasOsiLicense)} | ${repo.has_readme ? "Yes" : "No"} | ${repo.archived ? "Yes" : "No"} | ${repo.stargazers_count} | ${lastPushed} | ${repo.html_url} |`,
    );
  }

  lines.push(``);
  lines.push(
    `> Note: Health Score (/100) evaluates documentation, tests/CI, reproducibility, standards, and maintenance independently of account-level stars, forks, or followers.`,
  );
  return lines.join("\n");
}

export function buildRepositoriesCsv(
  report: FullReport,
  scoreRepo: RepoScorer,
): string {
  const { github } = report;
  const inspMap = buildInspectionMap(report);
  const tierMap = buildTierMap(report);

  const headers = [
    "repo",
    "full_name",
    "tier",
    "domain",
    "scale",
    "health_score",
    "health_profile",
    "language",
    "tests",
    "ci",
    "ci_passing",
    "linter",
    "security",
    "lockfile",
    "docker",
    "license",
    "readme",
    "archived",
    "stars",
    "forks",
    "size_kb",
    "last_pushed",
    "url",
  ];

  const rows = github.repos.map((repo) => {
    const insp = inspMap.get(repo.full_name);
    const score = insp ? scoreRepo(repo, insp) : null;
    return [
      repo.name,
      repo.full_name,
      tierMap.get(repo.full_name) ?? "Standard",
      insp?.meta?.projectType ?? "",
      insp?.meta?.projectScale ?? "",
      score ? score.total : "",
      score ? score.profileUsed : "",
      repo.language ?? "",
      insp ? insp.hasTests : "",
      insp ? insp.hasCI : "",
      insp && insp.ciPassing !== null ? insp.ciPassing : "",
      insp ? insp.hasLinterOrFormatter : "",
      insp ? insp.hasSecurityOrDependabot : "",
      insp ? insp.hasLockfile : "",
      insp ? insp.hasDocker : "",
      insp ? insp.hasOsiLicense : "",
      Boolean(repo.has_readme),
      Boolean(repo.archived),
      repo.stargazers_count,
      repo.forks_count,
      repo.size,
      repo.pushed_at.slice(0, 10),
      repo.html_url,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
