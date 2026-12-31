import { parseGithubUrl } from "./github-url";
import type { NavTabId } from "@/components/Navbar";

export const VALID_TABS: readonly NavTabId[] = [
  "overview",
  "repos",
  "brand",
  "roadmap",
] as const;

export const TAB_PATHS: Record<NavTabId, string> = {
  overview: "/overview",
  repos: "/repos",
  brand: "/brand",
  roadmap: "/roadmap",
};

export const REPO_AUDIT_PATH = "/repo-audit";

export function normalizeTab(raw: string | undefined | null): NavTabId | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if ((VALID_TABS as readonly string[]).includes(lower)) {
    return lower as NavTabId;
  }
  return null;
}

export function validateRouteUsername(raw: string | undefined | null): string | null {
  if (!raw) return null;
  // Reject any path separators, traversal attempts, or query/fragment characters.
  if (/[/?#\\]|\.\./.test(raw)) return null;
  const parsed = parseGithubUrl(raw);
  return parsed.ok ? parsed.username : null;
}

export function validateRouteRepoName(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 100) return null;
  if (trimmed === "." || trimmed === "..") return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Returns clean page-only route paths (never exposes GitHub account or repo names in URLs).
 */
export function profilePath(_username: string, tab: NavTabId = "overview"): string {
  void _username;
  return TAB_PATHS[tab] ?? "/overview";
}

export function repoAuditPath(_username: string, _repoName: string): string {
  void _username;
  void _repoName;
  return REPO_AUDIT_PATH;
}
