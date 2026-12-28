export const SITE_NAME = "GitVeda";
export const SITE_OWNER = "Hemanth Sai Charagundla";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://GitVeda.vercel.app"
).replace(/\/+$/, "");
export const GITHUB_REPO_URL = "https://github.com/Hemanthsai456/GitVeda";
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`;
export const PORTFOLIO_URL = "https://hemanth-sai.vercel.app";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
export const LEGAL_EFFECTIVE_DATE = "December 28, 2026";
export const JURISDICTION = "Hyderabad, Telangana, India";
