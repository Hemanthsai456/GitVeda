import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  inferProjectDomain,
  isLikelyTutorialOrClone,
  rankFlagshipsDeterministic,
  stripBadgesAndComments,
  type ShortlistCandidate,
} from "../src/lib/flagship-ranker.ts";
import type { GitHubRepo } from "../src/lib/types.ts";

function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    name: "my-project",
    full_name: "alice/my-project",
    description: "Real engineering project with clear scope",
    html_url: "https://github.com/alice/my-project",
    homepage: null,
    language: "TypeScript",
    stargazers_count: 1,
    forks_count: 0,
    open_issues_count: 0,
    size: 400,
    pushed_at: "2026-12-20T00:00:00Z",
    created_at: "2026-10-01T00:00:00Z",
    topics: ["typescript"],
    fork: false,
    archived: false,
    has_readme: true,
    ...overrides,
  };
}

function makeCandidate(
  overrides: Partial<GitHubRepo>,
  baseScore = 60,
  readmeClean = "Clear overview and architecture.",
): ShortlistCandidate {
  const repo = makeRepo(overrides);
  return {
    repo,
    baseScore,
    readmeClean,
    isLikelyClone: isLikelyTutorialOrClone(repo, readmeClean),
  };
}

describe("flagship-ranker (domain-fair deterministic fallback)", () => {
  it("strips HTML comments and decorative badges from README text", () => {
    const raw = `<!-- hidden --> ![Build](https://img.shields.io/badge/a-b-green) <img src="x" /> Real overview.`;
    assert.equal(stripBadgesAndComments(raw), "Real overview.");
  });

  it("classifies diverse domains fairly including Data Analytics / BI and ML / AI", () => {
    assert.equal(
      inferProjectDomain(
        makeRepo({ name: "sales-kpi-dashboard", description: "Power BI sales analysis and KPI insights", language: "SQL" }),
        "Exploratory data analysis with SQL queries and business insights.",
      ),
      "Data Analytics / BI",
    );
    assert.equal(
      inferProjectDomain(
        makeRepo({ name: "churn-predictor", description: "XGBoost classifier for customer churn", language: "Python" }),
        "Training pipeline with F1 and ROC-AUC evaluation.",
      ),
      "ML / AI",
    );
    assert.equal(
      inferProjectDomain(
        makeRepo({ name: "fast-cli", description: "Terminal CLI tool to automate releases", language: "Go" }),
        "Command-line tool installed via brew.",
      ),
      "CLI / DevTool",
    );
    assert.equal(
      inferProjectDomain(
        makeRepo({ name: "stream-etl", description: "Kafka and dbt data pipeline", language: "Python" }),
        "Orchestrated with Airflow into BigQuery warehouse.",
      ),
      "Data Engineering / ETL",
    );
  });

  it("detects obvious tutorial clones and unedited scaffold READMEs", () => {
    assert.equal(isLikelyTutorialOrClone(makeRepo({ name: "netflix-clone" }), ""), true);
    assert.equal(isLikelyTutorialOrClone(makeRepo({ name: "todo-app" }), ""), true);
    assert.equal(
      isLikelyTutorialOrClone(
        makeRepo({ name: "real-app" }),
        "This is a [Next.js] project bootstrapped with create-next-app.",
      ),
      true,
    );
    assert.equal(
      isLikelyTutorialOrClone(
        makeRepo({ name: "retail-bi-insights", description: "SQL and Power BI cohort analysis" }),
        "Key findings and KPI recommendations from cleaned retail dataset.",
      ),
      false,
    );
  });

  it("down-ranks clones and marks close runners-up as secondary (Near Flagship)", () => {
    const shortlist: ShortlistCandidate[] = [
      makeCandidate({ name: "proj-1", full_name: "alice/proj-1" }, 70),
      makeCandidate({ name: "proj-2", full_name: "alice/proj-2" }, 68),
      makeCandidate({ name: "proj-3", full_name: "alice/proj-3" }, 67),
      makeCandidate({ name: "proj-4", full_name: "alice/proj-4" }, 66),
      makeCandidate({ name: "proj-5", full_name: "alice/proj-5" }, 65),
      makeCandidate({ name: "proj-6", full_name: "alice/proj-6" }, 64),
      makeCandidate({ name: "proj-7-close", full_name: "alice/proj-7-close" }, 62),
      makeCandidate({ name: "todo-app", full_name: "alice/todo-app" }, 64),
    ];

    const result = rankFlagshipsDeterministic(shortlist);
    assert.equal(result.source, "deterministic");
    assert.equal(result.primaryRepos.length, 6);
    assert.ok(!result.primaryRepos.some((r) => r.name === "todo-app"));
    assert.ok(result.secondaryFlagships.some((s) => s.name === "proj-7-close"));
    assert.ok(!result.secondaryFlagships.some((s) => s.name === "todo-app"));
  });
});
