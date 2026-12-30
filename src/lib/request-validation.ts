export interface AnalyzeRequestPayload {
  input: string;
  apiKey?: string;
  githubToken?: string;
  includePrivateAggregate?: boolean;
  deepScanAllRepos?: boolean;
  refresh?: boolean;
  turnstileToken?: string;
}

export interface RepoAuditRequestPayload {
  username: string;
  repo: string;
  githubToken?: string;
  apiKey?: string;
  refresh?: boolean;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalString(
  obj: Record<string, unknown>,
  key: string,
  maxLen: number,
): ValidationResult<string | undefined> {
  const val = obj[key];
  if (val === undefined) return { ok: true, data: undefined };
  if (typeof val !== "string") {
    return { ok: false, error: `"${key}" must be a string.` };
  }
  if (val.length > maxLen) {
    return { ok: false, error: `"${key}" is too long.` };
  }
  return { ok: true, data: val };
}

function readOptionalBoolean(
  obj: Record<string, unknown>,
  key: string,
): ValidationResult<boolean | undefined> {
  const val = obj[key];
  if (val === undefined) return { ok: true, data: undefined };
  if (typeof val !== "boolean") {
    return { ok: false, error: `"${key}" must be a boolean.` };
  }
  return { ok: true, data: val };
}

export function parseAnalyzeRequestBody(
  raw: unknown,
): ValidationResult<AnalyzeRequestPayload> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const input = raw.input;
  if (typeof input !== "string" || input.trim().length === 0) {
    return { ok: false, error: 'Field "input" must be a non-empty string.' };
  }
  if (input.length > 200) {
    return { ok: false, error: 'Field "input" is too long.' };
  }

  const apiKey = readOptionalString(raw, "apiKey", 256);
  if (!apiKey.ok) return apiKey;
  const githubToken = readOptionalString(raw, "githubToken", 256);
  if (!githubToken.ok) return githubToken;
  const turnstileToken = readOptionalString(raw, "turnstileToken", 4096);
  if (!turnstileToken.ok) return turnstileToken;

  const includePrivateAggregate = readOptionalBoolean(raw, "includePrivateAggregate");
  if (!includePrivateAggregate.ok) return includePrivateAggregate;
  const deepScanAllRepos = readOptionalBoolean(raw, "deepScanAllRepos");
  if (!deepScanAllRepos.ok) return deepScanAllRepos;
  const refresh = readOptionalBoolean(raw, "refresh");
  if (!refresh.ok) return refresh;

  return {
    ok: true,
    data: {
      input,
      apiKey: apiKey.data,
      githubToken: githubToken.data,
      turnstileToken: turnstileToken.data,
      includePrivateAggregate: includePrivateAggregate.data,
      deepScanAllRepos: deepScanAllRepos.data,
      refresh: refresh.data,
    },
  };
}

export function parseRepoAuditRequestBody(
  raw: unknown,
): ValidationResult<RepoAuditRequestPayload> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const username = raw.username;
  if (typeof username !== "string" || username.trim().length === 0) {
    return { ok: false, error: 'Field "username" must be a non-empty string.' };
  }
  if (username.length > 100) {
    return { ok: false, error: 'Field "username" is too long.' };
  }

  const repo = raw.repo;
  if (typeof repo !== "string" || repo.trim().length === 0) {
    return { ok: false, error: 'Field "repo" must be a non-empty string.' };
  }
  if (repo.length > 150) {
    return { ok: false, error: 'Field "repo" is too long.' };
  }

  const apiKey = readOptionalString(raw, "apiKey", 256);
  if (!apiKey.ok) return apiKey;
  const githubToken = readOptionalString(raw, "githubToken", 256);
  if (!githubToken.ok) return githubToken;
  const refresh = readOptionalBoolean(raw, "refresh");
  if (!refresh.ok) return refresh;

  return {
    ok: true,
    data: {
      username,
      repo,
      apiKey: apiKey.data,
      githubToken: githubToken.data,
      refresh: refresh.data,
    },
  };
}
