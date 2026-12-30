const GH_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

const RESERVED_PATHS = new Set([
  "about", "pricing", "features", "enterprise", "team", "topics", "trending",
  "collections", "events", "marketplace", "explore", "settings", "notifications",
  "new", "login", "logout", "join", "signup", "search", "issues", "pulls",
  "watching", "stars", "dashboard", "organizations", "orgs", "site", "contact",
  "security", "readme", "sponsors", "codespaces", "discussions",
]);

export type ParseResult =
  | { ok: true; username: string }
  | { ok: false; error: string };

export function parseGithubUrl(input: string): ParseResult {
  if (input == null) return { ok: false, error: "Enter a GitHub username or profile URL." };
  let s = String(input).trim().replace(/^['"<\s]+|['">\s]+$/g, "");
  if (!s) return { ok: false, error: "Enter a GitHub username or profile URL." };
  if (s.startsWith("@")) s = s.slice(1);

  let candidate = s;
  const looksLikeUrl =
    /^[a-z]+:\/\//i.test(s) || /^(www\.)?github\.com(\/|$)/i.test(s);

  if (looksLikeUrl) {
    const urlStr = /^[a-z]+:\/\//i.test(s) ? s : `https://${s}`;
    let u: URL;
    try {
      u = new URL(urlStr);
    } catch {
      return { ok: false, error: "That doesn't look like a valid URL." };
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "github.com") {
      return { ok: false, error: `Only github.com URLs are supported (got "${u.hostname}").` };
    }
    const segments = u.pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      return { ok: false, error: "URL is missing a username (e.g. github.com/octocat)." };
    }
    candidate = segments[0];
  }

  candidate = candidate.split(/[/?#]/)[0];
  if (!candidate) return { ok: false, error: "Could not find a username in that input." };
  if (candidate.length > 39) return { ok: false, error: "GitHub usernames are at most 39 characters." };
  if (!GH_USERNAME_RE.test(candidate)) {
    return {
      ok: false,
      error: "Invalid username - use letters, numbers, and single hyphens.",
    };
  }
  if (RESERVED_PATHS.has(candidate.toLowerCase())) {
    return { ok: false, error: `"${candidate}" is a reserved GitHub page, not a user profile.` };
  }

  return { ok: true, username: candidate };
}
