import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";
import {
  CONTACT_EMAIL,
  GITHUB_ISSUES_URL,
  JURISDICTION,
  SITE_NAME,
  SITE_OWNER,
} from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Terms & Conditions | ${SITE_NAME}`,
  description:
    "Terms of service, acceptable use rules, proprietary license notice, and liability limits for GitVeda.",
};

export default function TermsPage() {
  return (
    <LegalPageShell
      badge="Terms & Conditions"
      title="Terms & Conditions"
      subtitle={`Please read these terms carefully before using ${SITE_NAME}. By accessing or using this website, you agree to be bound by these terms.`}
    >
      <LegalSection id="acceptance" title="1. Acceptance of Terms">
        <p>
          {SITE_NAME} is provided by <strong>{SITE_OWNER}</strong>. Access to the public web
          interface is granted subject to these Terms &amp; Conditions and our{" "}
          <Link href="/privacy" className="text-emerald-400 underline underline-offset-2">
            Privacy Policy
          </Link>
          . If you do not agree, please do not use the service.
        </p>
      </LegalSection>

      <LegalSection id="ip" title="2. Intellectual Property (All Rights Reserved)">
        <p>
          The source code, scoring rubrics, UI design, branding, documentation, and original
          content of {SITE_NAME} are the exclusive property of <strong>{SITE_OWNER}</strong>{" "}
          (All Rights Reserved). Public access to the website does <strong>not</strong> grant any
          license to copy, clone, redistribute, resell, or create derivative works from the
          repository or code without prior written permission.
        </p>
        <p>
          Analyzed GitHub repositories, usernames, avatars, and README text remain the property
          of their respective owners on GitHub.
        </p>
      </LegalSection>

      <LegalSection id="acceptable-use" title="3. Acceptable Use & Anti-Abuse Rules">
        <p>You agree <strong>not</strong> to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Scrape, crawl, flood, or automate bulk requests against our API endpoints.</li>
          <li>Attempt to bypass guest search limits, cookie signatures, rate limits, or origin checks.</li>
          <li>Use this tool to harass, discriminate against, or make automated hiring rejections without human review.</li>
          <li>Probe, reverse-engineer, or disrupt hosting infrastructure or third-party APIs.</li>
          <li>Submit unauthorized or compromised GitHub tokens or API keys.</li>
        </ul>
      </LegalSection>

      <LegalSection id="access-limits" title="4. Guest Access, GitHub Sign-In & Rate Limits">
        <p>
          Unauthenticated visitors receive a limited number of free profile searches (currently 3
          unique profiles per 24 hours per browser). Continued usage may require signing in with
          GitHub (<code className="font-mono">read:user</code> identity scope) or providing your
          own personal GitHub token in Settings. We reserve the right to adjust rate limits or
          suspend abusive traffic at any time.
        </p>
      </LegalSection>

      <LegalSection id="third-party" title="5. Third-Party Services">
        <p>
          {SITE_NAME} relies on third-party platforms including GitHub and (optionally) Google
          Gemini. Availability, accuracy, and rate limits depend on those services. We are not
          affiliated with, endorsed by, or sponsored by GitHub Inc. or Google LLC.
        </p>
      </LegalSection>

      <LegalSection id="no-warranty" title="6. Disclaimer of Warranties">
        <p>
          The service is provided strictly <strong>&quot;as is&quot;</strong> and{" "}
          <strong>&quot;as available&quot;</strong> without warranties of any kind, express or
          implied. Scores, classifications, and AI-assisted summaries are informational only and
          do not guarantee employment outcomes, technical competence, or hiring decisions. See
          our{" "}
          <Link href="/disclaimer" className="text-emerald-400 underline underline-offset-2">
            Scoring &amp; AI Disclaimer
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="liability" title="7. Limitation of Liability">
        <p>
          To the maximum extent permitted by applicable law, <strong>{SITE_OWNER}</strong> shall
          not be liable for any indirect, incidental, special, consequential, or punitive damages,
          or any loss of data, opportunity, or revenue arising from your use of or inability to
          use {SITE_NAME}.
        </p>
      </LegalSection>

      <LegalSection id="governing-law" title="8. Governing Law & Jurisdiction">
        <p>
          These Terms &amp; Conditions are governed by and construed in accordance with the laws
          of <strong>India</strong>. Any disputes arising from these terms or your use of the
          service shall be subject to the exclusive jurisdiction of the courts located in{" "}
          <strong>{JURISDICTION}</strong>.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="9. Modifications">
        <p>
          We may revise these Terms at any time by updating this page. Continued use of{" "}
          {SITE_NAME} after changes are published constitutes acceptance of the revised Terms.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="10. Contact">
        <p>Questions about these Terms may be sent via:</p>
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
          {CONTACT_EMAIL && (
            <li>
              <strong>Email:</strong>{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-emerald-400 underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
            </li>
          )}
        </ul>
      </LegalSection>
    </LegalPageShell>
  );
}
