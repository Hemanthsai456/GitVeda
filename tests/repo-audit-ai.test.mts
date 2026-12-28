import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runGeminiRepoAudit } from "../src/lib/repo-audit-ai.ts";
import { computeRepoScore } from "../src/lib/repo-score.ts";
import type { FlagshipRepoInspection, GitHubRepo } from "../src/lib/types.ts";

const sampleRepo: GitHubRepo = {
  name: "sample-api",
  full_name: "octocat/sample-api",
  description: "A sample TypeScript API with tests and CI",
  html_url: "https://github.com/octocat/sample-api",
  homepage: null,
  language: "TypeScript",
  stargazers_count: 10,
  forks_count: 2,
  open_issues_count: 0,
  size: 250,
  pushed_at: "2026-12-01T00:00:00Z",
  created_at: "2026-06-01T00:00:00Z",
  topics: ["typescript", "api"],
  fork: false,
  archived: false,
  has_readme: true,
};

const sampleInspection: FlagshipRepoInspection = {
  name: "sample-api",
  full_name: "octocat/sample-api",
  html_url: "https://github.com/octocat/sample-api",
  homepage: null,
  isForkContribution: false,
  language: "TypeScript",
  size: 250,
  created_at: "2026-06-01T00:00:00Z",
  pushed_at: "2026-12-01T00:00:00Z",
  lifespanDays: 180,
  treeInspected: true,
  hasTests: true,
  hasTestScript: true,
  hasCI: true,
  ciPassing: true,
  hasShaPinnedActions: false,
  hasLinterOrFormatter: true,
  hasSecurityOrDependabot: false,
  hasCodeownersOrContributing: false,
  hasLockfile: true,
  hasDocker: false,
  hasReleases: false,
  hasOsiLicense: true,
  architectureLayers: ["backend", "data"],
  readmeDepth: {
    hasReadme: true,
    length: 1200,
    hasOverview: true,
    hasSetup: true,
    hasEnvOrConfig: false,
    hasUsageOrApi: true,
    hasDemoOrVisuals: false,
    scoreRatio: 0.75,
  },
  commitSampleSize: 20,
  activeCommitDays: 12,
  authorCommitterSkewDays: 0,
  aiTraces: [],
  liveUrlOk: null,
};

describe("runGeminiRepoAudit (safe deterministic fallback)", () => {
  it("returns null immediately when API key is empty or whitespace", async () => {
    const base = computeRepoScore(sampleRepo, sampleInspection);
    const resEmpty = await runGeminiRepoAudit(sampleRepo, sampleInspection, "Sample README", base, "");
    const resSpace = await runGeminiRepoAudit(sampleRepo, sampleInspection, "Sample README", base, "   ");
    assert.equal(resEmpty, null);
    assert.equal(resSpace, null);
  });
});
