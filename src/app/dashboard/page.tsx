import { redirect } from "next/navigation";
import { normalizeTab, validateRouteUsername } from "@/lib/routes";
import { LegacyProfileHandoff } from "@/components/ActiveProfilePage";

// Safely redirect legacy /dashboard?user=...&tab=... links into page-only routes
// while stripping usernames from the browser URL bar.
export default async function LegacyDashboardRedirect({
  searchParams,
}: {
  searchParams: Promise<{ user?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const username = validateRouteUsername(params.user);
  if (!username) {
    redirect("/");
  }
  const tab = normalizeTab(params.tab) ?? "overview";
  return <LegacyProfileHandoff username={username} tab={tab} />;
}
