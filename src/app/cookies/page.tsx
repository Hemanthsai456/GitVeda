import type { Metadata } from "next";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";
import { CookieSettingsButton } from "@/components/CookieSettingsButton";
import { COOKIE_INVENTORY } from "@/lib/cookie-consent";
import { SITE_NAME } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Cookie Policy | ${SITE_NAME}`,
  description:
    "Complete inventory of essential cookies, preference storage, and caching used by GitVeda.",
};

export default function CookiesPage() {
  return (
    <LegalPageShell
      badge="Cookie Policy"
      title="Cookie & Browser Storage Policy"
      subtitle="Transparent list of every cookie and browser storage key used by GitVeda, its purpose, category, and retention period."
    >
      <LegalSection id="overview" title="1. How We Use Cookies">
        <p>
          {SITE_NAME} uses minimal, first-party cookies and browser storage to operate core
          features safely. We do <strong>not</strong> use advertising pixels, cross-site tracking
          cookies, or third-party analytics trackers.
        </p>
        <div className="pt-2">
          <CookieSettingsButton />
        </div>
      </LegalSection>

      <LegalSection id="categories" title="2. Cookie Categories">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Essential (Required):</strong> Needed for GitHub OAuth sign-in, CSRF state
            protection, guest search allowance tracking, and saving your cookie consent choice.
          </li>
          <li>
            <strong>Preferences (Optional):</strong> Saves your Light/Dark/System theme and
            optional personal API keys kept strictly inside your browser tab session.
          </li>
          <li>
            <strong>Performance &amp; Caching (Optional):</strong> Caches analyzed reports for 15
            minutes in your tab so navigating between Overview, Repositories, and Repo Audit pages
            feels instant.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="inventory" title="3. Complete Inventory">
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-900/80 text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Storage</th>
                <th className="px-4 py-3 font-semibold">Duration</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {COOKIE_INVENTORY.map((item) => (
                <tr key={item.name} className="align-top">
                  <td className="px-4 py-3 font-mono font-semibold text-zinc-200">
                    {item.name}
                  </td>
                  <td className="px-4 py-3 capitalize text-zinc-300">{item.category}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                    {item.storage}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                    {item.duration}
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{item.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="rejecting" title="4. What Happens If You Reject All Cookies?">
        <p>
          If you choose <strong>Reject All</strong>, non-essential preference and cache storage
          are cleared immediately. Because core security and session features depend on essential
          cookies, GitHub Sign-In, guest search counting, theme persistence, and fast tab
          caching may not work properly until you re-enable Essential cookies.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
