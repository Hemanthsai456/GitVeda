import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildRepositoriesCsv, buildRepositoriesMarkdown } from "../src/lib/repo-export.ts";
import { computeRepoScore } from "../src/lib/repo-score.ts";
import type { FullReport } from "../src/lib/types.ts";

const sampleReport: FullReport = {
  github: {
    profile: {
      login: "octocat",
      name: "The Octocat",
      bio: "GitHub mascot",
      avatar_url: "https://example.com/a.png",
      html_url: "https://github.com/octocat",
      company: null,
      location: null,
      blog: null,
      twitter_username: null,
      email: null,
      public_repos: 2,
      followers: 100,
      following: 0,
      created_at: "2020-01-01T00:00:00Z",
    },
    repos: [
      {
        name: "api-service",
        full_name: "octocat/api-service",
        description: 'Fast "quoted", API service',
        html_url: "https://github.com/octocat/api-service",
        language: "TypeScript",
        stargazers_count: 15,
        forks_count: 3,
        open_issues_count: 1,
        size: 320,
        pushed_at: "2026-12-01T00:00:00Z",
        created_at: "2026-01-01T00:00:00Z",
        topics: ["api"],
        fork: false,
        archived: false,
        has_readme: true,
      },
      {
        name: "old-demo",
        full_name: "octocat/old-demo",
        description: "Legacy demo",
        html_url: "https://github.com/octocat/old-demo",
        language: "JavaScript",
        stargazers_count: 2,
        forks_count: 0,
        open_issues_count: 0,
        size: 80,
        pushed_at: "2023-05-01T00:00:00Z",
        created_at: "2022-01-01T00:00:00Z",
        topics: [],
        fork: false,
        archived: true,
        has_readme: false,
      },
    ],
    forkCount: 0,
    pinned: [],
    languages: { TypeScript: 1, JavaScript: 1 },
    totalStars: 17,
    totalForks: 3,
    commitActivity: [],
    flagshipInspections: [
      {
        name: "api-service",
        full_name: "octocat/api-service",
        html_url: "https://github.com/octocat/api-service",
        homepage: null,
        isForkContribution: false,
        language: "TypeScript",
        size: 320,
        created_at: "2026-01-01T00:00:00Z",
        pushed_at: "2026-12-01T00:00:00Z",
        lifespanDays: 334,
        treeInspected: true,
        hasTests: true,
        hasTestScript: true,
        hasCI: false,
        ciPassing: null,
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
          length: 1000,
          hasOverview: true,
          hasSetup: true,
          hasEnvOrConfig: false,
          hasUsageOrApi: true,
          hasDemoOrVisuals: false,
          scoreRatio: 0.75,
        },
        commitSampleSize: 20,
        activeCommitDays: 10,
        authorCommitterSkewDays: 0,
        aiTraces: [],
        liveUrlOk: null,
        meta: {
          tier: "primary",
          source: "deterministic",
          projectType: "API / Backend",
          projectScale: "Multi-Layer",
          valueSignal: "Strong Real-World Value",
          originality: "Original Build",
          whatItDoes: "Sample API service",
        },
      },
    ],
  },
  gitScore: {
    total: 400,
    max: 700,
    percent: 57,
    tier: { title: "Builder", stars: 3, blurb: "", accent: "" },
    categories: [],
    computedAt: "2026-12-28T00:00:00Z",
  },
  ai: null,
  analyzedAt: "2026-12-28T00:00:00Z",
};

describe("repo-export (Markdown & CSV)", () => {
  it("generates structured Markdown with hygiene matrix and repo table", () => {
    const md = buildRepositoriesMarkdown(sampleReport, computeRepoScore);
    assert.ok(md.includes("# GitHub Repository Audit: @octocat"));
    assert.ok(md.includes("## Flagship Hygiene Quick-Win Matrix"));
    assert.ok(md.includes("| Automated Tests | 1/1 | None |"));
    assert.ok(md.includes("| CI Workflow | 0/1 | api-service |"));
    assert.ok(md.includes("| api-service | Flagship #1 | API / Backend | Multi-Layer |"));
    assert.ok(md.includes("| old-demo | Standard | N/A | N/A | N/A |"));
  });

  it("generates valid CSV with header columns and proper rows", () => {
    const csv = buildRepositoriesCsv(sampleReport, computeRepoScore);
    const lines = csv.split("\n");
    assert.equal(lines.length, 3);
    assert.ok(lines[0].startsWith("repo,full_name,tier,domain,scale,health_score,"));
    assert.ok(lines[1].startsWith("api-service,octocat/api-service,Flagship #1,API / Backend,Multi-Layer,"));
    assert.ok(lines[2].includes(",true,2,0,80,2023-05-01,"));
  });
});
