import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeRepoScore } from "../src/lib/repo-score.ts";
import type { FlagshipRepoInspection, GitHubRepo } from "../src/lib/types.ts";

function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    name: "sample-repo",
    full_name: "alice/sample-repo",
    description: "Well-scoped project with clear goals",
    html_url: "https://github.com/alice/sample-repo",
    homepage: null,
    language: "TypeScript",
    stargazers_count: 0,
    forks_count: 0,
    open_issues_count: 0,
    size: 500,
    pushed_at: "2026-12-20T00:00:00Z",
    created_at: "2026-09-01T00:00:00Z",
    topics: ["typescript", "nextjs"],
    fork: false,
    archived: false,
    has_readme: true,
    ...overrides,
  };
}

function makeInspection(overrides: Partial<FlagshipRepoInspection> = {}): FlagshipRepoInspection {
  return {
    name: "sample-repo",
    full_name: "alice/sample-repo",
    html_url: "https://github.com/alice/sample-repo",
    homepage: null,
    isForkContribution: false,
    language: "TypeScript",
    size: 500,
    created_at: "2026-09-01T00:00:00Z",
    pushed_at: "2026-12-20T00:00:00Z",
    lifespanDays: 100,
    treeInspected: true,
    hasTests: true,
    hasTestScript: true,
    hasCI: true,
    ciPassing: true,
    hasShaPinnedActions: true,
    hasLinterOrFormatter: true,
    hasSecurityOrDependabot: true,
    hasCodeownersOrContributing: true,
    hasLockfile: true,
    hasDocker: true,
    hasReleases: true,
    hasOsiLicense: true,
    architectureLayers: ["backend", "data", "frontend"],
    readmeDepth: {
      hasReadme: true,
      length: 2000,
      hasOverview: true,
      hasSetup: true,
      hasEnvOrConfig: true,
      hasUsageOrApi: true,
      hasDemoOrVisuals: true,
      scoreRatio: 1,
    },
    commitSampleSize: 20,
    activeCommitDays: 12,
    authorCommitterSkewDays: 0,
    aiTraces: [],
    liveUrlOk: true,
    ...overrides,
  };
}

describe("computeRepoScore (independent 0-100 single-repo health)", () => {
  it("gives 100/100 to a fully packaged production software repo", () => {
    const res = computeRepoScore(makeRepo(), makeInspection());
    assert.equal(res.total, 100);
    assert.equal(res.band, "Strong Repo Health");
    assert.equal(res.profileUsed, "software");
    assert.equal(res.topActions.length, 0);
  });

  it("is independent of stars and forks", () => {
    const base = computeRepoScore(makeRepo({ stargazers_count: 0, forks_count: 0 }), makeInspection());
    const viral = computeRepoScore(makeRepo({ stargazers_count: 9999, forks_count: 5000 }), makeInspection());
    assert.equal(base.total, viral.total);
  });

  it("applies domain-fair Data/ML weighting for Data Analytics / BI repos", () => {
    const repo = makeRepo({ language: "SQL", description: "Power BI sales KPI dashboard" });
    const insp = makeInspection({
      hasTests: false,
      hasTestScript: false,
      hasCI: false,
      ciPassing: null,
      hasShaPinnedActions: false,
      hasDocker: false,
      architectureLayers: ["data", "frontend"],
      meta: {
        tier: "primary",
        source: "deterministic",
        projectType: "Data Analytics / BI",
        projectScale: "Substantial Single-Domain",
        valueSignal: "Strong Analytical / Insight Depth",
        originality: "Original Build",
        whatItDoes: "Analyzes retail sales KPIs and churn trends.",
      },
    });
    const res = computeRepoScore(repo, insp);
    assert.equal(res.profileUsed, "data-ml");
    assert.equal(res.categories.find((c) => c.key === "docs")!.max, 35);
    assert.equal(res.categories.find((c) => c.key === "testing")!.max, 15);
    assert.ok(res.total >= 80, `Expected Data/BI repo with strong docs/repro to score >= 80, got ${res.total}`);
  });

  it("produces clear prioritized improvement actions for sparse repos", () => {
    const res = computeRepoScore(
      makeRepo({ description: null, topics: [] }),
      makeInspection({
        hasTests: false,
        hasTestScript: false,
        hasCI: false,
        ciPassing: null,
        hasLockfile: false,
        hasDocker: false,
        hasLinterOrFormatter: false,
        hasSecurityOrDependabot: false,
        hasReleases: false,
        hasOsiLicense: false,
        architectureLayers: [],
        liveUrlOk: null,
        readmeDepth: {
          hasReadme: false,
          length: 0,
          hasOverview: false,
          hasSetup: false,
          hasEnvOrConfig: false,
          hasUsageOrApi: false,
          hasDemoOrVisuals: false,
          scoreRatio: 0,
        },
        commitSampleSize: 2,
        activeCommitDays: 1,
        lifespanDays: 1,
      }),
    );
    assert.ok(res.total < 20);
    assert.equal(res.band, "Early / Minimal");
    assert.ok(res.topActions.length >= 3);
    assert.ok(res.topActions[0].impactPts >= res.topActions[1].impactPts);
  });
});
