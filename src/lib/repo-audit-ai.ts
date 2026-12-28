import type { RepoScoreResult } from "./repo-score";
import type {
  FlagshipRepoInspection,
  GitHubRepo,
  ProjectDomainType,
  RepoAuditAI,
} from "./types";

const VALID_DOMAINS: ProjectDomainType[] = [
  "Full-Stack App",
  "API / Backend",
  "Frontend / UI",
  "Data Analytics / BI",
  "Data Engineering / ETL",
  "ML / AI",
  "CLI / DevTool",
  "Library / SDK",
  "Systems / Infra",
  "Mobile App",
  "Automation / Other",
];

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/**
 * Gemini-enhanced single-repository audit.
 * Returns null on missing key, API failure, or invalid JSON so callers
 * cleanly fall back to the deterministic Repo Health Score & heuristics.
 */
export async function runGeminiRepoAudit(
  repo: GitHubRepo,
  inspection: FlagshipRepoInspection,
  readmeClean: string,
  baseScore: RepoScoreResult,
  apiKey: string,
): Promise<RepoAuditAI | null> {
  const key = apiKey.trim();
  if (!key) return null;

  const snippet = readmeClean.slice(0, 2600);
  const prompt = `You are a principal software & data engineer auditing a single public GitHub repository.
Evaluate strictly based on observable evidence below. Be domain-fair:
- For Data Analytics / BI (Power BI, Tableau, SQL, EDA, Excel, Pandas): value data cleaning, analytical depth, KPIs, storytelling, and insights (do NOT penalize for lacking Docker, auth, or REST APIs).
- For ML / AI: value problem framing, feature engineering, evaluation metrics, reproducibility, and inference.
- For Software / Backend / Full-Stack / CLI / Lib / Infra: value architecture, clarity, tests, CI, reproducibility, and real-world problem solving.
- Never penalize private/unseen work or raw repo size/stars. Never invent fake test/CI claims that contradict the inspection flags.

Repository:
- Name: ${repo.full_name}
- Description: ${repo.description ?? "None"}
- Language: ${repo.language ?? "Unknown"}
- Topics: ${(repo.topics ?? []).join(", ") || "None"}
- Size: ${repo.size} KB | Stars: ${repo.stargazers_count} | Forks: ${repo.forks_count}
- Live URL working: ${inspection.liveUrlOk === true ? "Yes" : "No/Unknown"}
- Active Commit Days: ${inspection.activeCommitDays} | Span: ${inspection.lifespanDays}d | Sampled Commits: ${inspection.commitSampleSize}

Inspection Flags (factual - DO NOT contradict):
- hasTests=${inspection.hasTests}, hasTestScript=${inspection.hasTestScript}
- hasCI=${inspection.hasCI}, ciPassing=${inspection.ciPassing}, shaPinnedActions=${inspection.hasShaPinnedActions}
- hasLinterOrFormatter=${inspection.hasLinterOrFormatter}, hasSecurityOrDependabot=${inspection.hasSecurityOrDependabot}
- hasCodeownersOrContributing=${inspection.hasCodeownersOrContributing}
- hasLockfile=${inspection.hasLockfile}, hasDocker=${inspection.hasDocker}, hasReleases=${inspection.hasReleases}, hasOsiLicense=${inspection.hasOsiLicense}
- architectureLayers=[${inspection.architectureLayers.join(", ") || "single-layer"}]
- readmeDepth=${Math.round(inspection.readmeDepth.scoreRatio * 100)}%

Deterministic Base Repo Health Score: ${baseScore.total}/100 (${baseScore.band}, profile=${baseScore.profileUsed})
Categories: ${baseScore.categories.map((c) => `${c.label}: ${c.score}/${c.max}`).join(" | ")}

README Excerpt (badge-stripped):
${JSON.stringify(snippet)}

Instructions:
1. Classify "projectType", "projectScale", "valueSignal", and "originality" accurately using the README + flags.
2. "whatItDoes": crisp 1-2 sentence factual summary of the problem it solves and how.
3. "executiveVerdict": 2 concise sentences giving an honest recruiter/engineer assessment of this specific repository.
4. "strengths": 3 concrete strengths tied to the repo's real artifacts.
5. "gaps": 3 concrete missing pieces or risks observable in this repo.
6. "actionPlan": 3-4 highest-leverage, repo-specific steps to improve it (impactPts between 1 and 12).
7. "scoreAdjustment": integer between -5 and +5 ONLY for qualitative substance that regex checks miss (e.g., +3 for unusually clear problem framing/results in README, -3 for an obvious unedited starter template). Return 0 if deterministic score is already accurate.
8. "scoreAdjustmentReason": 1 short sentence justifying scoreAdjustment.

Return strict JSON matching the schema.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`;
  const requestBody = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          projectType: { type: "STRING", enum: VALID_DOMAINS },
          projectScale: {
            type: "STRING",
            enum: [
              "Production-Scale",
              "Multi-Layer",
              "Substantial Single-Domain",
              "Focused Tool",
              "Small Script",
            ],
          },
          valueSignal: {
            type: "STRING",
            enum: [
              "Strong Real-World Value",
              "Strong Analytical / Insight Depth",
              "Solid Technical Execution",
              "Generic / Tutorial",
            ],
          },
          originality: {
            type: "STRING",
            enum: ["Original Build", "Customized Template", "Likely Tutorial/Clone"],
          },
          whatItDoes: { type: "STRING" },
          executiveVerdict: { type: "STRING" },
          strengths: { type: "ARRAY", items: { type: "STRING" } },
          gaps: { type: "ARRAY", items: { type: "STRING" } },
          actionPlan: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                label: { type: "STRING" },
                impactPts: { type: "INTEGER" },
                reason: { type: "STRING" },
              },
              required: ["label", "impactPts", "reason"],
            },
          },
          scoreAdjustment: { type: "INTEGER" },
          scoreAdjustmentReason: { type: "STRING" },
        },
        required: [
          "projectType",
          "projectScale",
          "valueSignal",
          "originality",
          "whatItDoes",
          "executiveVerdict",
          "strengths",
          "gaps",
          "actionPlan",
          "scoreAdjustment",
          "scoreAdjustmentReason",
        ],
      },
    },
  });

  const backoffMs = [0, 800, 1800];
  let response: Response | null = null;

  try {
    for (let attempt = 0; attempt < backoffMs.length; attempt++) {
      if (backoffMs[attempt] > 0) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs[attempt]));
      }
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: requestBody,
      });
      if (response.ok) break;
      const retryable = [429, 500, 502, 503, 504].includes(response.status);
      if (!retryable || attempt === backoffMs.length - 1) return null;
    }

    if (!response || !response.ok) return null;
    const json = await response.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed = JSON.parse(text) as Partial<RepoAuditAI>;
    if (!parsed.executiveVerdict || !parsed.whatItDoes) return null;

    return {
      projectType: VALID_DOMAINS.includes(parsed.projectType as ProjectDomainType)
        ? (parsed.projectType as ProjectDomainType)
        : (inspection.meta?.projectType ?? "Automation / Other"),
      projectScale: parsed.projectScale ?? inspection.meta?.projectScale ?? "Focused Tool",
      valueSignal: parsed.valueSignal ?? inspection.meta?.valueSignal ?? "Solid Technical Execution",
      originality: parsed.originality ?? inspection.meta?.originality ?? "Original Build",
      whatItDoes: parsed.whatItDoes.trim(),
      executiveVerdict: parsed.executiveVerdict.trim(),
      strengths: (parsed.strengths ?? []).filter(Boolean).slice(0, 4),
      gaps: (parsed.gaps ?? []).filter(Boolean).slice(0, 4),
      actionPlan: (parsed.actionPlan ?? [])
        .filter((a) => a && a.label && a.reason)
        .slice(0, 4)
        .map((a) => ({
          label: a.label.trim(),
          impactPts: clamp(Math.round(a.impactPts || 3), 1, 15),
          reason: a.reason.trim(),
        })),
      scoreAdjustment: clamp(Math.round(parsed.scoreAdjustment ?? 0), -5, 5),
      scoreAdjustmentReason: (parsed.scoreAdjustmentReason ?? "").trim(),
    };
  } catch {
    return null;
  }
}
