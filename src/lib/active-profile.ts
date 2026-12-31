const ACTIVE_PROFILE_KEY = "ga_active_profile";

export interface ActiveProfileSelection {
  username: string;
  repoName?: string;
}

// Primary in-memory fallback (works even if sessionStorage is unavailable/blocked).
let memorySelection: ActiveProfileSelection | null = null;

export function getActiveProfile(): ActiveProfileSelection | null {
  if (memorySelection?.username) return memorySelection;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveProfileSelection>;
    if (!parsed || typeof parsed.username !== "string" || !parsed.username.trim()) {
      return null;
    }
    const selection: ActiveProfileSelection = {
      username: parsed.username.trim(),
      ...(typeof parsed.repoName === "string" && parsed.repoName.trim()
        ? { repoName: parsed.repoName.trim() }
        : {}),
    };
    memorySelection = selection;
    return selection;
  } catch {
    return null;
  }
}

export function setActiveUsername(username: string): void {
  const clean = username.trim();
  if (!clean) return;
  const selection: ActiveProfileSelection = { username: clean };
  memorySelection = selection;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(selection));
  } catch {
    // memorySelection still serves the current session
  }
}

export function setActiveRepo(username: string, repoName: string): void {
  const cleanUser = username.trim();
  const cleanRepo = repoName.trim();
  if (!cleanUser || !cleanRepo) return;
  const selection: ActiveProfileSelection = { username: cleanUser, repoName: cleanRepo };
  memorySelection = selection;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(selection));
  } catch {
    // memorySelection still serves the current session
  }
}

export function clearActiveProfile(): void {
  memorySelection = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
  } catch {
    // ignore
  }
}
