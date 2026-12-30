export const MAX_README_SCAN_CHARS = 40_000;

export interface SafeReadmeDepth {
  hasReadme: boolean;
  length: number;
  hasOverview: boolean;
  hasSetup: boolean;
  hasEnvOrConfig: boolean;
  hasUsageOrApi: boolean;
  hasDemoOrVisuals: boolean;
  scoreRatio: number;
}

export interface SafeProfileReadmeAnalysis {
  exists: boolean;
  url: string | null;
  hasSummary: boolean;
  hasStackSection: boolean;
  hasProjectLinks: boolean;
  hasLiveOrPortfolioLink: boolean;
  badgeOnlyOrHeavy: boolean;
  actionableScore: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function capReadme(text: string): string {
  return text.length > MAX_README_SCAN_CHARS ? text.slice(0, MAX_README_SCAN_CHARS) : text;
}

function hasMarkdownImage(sample: string): boolean {
  let idx = sample.indexOf("![");
  while (idx >= 0) {
    const closeBracket = sample.indexOf("]", idx + 2);
    if (closeBracket < 0) return false;
    if (closeBracket - (idx + 2) <= 200 && sample[closeBracket + 1] === "(") {
      const closeParen = sample.indexOf(")", closeBracket + 2);
      if (closeParen > closeBracket + 2 && closeParen - (closeBracket + 2) <= 300) {
        return true;
      }
    }
    // Jump directly to the next "![" after the failed opener (true O(n)).
    idx = sample.indexOf("![", idx + 2);
  }
  return false;
}

function hasDemoHostingUrl(sample: string): boolean {
  const HOST_RE = /^https?:\/\/[^\s)\]"'<>]{1,200}\.(?:vercel\.app|netlify\.app|render\.com|fly\.dev|railway\.app|github\.io)\b/i;
  let idx = sample.indexOf("http");
  while (idx >= 0) {
    if (HOST_RE.test(sample.slice(idx, idx + 240))) return true;
    idx = sample.indexOf("http", idx + 4);
  }
  return false;
}

/**
 * Linear-time, ReDoS-safe README depth analysis.
 * Caps input length and avoids nested/unbounded quantifiers (`.*`).
 */
export function analyzeReadmeDepthSafe(text: string | null): SafeReadmeDepth {
  if (!text || text.trim().length === 0) {
    return {
      hasReadme: false,
      length: 0,
      hasOverview: false,
      hasSetup: false,
      hasEnvOrConfig: false,
      hasUsageOrApi: false,
      hasDemoOrVisuals: false,
      scoreRatio: 0,
    };
  }

  const sample = capReadme(text);
  const lower = sample.toLowerCase();

  const hasOverview =
    sample.trim().length >= 180 &&
    /(?:^|\n)#{1,6}[^\n]{0,40}\b(?:overview|about|architecture|features|what it does|introduction|design|summary)\b/i.test(
      sample,
    );

  const hasSetup =
    /(?:^|\n)#{1,6}[^\n]{0,40}\b(?:install|installation|setup|getting started|quick start|local development|run locally|running)\b/i.test(
      sample,
    ) ||
    /\b(?:npm install|pnpm install|yarn install|pip install|uv sync|cargo build|go build|docker compose)\b/.test(
      lower,
    );

  const hasEnvOrConfig =
    /(?:\.env\b|\benvironment variable|\bapi[_\s-]?key\b|\bconfiguration\b|\bconfig\.|\bsettings\b)/.test(
      lower,
    );

  const hasCodeFenceBlock = (() => {
    const firstFence = sample.indexOf("```");
    if (firstFence < 0) return false;
    const secondFence = sample.indexOf("```", firstFence + 3);
    return secondFence >= firstFence + 18;
  })();

  const hasUsageOrApi =
    /(?:^|\n)#{1,6}[^\n]{0,40}\b(?:usage|api|endpoints|examples|commands|cli|reference)\b/i.test(
      sample,
    ) || hasCodeFenceBlock;

  const hasDemoOrVisuals =
    hasMarkdownImage(sample) ||
    /<img\s/i.test(sample) ||
    /\b(?:live demo|deployed at|demo:)\b/.test(lower) ||
    hasDemoHostingUrl(sample);

  const checks = [hasOverview, hasSetup, hasEnvOrConfig, hasUsageOrApi, hasDemoOrVisuals];
  const scoreRatio = checks.filter(Boolean).length / checks.length;

  return {
    hasReadme: true,
    length: text.length,
    hasOverview,
    hasSetup,
    hasEnvOrConfig,
    hasUsageOrApi,
    hasDemoOrVisuals,
    scoreRatio,
  };
}

const DECORATIVE_BADGE_HOST_RE =
  /(github-readme-stats|streak-stats|komarev|github-profile-trophy|shields\.io|capsule-render|readme-typing-svg)/gi;

function stripMatchingImages(input: string, hostRe: RegExp): string {
  const badgeTest = new RegExp(hostRe.source, "i");
  let out = "";
  let i = 0;

  while (i < input.length) {
    if (input[i] === "!" && input[i + 1] === "[") {
      const closeBracket = input.indexOf("]", i + 2);
      if (closeBracket < 0) {
        out += input.slice(i);
        break;
      }
      if (closeBracket - (i + 2) <= 200 && input[closeBracket + 1] === "(") {
        const closeParen = input.indexOf(")", closeBracket + 2);
        if (closeParen > closeBracket + 2 && closeParen - (closeBracket + 2) <= 400) {
          const inner = input.slice(closeBracket + 2, closeParen);
          if (badgeTest.test(inner)) {
            i = closeParen + 1;
            continue;
          }
        }
      }
      out += "![";
      i += 2;
      continue;
    }

    if (input[i] === "<" && input.slice(i, i + 4).toLowerCase() === "<img") {
      const closeAngle = input.indexOf(">", i + 4);
      if (closeAngle < 0) {
        out += input.slice(i);
        break;
      }
      if (closeAngle - i <= 500 && badgeTest.test(input.slice(i, closeAngle))) {
        i = closeAngle + 1;
        continue;
      }
    }

    out += input[i];
    i++;
  }

  return out;
}

/**
 * Linear-time, ReDoS-safe profile README analyzer (username/username).
 * Strips decorative badge widgets without catastrophic backtracking.
 */
export function analyzeProfileReadmeSafe(
  username: string,
  text: string | null,
): SafeProfileReadmeAnalysis {
  if (!text || text.trim().length === 0) {
    return {
      exists: false,
      url: null,
      hasSummary: false,
      hasStackSection: false,
      hasProjectLinks: false,
      hasLiveOrPortfolioLink: false,
      badgeOnlyOrHeavy: false,
      actionableScore: 0,
    };
  }

  const sample = capReadme(text);
  const withoutDecorativeBadges = stripMatchingImages(sample, DECORATIVE_BADGE_HOST_RE).trim();

  const badgeMatches = sample.match(DECORATIVE_BADGE_HOST_RE) ?? [];
  const badgeOnlyOrHeavy = badgeMatches.length >= 4 && withoutDecorativeBadges.length < 180;

  const hasSummary = withoutDecorativeBadges.length >= 120;
  const hasStackSection =
    /\b(?:tech stack|technologies|skills|languages|tools|frameworks|stack)\b/i.test(
      withoutDecorativeBadges,
    );
  const safeUser = escapeRegExp(username);
  const projectLinks =
    withoutDecorativeBadges.match(new RegExp(`github\\.com/${safeUser}/[A-Za-z0-9_.-]{1,100}`, "gi")) ?? [];
  const hasProjectLinks = projectLinks.length >= 2;
  const hasLiveOrPortfolioLink =
    /\b(?:portfolio|website|blog|linkedin\.com|vercel\.app|netlify\.app|github\.io|live demo)\b/i.test(
      withoutDecorativeBadges,
    );

  const weights = [
    hasSummary ? 0.3 : 0,
    hasStackSection ? 0.2 : 0,
    hasProjectLinks ? 0.3 : 0,
    hasLiveOrPortfolioLink ? 0.2 : 0,
  ];
  const raw = weights.reduce((a, b) => a + b, 0);
  const actionableScore = badgeOnlyOrHeavy ? Math.min(raw, 0.35) : raw;

  return {
    exists: true,
    url: `https://github.com/${username}/${username}`,
    hasSummary,
    hasStackSection,
    hasProjectLinks,
    hasLiveOrPortfolioLink,
    badgeOnlyOrHeavy,
    actionableScore,
  };
}
