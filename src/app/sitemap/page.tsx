import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";
import { GITHUB_REPO_URL, PORTFOLIO_URL, SITE_NAME, SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Sitemap | ${SITE_NAME}`,
  description: `Complete directory of pages, profile routes, legal documents, and XML sitemap for ${SITE_NAME}.`,
};

const SITEMAP_GROUPS = [
  {
    title: "Core Pages",
    links: [
      { href: "/", label: "Home & Profile Search", desc: "Analyze any public GitHub profile." },
      { href: "/u/Hemanthsai456", label: "Sample Profile Overview", desc: "Example 1000-pt Recruiter-Signal Index report." },
      { href: "/u/Hemanthsai456/repos", label: "Sample Repositories Tab", desc: "Flagship ranking, Hygiene Summary, export & filters." },
      { href: "/u/shadcn", label: "Try @shadcn", desc: "Example open-source maintainer profile." },
    ],
  },
  {
    title: "Dynamic Profile Routes",
    links: [
      { href: "/u/octocat", label: "/u/[username]", desc: "Overview, 1000-pt RSI score, 4 pillars & PDF export." },
      { href: "/u/octocat/repos", label: "/u/[username]/repos", desc: "All repositories, Health Score sort, Markdown/CSV export." },
      { href: "/u/octocat/repos/Hello-World", label: "/u/[username]/repos/[repo]", desc: "Full-screen single-repository audit page." },
      { href: "/u/octocat/brand", label: "/u/[username]/brand", desc: "Brand Studio (in development)." },
      { href: "/u/octocat/roadmap", label: "/u/[username]/roadmap", desc: "Roadmap & Project Ideas (in development)." },
    ],
  },
  {
    title: "Legal, Transparency & Policies",
    links: [
      { href: "/privacy", label: "Privacy Policy", desc: "Data processing, OAuth scope, keys, caching & user rights." },
      { href: "/terms", label: "Terms & Conditions", desc: "Acceptable use, IP notice, liability & governing law." },
      { href: "/cookies", label: "Cookie & Storage Policy", desc: "Complete live inventory of cookies & browser storage." },
      { href: "/disclaimer", label: "Scoring & AI Disclaimer", desc: "Research basis, private-work limits & AI caveats." },
    ],
  },
];

export default function HtmlSitemapPage() {
  return (
    <LegalPageShell
      badge="Sitemap"
      title="Site Directory & Sitemap"
      subtitle={`Human-readable directory of all routes in ${SITE_NAME}. Machine-readable XML sitemap is available at ${SITE_URL}/sitemap.xml.`}
    >
      {SITEMAP_GROUPS.map((group) => (
        <LegalSection key={group.title} title={group.title}>
          <ul className="divide-y divide-zinc-800/70 border-y border-zinc-800/70">
            {group.links.map((item) => (
              <li
                key={item.href + item.label}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <Link
                  href={item.href}
                  className="font-mono text-xs font-semibold text-emerald-400 hover:underline"
                >
                  {item.label}
                </Link>
                <span className="text-xs text-zinc-400">{item.desc}</span>
              </li>
            ))}
          </ul>
        </LegalSection>
      ))}

      <LegalSection title="External & Machine-Readable Links">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <a href="/sitemap.xml" className="text-emerald-400 underline underline-offset-2">
              XML Sitemap (/sitemap.xml)
            </a>
          </li>
          <li>
            <a href="/robots.txt" className="text-emerald-400 underline underline-offset-2">
              Robots Policy (/robots.txt)
            </a>
          </li>
          <li>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline underline-offset-2"
            >
              GitHub Repository
            </a>
          </li>
          <li>
            <a
              href={PORTFOLIO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline underline-offset-2"
            >
              Creator Portfolio
            </a>
          </li>
        </ul>
      </LegalSection>
    </LegalPageShell>
  );
}
