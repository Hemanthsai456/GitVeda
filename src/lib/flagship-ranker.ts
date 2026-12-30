import type {
  FlagshipMeta,
  GitHubRepo,
  ProjectDomainType,
  SecondaryFlagship,
} from "./types";

export interface ShortlistCandidate {
  repo: GitHubRepo;
  baseScore: number;
  readmeClean: string;
  isLikelyClone: boolean;
}

export interface FlagshipRankingResult {
  primaryRepos: GitHubRepo[];
  primaryMeta: Map<string, FlagshipMeta>;
  secondaryFlagships: SecondaryFlagship[];
  source: "gemini" | "deterministic";
}

const CLONE_OR_TUTORIAL_RE =
  /(^|[-_ ])(todo|to[-_]?do|calculator|weather[-_ ]?app|netflix[-_ ]?clone|spotify[-_ ]?clone|amazon[-_ ]?clone|twitter[-_ ]?clone|instagram[-_ ]?clone|youtube[-_ ]?clone|tic[-_ ]?tac[-_ ]?toe|quiz[-_ ]?app|crud[-_ ]?demo|expense[-_ ]?tracker[-_ ]?demo|login[-_ ]?page)([-_ ]|$)/i;

const DEFAULT_SCAFFOLD_README_RE =
  /this is a \[next\.js\] project bootstrapped with|getting started with create react app|this template provides a minimal setup to get react working in vite/i;

const MAX_RANKER_README_CHARS = 40_000;

export function stripBadgesAndComments(readme: string | null | undefined): string {
  if (!readme) return "";
  const sample =
    readme.length > MAX_RANKER_README_CHARS
      ? readme.slice(0, MAX_RANKER_README_CHARS)
      : readme;

  // True O(n) single-pass stripping of HTML comments, markdown images/badges, and <img> tags
  let out = "";
  let i = 0;
  const len = sample.length;

  while (i < len) {
    // HTML comment: <!-- ... -->
    if (sample[i] === "<" && sample.startsWith("<!--", i)) {
      const end = sample.indexOf("-->", i + 4);
      if (end < 0) break;
      out += " ";
      i = end + 3;
      continue;
    }

    // <img ...>
    if (sample[i] === "<" && sample.slice(i, i + 4).toLowerCase() === "<img") {
      const end = sample.indexOf(">", i + 4);
      if (end < 0) break;
      out += " ";
      i = end + 1;
      continue;
    }

    // Linked badge: [![alt](img)](url) or plain image: ![alt](img)
    if (sample[i] === "[" && sample[i + 1] === "!" && sample[i + 2] === "[") {
      const closeImgBracket = sample.indexOf("]", i + 3);
      if (closeImgBracket < 0) {
        out += sample.slice(i);
        break;
      }
      if (sample[closeImgBracket + 1] === "(") {
        const closeImgParen = sample.indexOf(")", closeImgBracket + 2);
        if (closeImgParen >= 0 && sample[closeImgParen + 1] === "]" && sample[closeImgParen + 2] === "(") {
          const closeLinkParen = sample.indexOf(")", closeImgParen + 3);
          if (closeLinkParen >= 0) {
            out += " ";
            i = closeLinkParen + 1;
            continue;
          }
        }
      }
    }

    if (sample[i] === "!" && sample[i + 1] === "[") {
      const closeBracket = sample.indexOf("]", i + 2);
      if (closeBracket < 0) {
        out += sample.slice(i);
        break;
      }
      if (sample[closeBracket + 1] === "(") {
        const closeParen = sample.indexOf(")", closeBracket + 2);
        if (closeParen >= 0) {
          out += " ";
          i = closeParen + 1;
          continue;
        }
      }
      out += "![";
      i += 2;
      continue;
    }

    out += sample[i];
    i++;
  }

  return out.replace(/\s+/g, " ").trim();
}

export function isLikelyTutorialOrClone(repo: GitHubRepo, readmeClean: string): boolean {
  const combined = `${repo.name} ${repo.description ?? ""}`;
  if (CLONE_OR_TUTORIAL_RE.test(combined)) return true;
  if (DEFAULT_SCAFFOLD_README_RE.test(readmeClean)) return true;
  return false;
}

export function inferProjectDomain(
  repo: GitHubRepo,
  readmeClean: string,
): ProjectDomainType {
  const text = `${repo.name} ${repo.description ?? ""} ${(repo.topics ?? []).join(" ")} ${readmeClean.slice(0, 800)}`.toLowerCase();
  const lang = (repo.language ?? "").toLowerCase();

  // Data Analytics / BI / Visualization
  if (
    /\b(power\s?bi|tableau|looker|metabase|pbix|dashboard|eda|exploratory data|data analysis|data analytics|sql analysis|kpi|business intelligence|sales analysis|cohort analysis|churn analysis|visualization|excel|insights)\b/.test(
      text,
    ) ||
    lang === "jupyter notebook" && /\b(analysis|eda|visual|report|dataset|pandas|seaborn|plotly|matplotlib)\b/.test(text)
  ) {
    return "Data Analytics / BI";
  }

  // Data Engineering / ETL
  if (
    /\b(airflow|dbt|spark|pyspark|kafka|etl|elt|data pipeline|data warehouse|snowflake|bigquery|databricks|orchestrat|ingestion|lakehouse)\b/.test(
      text,
    )
  ) {
    return "Data Engineering / ETL";
  }

  // ML / AI
  if (
    /\b(machine learning|deep learning|pytorch|tensorflow|scikit-learn|sklearn|xgboost|lightgbm|transformer|llm|rag|fine-?tun|neural network|nlp|computer vision|yolo|classifier|regression|prediction|recommendation|ai agent|embedding|langchain)\b/.test(
      text,
    ) ||
    lang === "jupyter notebook"
  ) {
    return "ML / AI";
  }

  // Mobile App
  if (
    ["kotlin", "swift", "dart"].includes(lang) ||
    /\b(flutter|react native|android|ios|expo|swiftui|jetpack compose)\b/.test(text)
  ) {
    return "Mobile App";
  }

  // CLI / DevTool
  if (
    /\b(cli|command[- ]line|terminal|tui|devtool|linter|formatter|compiler|code generator|scaffold|github action|vscode extension|chrome extension)\b/.test(
      text,
    )
  ) {
    return "CLI / DevTool";
  }

  // Library / SDK
  if (
    /\b(sdk|library|npm package|pypi|crate|gem|nuget|toolkit|framework|client library|wrapper|hook|middleware|plugin)\b/.test(
      text,
    )
  ) {
    return "Library / SDK";
  }

  // Systems / Infra
  if (
    ["rust", "c", "c++", "zig", "assembly"].includes(lang) ||
    /\b(kubernetes|terraform|helm|docker|ansible|nginx|proxy|scheduler|database engine|distributed|kernel|embedded|arduino|iot|devops|iac)\b/.test(
      text,
    )
  ) {
    return "Systems / Infra";
  }

  // Full-Stack vs Backend vs Frontend
  const hasFrontend =
    /\b(react|next\.?js|vue|svelte|angular|tailwind|frontend|web app|ui|dashboard)\b/.test(text) ||
    ["typescript", "javascript", "html", "css"].includes(lang);
  const hasBackend =
    /\b(api|rest|graphql|fastapi|flask|django|express|nestjs|spring|postgres|mongodb|mysql|supabase|firebase|redis|prisma|drizzle|backend|server|auth)\b/.test(
      text,
    ) || ["python", "go", "java", "c#", "ruby", "php"].includes(lang);

  if (hasFrontend && hasBackend) return "Full-Stack App";
  if (hasBackend) return "API / Backend";
  if (hasFrontend) return "Frontend / UI";
  return "Automation / Other";
}

function inferScaleDeterministic(
  repo: GitHubRepo,
  domain: ProjectDomainType,
  readmeClean: string,
): FlagshipMeta["projectScale"] {
  const text = `${repo.description ?? ""} ${readmeClean.slice(0, 800)}`.toLowerCase();
  const multiLayerHints =
    (/\b(api|backend|server|fastapi|express|django)\b/.test(text) ? 1 : 0) +
    (/\b(database|postgres|mysql|sql|mongodb|supabase|redis|prisma|dataset|warehouse)\b/.test(text) ? 1 : 0) +
    (/\b(frontend|ui|dashboard|react|next|power\s?bi|tableau|charts?|visuals?)\b/.test(text) ? 1 : 0) +
    (/\b(docker|ci\/cd|github actions|deploy|vercel|aws|gcp|azure|airflow|dbt|pipeline)\b/.test(text) ? 1 : 0);

  if (multiLayerHints >= 3 && repo.size >= 400) return "Production-Scale";
  if (multiLayerHints >= 2 || domain === "Full-Stack App" || domain === "Data Engineering / ETL") {
    return "Multi-Layer";
  }
  if (
    ["Data Analytics / BI", "ML / AI", "Systems / Infra", "Library / SDK"].includes(domain) &&
    repo.size >= 150
  ) {
    return "Substantial Single-Domain";
  }
  if (repo.size >= 80) return "Focused Tool";
  return "Small Script";
}

function extractWhatItDoesDeterministic(repo: GitHubRepo, readmeClean: string): string {
  const desc = repo.description?.trim();
  if (desc && desc.length >= 16) return desc;

  // Pick first meaningful non-heading sentence from badge-stripped README.
  const cleaned = readmeClean
    .replace(/^#+\s*[^\n.!?]{1,60}[.!?]?\s*/i, "")
    .trim();
  if (cleaned.length >= 25) {
    const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] ?? cleaned;
    return firstSentence.length > 160
      ? `${firstSentence.slice(0, 157).trim()}...`
      : firstSentence;
  }
  return `Public ${repo.language ?? "software"} repository: ${repo.name}.`;
}

function domainDepthBonus(
  domain: ProjectDomainType,
  repo: GitHubRepo,
  readmeClean: string,
): number {
  const text = `${repo.name} ${repo.description ?? ""} ${(repo.topics ?? []).join(" ")} ${readmeClean.slice(0, 1200)}`.toLowerCase();
  let bonus = 0;

  // Domain-appropriate value/depth signals (so DA/BI, ML, CLI, Libs, Infra all compete fairly).
  switch (domain) {
    case "Data Analytics / BI":
      if (/\b(insights?|findings?|recommendations?|conclusion|business impact|kpi|metrics?|trends?)\b/.test(text)) bonus += 8;
      if (/\b(cleaning|eda|exploratory|sql|queries|power\s?bi|tableau|dashboard|visualizations?|charts?)\b/.test(text)) bonus += 6;
      if (/\b(dataset|source|kaggle|data dictionary)\b/.test(text)) bonus += 4;
      break;
    case "Data Engineering / ETL":
      if (/\b(pipeline|etl|elt|airflow|dbt|spark|kafka|schema|warehouse|orchestration)\b/.test(text)) bonus += 10;
      if (/\b(batch|streaming|incremental|quality|validation|monitoring)\b/.test(text)) bonus += 6;
      break;
    case "ML / AI":
      if (/\b(accuracy|f1|rmse|mae|auc|roc|precision|recall|benchmark|evaluation|validation|loss)\b/.test(text)) bonus += 9;
      if (/\b(inference|deployment|api|streamlit|gradio|huggingface|pipeline|training)\b/.test(text)) bonus += 6;
      if (/\b(dataset|feature engineering|ablation|experiment)\b/.test(text)) bonus += 3;
      break;
    case "CLI / DevTool":
    case "Library / SDK":
      if (/\b(usage|install|npm|pip|cargo|api reference|examples?|docs|release|version)\b/.test(text)) bonus += 9;
      if (/\b(tests?|benchmark|types?|typescript|typed|plugins?)\b/.test(text)) bonus += 6;
      break;
    case "Systems / Infra":
      if (/\b(architecture|performance|latency|throughput|security|terraform|kubernetes|helm|docker|ci)\b/.test(text)) bonus += 10;
      if (/\b(monitor|observability|automate|scale|reliable)\b/.test(text)) bonus += 5;
      break;
    default:
      if (/\b(problem|solution|solves|automates|reduces|built for|use case|architecture|features|workflow)\b/.test(text)) bonus += 8;
      if (/\b(auth|database|api|deploy|real-?time|integration|stripe|webhook|test)\b/.test(text)) bonus += 7;
      break;
  }

  return Math.min(18, bonus);
}

export function rankFlagshipsDeterministic(
  shortlist: ShortlistCandidate[],
): FlagshipRankingResult {
  const scored = shortlist.map((c) => {
    const domain = inferProjectDomain(c.repo, c.readmeClean);
    const scale = inferScaleDeterministic(c.repo, domain, c.readmeClean);
    const depthBonus = domainDepthBonus(domain, c.repo, c.readmeClean);
    const clonePenalty = c.isLikelyClone ? -18 : 0;
    const selectionScore = Math.max(0, Math.round(c.baseScore + depthBonus + clonePenalty));

    const valueSignal: FlagshipMeta["valueSignal"] = c.isLikelyClone
      ? "Generic / Tutorial"
      : domain === "Data Analytics / BI" && depthBonus >= 10
        ? "Strong Analytical / Insight Depth"
        : depthBonus >= 10
          ? "Strong Real-World Value"
          : "Solid Technical Execution";

    const meta: FlagshipMeta = {
      tier: "primary",
      source: "deterministic",
      projectType: domain,
      projectScale: scale,
      valueSignal,
      originality: c.isLikelyClone ? "Likely Tutorial/Clone" : "Original Build",
      whatItDoes: extractWhatItDoesDeterministic(c.repo, c.readmeClean),
      selectionScore,
    };
    return { repo: c.repo, meta, selectionScore };
  });

  scored.sort((a, b) => b.selectionScore - a.selectionScore);

  const primary = scored.slice(0, 6);
  const cutoffScore = primary.length === 6 ? primary[5].selectionScore : 0;
  const nearThreshold = cutoffScore > 0 ? Math.max(cutoffScore - 10, Math.round(cutoffScore * 0.88)) : Infinity;

  const secondaryFlagships: SecondaryFlagship[] = scored
    .slice(6, 10)
    .filter((s) => s.selectionScore >= nearThreshold && !isLikelyTutorialOrClone(s.repo, ""))
    .map((s) => ({
      name: s.repo.name,
      full_name: s.repo.full_name,
      html_url: s.repo.html_url,
      meta: { ...s.meta, tier: "secondary" },
    }));

  const primaryMeta = new Map<string, FlagshipMeta>();
  for (const p of primary) {
    primaryMeta.set(p.repo.full_name, { ...p.meta, tier: "primary" });
  }

  return {
    primaryRepos: primary.map((p) => p.repo),
    primaryMeta,
    secondaryFlagships,
    source: "deterministic",
  };
}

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

export async function rankFlagshipsWithGemini(
  shortlist: ShortlistCandidate[],
  apiKey: string,
): Promise<FlagshipRankingResult> {
  if (!apiKey.trim() || shortlist.length <= 1) {
    return rankFlagshipsDeterministic(shortlist);
  }

  const candidateMap = new Map(shortlist.map((c) => [c.repo.name.toLowerCase(), c]));
  const deterministicBase = rankFlagshipsDeterministic(shortlist);

  const packet = shortlist
    .map((c) => {
      const snippet = c.readmeClean.slice(0, 500);
      return `- ${c.repo.name} | lang=${c.repo.language ?? "Unknown"} | sizeKB=${c.repo.size} | topics=[${(c.repo.topics ?? []).join(", ")}] | live=${Boolean(c.repo.homepage)} | pushed=${c.repo.pushed_at.slice(0, 10)} | desc=${JSON.stringify(c.repo.description ?? "")} | readme=${JSON.stringify(snippet)}`;
    })
    .join("\n");

  const prompt = `You are a technical hiring manager selecting a developer's strongest Flagship Repositories from a pre-filtered shortlist of ${shortlist.length} real projects.

CRITICAL DOMAIN-FAIRNESS RULES:
- Evaluate EACH project according to ITS OWN domain - do NOT favor web apps over data/ML/CLI/library/infra projects:
  * Data Analytics / BI (Power BI, Tableau, SQL, EDA, Excel, Pandas): value data cleaning, analytical depth, KPIs, storytelling, and insights/recommendations (do NOT penalize for lacking Docker, auth, or REST APIs).
  * ML / AI: value problem framing, feature engineering, evaluation metrics (F1/RMSE/AUC), reproducibility, and inference.
  * Data Engineering / ETL: value pipeline design, orchestration, schemas, data quality, and scalability.
  * CLI / DevTool / Library / SDK: value usability, clear docs/examples, typing/testing, and packaging.
  * Systems / Infra: value architecture, automation, performance, reliability, and security.
  * Full-Stack / Backend / Frontend / Mobile: value end-to-end scope, real user problem, and architecture.
- Down-rank obvious tutorial clones (todo-app, calculator, netflix-clone, unedited starter templates).
- Return ONLY exact repository names from the shortlist below. Never invent names.
- Order "rankedRepos" from strongest (1st) to weakest (last).

Shortlist:
${packet}

Return strict JSON matching the schema.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          rankedRepos: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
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
              },
              required: [
                "name",
                "projectType",
                "projectScale",
                "valueSignal",
                "originality",
                "whatItDoes",
              ],
            },
          },
        },
        required: ["rankedRepos"],
      },
    },
  });

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body,
    });
    if (!res.ok) return deterministicBase;

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return deterministicBase;

    const parsed = JSON.parse(text) as {
      rankedRepos?: Array<{
        name: string;
        projectType: ProjectDomainType;
        projectScale: FlagshipMeta["projectScale"];
        valueSignal: FlagshipMeta["valueSignal"];
        originality: FlagshipMeta["originality"];
        whatItDoes: string;
      }>;
    };

    const items = parsed.rankedRepos ?? [];
    const seen = new Set<string>();
    const validated: Array<{ repo: GitHubRepo; meta: FlagshipMeta }> = [];

    for (const item of items) {
      const match = candidateMap.get(item.name.trim().toLowerCase());
      if (!match || seen.has(match.repo.full_name)) continue;
      seen.add(match.repo.full_name);
      validated.push({
        repo: match.repo,
        meta: {
          tier: "primary",
          source: "gemini",
          projectType: VALID_DOMAINS.includes(item.projectType)
            ? item.projectType
            : inferProjectDomain(match.repo, match.readmeClean),
          projectScale: item.projectScale,
          valueSignal: item.valueSignal,
          originality: item.originality,
          whatItDoes: item.whatItDoes.trim() || extractWhatItDoesDeterministic(match.repo, match.readmeClean),
          selectionScore: match.baseScore,
        },
      });
    }

    if (validated.length === 0) return deterministicBase;

    // Backfill any shortlisted repos Gemini omitted, keeping deterministic order.
    for (const c of deterministicBase.primaryRepos) {
      if (validated.length >= 6) break;
      if (!seen.has(c.full_name)) {
        seen.add(c.full_name);
        const detMeta = deterministicBase.primaryMeta.get(c.full_name);
        if (detMeta) validated.push({ repo: c, meta: detMeta });
      }
    }

    const primary = validated.slice(0, 6);
    const primaryMeta = new Map<string, FlagshipMeta>();
    for (const p of primary) {
      primaryMeta.set(p.repo.full_name, { ...p.meta, tier: "primary" });
    }

    // Mark up to 3 next-ranked strong non-tutorial repos as secondary (near-flagship).
    const secondaryFlagships: SecondaryFlagship[] = validated
      .slice(6, 9)
      .filter((s) => s.meta.originality !== "Likely Tutorial/Clone")
      .map((s) => ({
        name: s.repo.name,
        full_name: s.repo.full_name,
        html_url: s.repo.html_url,
        meta: { ...s.meta, tier: "secondary" },
      }));

    return {
      primaryRepos: primary.map((p) => p.repo),
      primaryMeta,
      secondaryFlagships,
      source: "gemini",
    };
  } catch {
    return deterministicBase;
  }
}
