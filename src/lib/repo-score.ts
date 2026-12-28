import type { FlagshipRepoInspection, GitHubRepo } from "./types";

export interface RepoScoreCategory {
  key: "docs" | "testing" | "standards" | "architecture";
  label: string;
  score: number;
  max: number;
  percent: number;
  explanation: string;
}

export interface RepoImprovementAction {
  label: string;
  impactPts: number;
  reason: string;
}

export interface RepoScoreResult {
  total: number;
  max: 100;
  band: "Strong Repo Health" | "Solid Foundation" | "Developing" | "Early / Minimal";
  summary: string;
  profileUsed: "data-ml" | "software";
  categories: RepoScoreCategory[];
  topActions: RepoImprovementAction[];
}

const DATA_ML_DOMAINS = new Set([
  "Data Analytics / BI",
  "Data Engineering / ETL",
  "ML / AI",
]);

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function scale(ratio: number, max: number): number {
  return clamp(Math.round(clamp(ratio, 0, 1) * max), 0, max);
}

/**
 * Independent single-repository health score (0-100).
 * Grounded in OpenSSF Scorecard, CHAOSS, Repolinter, and Data Science
 * reproducibility criteria. Never mixes account-level vanity signals
 * (followers, total stars, or external PRs).
 */
export function computeRepoScore(
  repo: GitHubRepo,
  inspection: FlagshipRepoInspection,
): RepoScoreResult {
  const domain = inspection.meta?.projectType ?? "";
  const isDataMl = DATA_ML_DOMAINS.has(domain);
  const profileUsed: RepoScoreResult["profileUsed"] = isDataMl ? "data-ml" : "software";

  // Domain-fair category budgets (always sum to 100)
  const maxDocs = isDataMl ? 35 : 25;
  const maxTesting = isDataMl ? 15 : 30;
  const maxStandards = isDataMl ? 30 : 25;
  const maxArch = 20;

  // 1. Documentation & Clarity (Repolinter + DS README criteria)
  const hasDesc = Boolean(repo.description && repo.description.trim().length > 8);
  const topicCount = repo.topics?.length ?? 0;
  const topicRatio = topicCount >= 2 ? 1 : topicCount === 1 ? 0.5 : 0;
  const docsRatio =
    inspection.readmeDepth.scoreRatio * 0.65 +
    (hasDesc ? 0.2 : 0) +
    topicRatio * 0.15;
  const docsScore = scale(docsRatio, maxDocs);

  // 2. Testing & Automation (OpenSSF Scorecard + Google Eng Practices)
  const testRatio =
    inspection.hasTests && inspection.hasTestScript
      ? 1
      : inspection.hasTests
        ? 0.75
        : inspection.hasTestScript
          ? 0.3
          : 0;
  const ciRatio =
    (inspection.hasCI ? 0.65 : 0) +
    (inspection.ciPassing === true ? 0.25 : 0) +
    (inspection.hasShaPinnedActions ? 0.1 : 0);
  const testingRatio = testRatio * 0.55 + ciRatio * 0.45;
  const testingScore = scale(testingRatio, maxTesting);

  // 3. Reproducibility & Standards (DS reproducibility + Repolinter + OpenSSF)
  const reproPts = inspection.hasLockfile || inspection.hasDocker ? 0.35 : 0;
  const lintPts = inspection.hasLinterOrFormatter ? 0.2 : 0;
  const secPts = inspection.hasSecurityOrDependabot ? 0.15 : 0;
  const contribPts = inspection.hasCodeownersOrContributing ? 0.1 : 0;
  const relPts = inspection.hasReleases ? 0.1 : 0;
  const licensePts = inspection.hasOsiLicense ? 0.1 : 0;
  const standardsRatio = reproPts + lintPts + secPts + contribPts + relPts + licensePts;
  const standardsScore = scale(standardsRatio, maxStandards);

  // 4. Architecture & Maintenance (CHAOSS + multi-layer / domain depth)
  const layerTarget = isDataMl ? 2 : 3;
  const layerRatio = Math.min(1, inspection.architectureLayers.length / layerTarget);
  const liveBonus = inspection.liveUrlOk === true ? 0.15 : 0;
  const spanFactor = Math.min(1, inspection.lifespanDays / 60);
  const activeFactor =
    inspection.commitSampleSize > 0
      ? Math.min(1, inspection.activeCommitDays / 8)
      : 0.2;
  const maintenanceRatio = spanFactor * activeFactor;
  const archRatio = clamp(layerRatio * 0.55 + liveBonus + maintenanceRatio * 0.3, 0, 1);
  const archScore = scale(archRatio, maxArch);

  const total = clamp(docsScore + testingScore + standardsScore + archScore, 0, 100);

  const band: RepoScoreResult["band"] =
    total >= 80
      ? "Strong Repo Health"
      : total >= 60
        ? "Solid Foundation"
        : total >= 40
          ? "Developing"
          : "Early / Minimal";

  const summary =
    isDataMl
      ? "Scored with Data/ML-fair weights (higher weight on documentation, reproducibility, and standards; lower on CI/Docker)."
      : "Scored strictly on this repository's documentation, tests/CI, reproducibility, standards, and maintenance - independent of your 1000-pt profile score.";

  const categories: RepoScoreCategory[] = [
    {
      key: "docs",
      label: "Documentation & Clarity",
      score: docsScore,
      max: maxDocs,
      percent: Math.round((docsScore / maxDocs) * 100),
      explanation: "README sections, clear description, and discoverable topics.",
    },
    {
      key: "testing",
      label: "Testing & Automation",
      score: testingScore,
      max: maxTesting,
      percent: Math.round((testingScore / maxTesting) * 100),
      explanation: "Automated tests, test script, CI workflows, and passing runs.",
    },
    {
      key: "standards",
      label: "Reproducibility & Standards",
      score: standardsScore,
      max: maxStandards,
      percent: Math.round((standardsScore / maxStandards) * 100),
      explanation: "Lockfiles/Docker, linting, security configs, releases, and license.",
    },
    {
      key: "architecture",
      label: "Architecture & Maintenance",
      score: archScore,
      max: maxArch,
      percent: Math.round((archScore / maxArch) * 100),
      explanation: "Layer scope, live deployment, and sustained active commits.",
    },
  ];

  // Actionable, beginner-friendly "How to raise this score" suggestions
  const candidates: RepoImprovementAction[] = [];
  if (!inspection.hasTests) {
    candidates.push({
      label: "Add automated tests",
      impactPts: Math.max(4, Math.round(maxTesting * 0.42)),
      reason: "Core proof that your code works as expected and catches regressions.",
    });
  }
  if (!inspection.hasCI) {
    candidates.push({
      label: "Add a GitHub Actions CI workflow",
      impactPts: Math.max(3, Math.round(maxTesting * 0.29)),
      reason: "Automatically runs checks on every push and pull request.",
    });
  }
  if (inspection.readmeDepth.scoreRatio < 0.8) {
    candidates.push({
      label: "Expand README (Setup, Usage & Demo)",
      impactPts: Math.max(3, Math.round(maxDocs * 0.65 * (1 - inspection.readmeDepth.scoreRatio))),
      reason: "Helps recruiters and new users understand and run the project fast.",
    });
  }
  if (!inspection.hasLockfile && !inspection.hasDocker) {
    candidates.push({
      label: "Commit a lockfile or Dockerfile",
      impactPts: Math.max(3, Math.round(maxStandards * 0.35)),
      reason: "Ensures reproducible builds and environments on any machine.",
    });
  }
  if (!inspection.hasLinterOrFormatter) {
    candidates.push({
      label: "Add a linter or formatter config",
      impactPts: Math.max(2, Math.round(maxStandards * 0.2)),
      reason: "Signals consistent code style (ESLint, Ruff, Prettier, Clippy).",
    });
  }
  if (!inspection.hasSecurityOrDependabot) {
    candidates.push({
      label: "Enable Dependabot or add SECURITY.md",
      impactPts: Math.max(2, Math.round(maxStandards * 0.15)),
      reason: "Keeps dependencies updated and shows basic supply-chain hygiene.",
    });
  }
  if (!hasDesc) {
    candidates.push({
      label: "Write a clear repository description",
      impactPts: Math.max(2, Math.round(maxDocs * 0.2)),
      reason: "Gives a crisp 1-line summary on GitHub and recruiter scans.",
    });
  }
  if (topicCount < 2) {
    candidates.push({
      label: "Add 2+ repository topics",
      impactPts: Math.max(1, Math.round(maxDocs * 0.15)),
      reason: "Makes stack and domain immediately scannable.",
    });
  }

  const topActions = candidates
    .sort((a, b) => b.impactPts - a.impactPts)
    .slice(0, 4);

  return {
    total,
    max: 100,
    band,
    summary,
    profileUsed,
    categories,
    topActions,
  };
}
