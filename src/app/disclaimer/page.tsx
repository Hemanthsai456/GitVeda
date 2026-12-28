import type { Metadata } from "next";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";
import { SITE_NAME } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Scoring & AI Disclaimer | ${SITE_NAME}`,
  description:
    "Important limitations, research hypotheses, and AI caveats for the Recruiter-Signal Index and Repo Health Score.",
};

export default function DisclaimerPage() {
  return (
    <LegalPageShell
      badge="Disclaimer"
      title="Scoring Methodology & AI Disclaimer"
      subtitle="Clear transparency about what GitVeda measures, what it cannot see, and how optional AI summaries should be interpreted."
    >
      <LegalSection id="not-hiring-verdict" title="1. Not a Hiring Decision or Official Score">
        <p>
          The <strong>1000-point Recruiter-Signal Index</strong> and independent{" "}
          <strong>0-100 Repo Health Score</strong> are based on published software-engineering
          research and working hypotheses (including Marlow et al., Saha et al., OpenSSF
          Scorecard, CHAOSS, and StarScout). They are exploratory evidence indicators -{" "}
          <strong>not</strong> validated hiring predictors, IQ/skill certifications, or official
          seniority labels.
        </p>
      </LegalSection>

      <LegalSection id="invisible-work" title="2. Private & Offline Work Is Invisible">
        <p>
          A large share of real-world engineering happens in private company repositories,
          internal monorepos, design docs, incident reviews, mentoring, and pair programming. A
          low or <code className="font-mono">INSUFFICIENT_PUBLIC_DATA</code> score only means
          limited observable public evidence exists - never that a developer lacks skill or
          experience.
        </p>
      </LegalSection>

      <LegalSection id="ai-caveats" title="3. AI-Assisted Summaries & Limitations">
        <p>
          When Gemini is available, qualitative summaries, flagship metadata, and repository
          critiques are generated from factual inspection outputs and README excerpts. While we
          enforce strict grounding prompts and keep numeric profile scores deterministic, large
          language models can occasionally misinterpret context, miss nuance, or produce
          imperfect wording. Always verify linked GitHub artifacts directly.
        </p>
      </LegalSection>

      <LegalSection id="domain-fairness" title="4. Domain Fairness & Score Adjustments">
        <p>
          Projects vary widely across Full-Stack, Backend, Data Analytics / BI, ML / AI, CLI,
          Libraries, and Infrastructure. We apply domain-fair category budgets (e.g., Data/ML
          weighting for analytics repositories), and any optional AI qualitative adjustment on
          individual Repo Health Scores is strictly bounded to <strong>±5 points</strong>.
        </p>
      </LegalSection>

      <LegalSection id="non-affiliation" title="5. Non-Affiliation">
        <p>
          {SITE_NAME} is an independent project and is not affiliated with, endorsed by, or
          sponsored by GitHub Inc., Microsoft Corporation, Google LLC, or Cloudflare Inc.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
