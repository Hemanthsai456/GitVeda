import { parseGithubUrl } from "./github";
import type { NavTabId } from "@/components/Navbar";

export const VALID_TABS: readonly NavTabId[] = [
  "overview",
  "repos",
  "brand",
  "roadmap",
] as const;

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

export function profilePath(username: string, tab: NavTabId = "overview"): string {
  const safe = encodeURIComponent(username.trim());
  if (tab === "overview") return `/u/${safe}`;
  return `/u/${safe}/${tab}`;
}
