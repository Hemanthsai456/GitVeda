export interface GitHubRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage?: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number;
  pushed_at: string;
  created_at: string;
  default_branch?: string;
  topics: string[];
  fork: boolean;
  archived: boolean;
  private?: boolean;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  has_readme?: boolean;
  readme_excerpt?: string;
}

export interface ReadmeDepth {
  hasReadme: boolean;
  length: number;
  hasOverview: boolean;
  hasSetup: boolean;
  hasEnvOrConfig: boolean;
  hasUsageOrApi: boolean;
  hasDemoOrVisuals: boolean;
  scoreRatio: number; // 0..1
}

export type ProjectDomainType =
  | "Full-Stack App"
  | "API / Backend"
  | "Frontend / UI"
  | "Data Analytics / BI"
  | "Data Engineering / ETL"
  | "ML / AI"
  | "CLI / DevTool"
  | "Library / SDK"
  | "Systems / Infra"
  | "Mobile App"
  | "Automation / Other";

export interface FlagshipMeta {
  tier: "primary" | "secondary";
  source: "gemini" | "deterministic";
  aiPick?: boolean;
  projectType: ProjectDomainType;
  projectScale:
    | "Production-Scale"
    | "Multi-Layer"
    | "Substantial Single-Domain"
    | "Focused Tool"
    | "Small Script";
  valueSignal:
    | "Strong Real-World Value"
    | "Strong Analytical / Insight Depth"
    | "Solid Technical Execution"
    | "Generic / Tutorial";
  originality: "Original Build" | "Customized Template" | "Likely Tutorial/Clone";
  whatItDoes: string;
  selectionScore?: number;
}

export interface SecondaryFlagship {
  name: string;
  full_name: string;
  html_url: string;
  meta: FlagshipMeta;
}

export interface FlagshipRepoInspection {
  name: string;
  full_name: string;
  html_url: string;
  homepage: string | null;
  isForkContribution: boolean;
  language: string | null;
  size: number;
  created_at: string;
  pushed_at: string;
  lifespanDays: number;
  treeInspected: boolean;
  hasTests: boolean;
  hasTestScript: boolean;
  hasCI: boolean;
  ciPassing: boolean | null;
  hasShaPinnedActions: boolean;
  hasLinterOrFormatter: boolean;
  hasSecurityOrDependabot: boolean;
  hasCodeownersOrContributing: boolean;
  hasLockfile: boolean;
  hasDocker: boolean;
  hasReleases: boolean;
  hasOsiLicense: boolean;
  architectureLayers: string[]; // e.g. ["backend", "data", "frontend", "deploy"]
  readmeDepth: ReadmeDepth;
  commitSampleSize: number;
  activeCommitDays: number;
  authorCommitterSkewDays: number;
  aiTraces: string[]; // e.g. ["CLAUDE.md", "Co-Authored-By agent trailer"]
  liveUrlOk: boolean | null;
  meta?: FlagshipMeta;
}

export interface ContributingFork {
  name: string;
  full_name: string;
  html_url: string;
  pushed_at: string;
  created_at: string;
  userCommitsCount: number;
}

export interface EvidenceLink {
  label: string;
  url: string;
  meta?: string;
}

export interface CollaborationSignals {
  mergedExternalPRs: number;
  codeReviewsGiven: number;
  issuesResolved: number;
  searchSucceeded: boolean;
  prLinks: EvidenceLink[];
  reviewLinks: EvidenceLink[];
  issueLinks: EvidenceLink[];
}

export interface ProfileReadmeAnalysis {
  exists: boolean;
  url: string | null;
  hasSummary: boolean;
  hasStackSection: boolean;
  hasProjectLinks: boolean;
  hasLiveOrPortfolioLink: boolean;
  badgeOnlyOrHeavy: boolean;
  actionableScore: number; // 0..1
}

export interface ContributionWindow {
  source: "graphql" | "rest-fallback";
  totalCommitContributions: number;
  totalPRContributions: number;
  totalIssueContributions: number;
  totalReviewContributions: number;
  activeWeeks12m: number;
  pinnedRepoNames: string[];
  graphQLRateRemaining?: number;
  graphQLRateCost?: number;
}

export interface AnalysisMeta {
  mode: "public-unauth" | "public-server-token" | "user-token-deep";
  tokenVerifiedOwner?: string | null;
  isSelfAnalysis: boolean;
  privateReposFilteredCount: number;
  privateAggregate?: {
    privateRepoCount: number;
    privateActiveLast90d: number;
  } | null;
  rateLimitedPartial: boolean;
}

export interface GitHubProfile {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  company: string | null;
  location: string | null;
  blog: string | null;
  twitter_username: string | null;
  email: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

export interface GitHubData {
  profile: GitHubProfile;
  repos: GitHubRepo[];
  forkCount: number;
  contributingForks?: ContributingFork[];
  pinned: GitHubRepo[];
  languages: Record<string, number>;
  totalStars: number;
  totalForks: number;
  commitActivity: { week: string; commits: number }[];
  flagshipInspections?: FlagshipRepoInspection[];
  secondaryFlagships?: SecondaryFlagship[];
  deepScannedInspections?: FlagshipRepoInspection[];
  deepScanComplete?: boolean;
  collaboration?: CollaborationSignals;
  profileReadme?: ProfileReadmeAnalysis;
  contributionWindow?: ContributionWindow;
  analysisMeta?: AnalysisMeta;
}

export interface CategoryScore {
  key: string;
  label: string;
  score: number;
  max: number;
  detail: string;
  signals: string[];
}

export interface GitScoreResult {
  total: number;
  max: 700;
  percent: number;
  tier: {
    title: string;
    stars: number;
    blurb: string;
    accent: string;
  };
  categories: CategoryScore[];
  computedAt: string;
}

export interface PillarScore {
  key: "craft" | "collaboration" | "depth" | "navigation_cadence";
  label: string;
  score: number;
  max: number;
  percent: number;
  question: string;
  signals: string[];
  evidenceLinks: EvidenceLink[];
}

export interface IntegrityFlag {
  severity: "info" | "warning";
  code: string;
  message: string;
}

export interface RecruiterScoreResult {
  total: number;
  max: 1000;
  percent: number;
  status: "SCORED" | "INSUFFICIENT_PUBLIC_DATA";
  confidence: "High" | "Medium" | "Low";
  evidenceProfile: {
    title: string;
    summary: string;
  };
  pillars: PillarScore[];
  integrityFlags: IntegrityFlag[];
  computedAt: string;
}

export interface AIAnalysis {
  evidenceCitations: string[];
  recruiterFirstImpression: string;
  recruiterImpression: string;
  biggestCareerMistake: string;
  bestRepository: {
    name: string;
    url: string;
    reason: string;
  };
  top5Strengths: string[];
  top5Weaknesses: string[];
  missingSkills: string[];
  repoRatings: {
    name: string;
    assessment: "Strong" | "Solid" | "Needs Hygiene" | "Starter";
    note: string;
  }[];
  suggestions: string[];
  rewrittenBio: string;
  linkedinHeadline: string;
  linkedinAbout: string;
  githubReadme: string;
  projectRoadmap: {
    title: string;
    description: string;
  }[];
}

export interface RepoAuditAI {
  projectType: ProjectDomainType;
  projectScale: FlagshipMeta["projectScale"];
  valueSignal: FlagshipMeta["valueSignal"];
  originality: FlagshipMeta["originality"];
  whatItDoes: string;
  executiveVerdict: string;
  strengths: string[];
  gaps: string[];
  actionPlan: {
    label: string;
    impactPts: number;
    reason: string;
  }[];
  /** Small bounded qualitative adjustment (-5..+5) based on README & problem clarity */
  scoreAdjustment: number;
  scoreAdjustmentReason: string;
}

export interface FullReport {
  github: GitHubData;
  gitScore: GitScoreResult;
  recruiterScore?: RecruiterScoreResult;
  ai: AIAnalysis | null;
  aiError?: string;
  analyzedAt: string;
}
