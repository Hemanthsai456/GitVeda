import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { LEGAL_EFFECTIVE_DATE, SITE_OWNER } from "@/lib/site-config";

interface LegalPageShellProps {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  badge,
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-emerald-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>

        <header className="mt-5 border-b border-zinc-800/80 pb-6">
          <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            {badge}
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{subtitle}</p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            Effective Date: {LEGAL_EFFECTIVE_DATE} · Operator: {SITE_OWNER}
          </p>
        </header>

        <article className="mt-8 space-y-8 text-sm leading-relaxed text-zinc-300">
          {children}
        </article>
      </main>
    </div>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="space-y-3 scroll-mt-24">
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <div className="space-y-2.5 text-[13px] leading-relaxed text-zinc-300">
        {children}
      </div>
    </section>
  );
}
