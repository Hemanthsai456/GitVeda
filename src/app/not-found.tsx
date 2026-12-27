import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800/70 text-zinc-400">
          <SearchX className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-white">Page Not Found</h1>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          That GitHub username or section URL doesn&apos;t look valid. Check the URL or search
          for a valid public GitHub profile from the home page.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
