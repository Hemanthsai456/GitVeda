import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";
import {
  CONTACT_EMAIL,
  GITHUB_ISSUES_URL,
  JURISDICTION,
  SITE_NAME,
  SITE_OWNER,
  SITE_URL,
} from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description:
    "How GitVeda collects, processes, caches, and protects public GitHub data, optional OAuth identity, and user-supplied tokens.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      badge="Privacy Policy"
      title="Privacy Policy"
      subtitle={`Detailed technical explanation of how ${SITE_NAME} (${SITE_URL}) handles public GitHub data, cookies, optional GitHub OAuth sign-in, and user-supplied API keys.`}
    >
      <LegalSection id="overview" title="1. Overview & Data Controller">
        <p>
          {SITE_NAME} is operated by <strong>{SITE_OWNER}</strong> (individual developer,{" "}
          {JURISDICTION}). We follow a strict data-minimization approach: we do not operate a
          user database, we do not sell personal data, and we do not run third-party advertising
          trackers.
        </p>
      </LegalSection>

      <LegalSection id="data-we-process" title="2. Data We Process">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Public GitHub Profile &amp; Repository Data:</strong> When you analyze a
            username, our server fetches publicly available metadata from GitHub REST/GraphQL
            APIs and <code className="font-mono text-zinc-200">raw.githubusercontent.com</code>{" "}
            (profile bio, public repositories, READMEs, file tree paths, CI workflow names,
            commit dates, public PRs/reviews/issues, and licenses).
          </li>
          <li>
            <strong>Optional GitHub OAuth Identity (<code className="font-mono">read:user</code> only):</strong>{" "}
            If you sign in with GitHub, we request only the minimal <code className="font-mono">read:user</code>{" "}
            scope (no private repository access, no write access). We fetch your numeric GitHub
            ID, username, display name, and avatar URL, store them in an HMAC-SHA256 signed{" "}
            <code className="font-mono">HttpOnly</code> session cookie for up to 7 days, and{" "}
            <strong>immediately discard GitHub&apos;s OAuth access token</strong>.
          </li>
          <li>
            <strong>User-Supplied Tokens &amp; API Keys (Optional):</strong> Personal GitHub
            tokens entered in Settings are stored only in your browser tab&apos;s{" "}
            <code className="font-mono">sessionStorage</code> (cleared when the tab closes).
            Optional Gemini API keys are stored in your browser. They are transmitted over HTTPS
            only when you trigger an analysis and are <strong>never logged, persisted, or cached</strong>{" "}
            on our server.
          </li>
          <li>
            <strong>Private Repository Safeguard:</strong> When analyzing another person&apos;s
            username with a personal GitHub token, our server verifies the token owner via{" "}
            <code className="font-mono">GET /user</code> and strictly filters out every repository
            where <code className="font-mono">private === true</code>. Only when analyzing your
            own username with explicit opt-in are aggregate private counts computed (never repo
            names or source code).
          </li>
          <li>
            <strong>Network &amp; Security Metadata:</strong> Your IP address is processed
            transiently in memory solely for rolling-window rate limiting and optional bot
            verification. It is not stored in any permanent database.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="cookies" title="3. Cookies & Browser Storage">
        <p>
          We use essential cookies for sign-in, CSRF protection, guest search limits (3 free
          unique searches per 24 hours), and remembering your consent choice. Non-essential
          storage is used only for theme preferences and temporary in-tab report caching. See our
          complete{" "}
          <Link href="/cookies" className="font-medium text-emerald-400 underline underline-offset-2">
            Cookie &amp; Storage Policy
          </Link>{" "}
          for the live inventory and controls.
        </p>
      </LegalSection>

      <LegalSection id="third-parties" title="4. Third-Party Processors">
        <p>To deliver results, requests may interact with the following external services:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>GitHub (Microsoft / GitHub Inc.):</strong> Source of public profile,
            repository, and optional <code className="font-mono">read:user</code> OAuth identity data.
          </li>
          <li>
            <strong>Google Gemini API (Optional):</strong> When enabled, concise factual summaries
            and badge-stripped README excerpts are sent to{" "}
            <code className="font-mono">gemini-3.5-flash-lite</code> to generate optional
            qualitative recruiter briefs and repository critiques.
          </li>
          <li>
            <strong>Cloudflare Turnstile (Optional):</strong> If enabled on a deployment,
            verifies automated bot checks without tracking cookies.
          </li>
          <li>
            <strong>Hosting Infrastructure:</strong> Our hosting provider (e.g., Vercel or
            Cloudflare) may retain standard ephemeral HTTP/edge logs as part of normal operations.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="caching-retention" title="5. Caching & Data Retention">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Public Server Cache:</strong> Strictly unauthenticated public reports are
            cached in memory for up to <strong>5 minutes</strong> to reduce upstream API load.
            Requests carrying a personal GitHub token or Gemini key always bypass this cache.
          </li>
          <li>
            <strong>Browser Cache:</strong> Analyzed reports are cached in your tab for up to
            15 minutes and cleared when you refresh, update Settings, or close the tab.
          </li>
          <li>
            <strong>Cookies:</strong> Session cookies expire in 7 days; guest quota cookies expire
            in 24 hours; OAuth state cookies expire in 10 minutes.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="security" title="6. Security Measures">
        <p>
          We apply defense-in-depth measures including strict input validation on usernames and
          repository names, HTTPS security headers (<code className="font-mono">X-Content-Type-Options</code>,{" "}
          <code className="font-mono">X-Frame-Options: DENY</code>,{" "}
          <code className="font-mono">Referrer-Policy</code>, <code className="font-mono">HSTS</code>),
          HMAC-SHA256 signed <code className="font-mono">HttpOnly</code> cookies, CSRF OAuth{" "}
          <code className="font-mono">state</code> checks, same-origin enforcement on{" "}
          <code className="font-mono">POST /api/*</code>, and sliding-window rate limiting.
        </p>
      </LegalSection>

      <LegalSection id="your-rights" title="7. Your Rights (India DPDP Act 2023 & GDPR-Aligned)">
        <p>
          Because we do not maintain permanent user accounts or databases, you can clear most data
          immediately by signing out, clearing browser storage, or clicking{" "}
          <strong>Clear All Keys</strong> in Settings. You also have the right to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Withdraw cookie consent anytime via Cookie Settings in the footer.</li>
          <li>Revoke GitHub OAuth access anytime in your GitHub account&apos;s Authorized OAuth Apps.</li>
          <li>Request clarification or raise privacy concerns via the contact options below.</li>
        </ul>
      </LegalSection>

      <LegalSection id="children" title="8. Children's Privacy">
        <p>
          {SITE_NAME} is intended for software developers, students, and recruiters aged 13 and
          older (consistent with GitHub&apos;s Terms of Service). We do not knowingly collect
          personal information from children under 13.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="9. Updates to This Policy">
        <p>
          We may update this Privacy Policy as features evolve. Material changes will be reflected
          by updating the Effective Date at the top of this page.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="10. Contact">
        <p>For privacy questions, security reports, or data inquiries:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>GitHub Issues:</strong>{" "}
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline underline-offset-2"
            >
              {GITHUB_ISSUES_URL}
            </a>
          </li>
          {CONTACT_EMAIL ? (
            <li>
              <strong>Email:</strong>{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-emerald-400 underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
            </li>
          ) : (
            <li>
              <strong>Email:</strong> Available upon request via GitHub Issues (configure{" "}
              <code className="font-mono">NEXT_PUBLIC_CONTACT_EMAIL</code> in production to display
              a direct address here).
            </li>
          )}
        </ul>
      </LegalSection>
    </LegalPageShell>
  );
}
