import { redirect } from "next/navigation";
import { normalizeTab, profilePath, validateRouteUsername } from "@/lib/routes";

interface LegacyDashboardProps {
  searchParams: Promise<{ user?: string; tab?: string }>;
}

// Safely redirect legacy /dashboard?user=...&tab=... links to clean /m/{username}/{tab} routes.
export default async function LegacyDashboardRedirect({
  searchParams,
}: LegacyDashboardProps) {
  const sp = await searchParams;
  const username = validateRouteUsername(sp.user);
  if (!username) {
    redirect("/");
  }
  const tab = normalizeTab(sp.tab) ?? "overview";
  redirect(profilePath(username, tab));
}
