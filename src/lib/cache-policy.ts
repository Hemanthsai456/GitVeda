export interface RefreshPolicyInput {
  refreshRequested: boolean;
  isSignedIn: boolean;
  hasByoGitHubToken: boolean;
}

/**
 * Only signed-in users or callers supplying their own GitHub token may bypass
 * the shared public server cache with `refresh: true`.
 * Anonymous guests are always served from cache when available.
 */
export function shouldBypassServerCache(input: RefreshPolicyInput): boolean {
  if (!input.refreshRequested) return false;
  return input.isSignedIn || input.hasByoGitHubToken;
}

export interface AnalyzeCacheDecisionInput {
  isPublicCacheable: boolean;
  rateLimitedPartial?: boolean;
  searchSucceeded?: boolean;
}

/**
 * Prevents caching degraded/partial reports (e.g., when GitHub Search API
 * rate-limits collaboration counts down to zero under traffic spikes).
 */
export function shouldCacheAnalyzeReport(input: AnalyzeCacheDecisionInput): boolean {
  if (!input.isPublicCacheable) return false;
  if (input.rateLimitedPartial === true) return false;
  if (input.searchSucceeded === false) return false;
  return true;
}

export interface RepoAuditCacheDecisionInput {
  isPublicCacheable: boolean;
  rateLimited: boolean;
}

export function shouldCacheRepoAudit(input: RepoAuditCacheDecisionInput): boolean {
  if (!input.isPublicCacheable) return false;
  if (input.rateLimited) return false;
  return true;
}
