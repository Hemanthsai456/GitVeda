import { notFound } from "next/navigation";
import { normalizeTab, validateRouteUsername } from "@/lib/routes";
import { LegacyProfileHandoff } from "@/components/ActiveProfilePage";

export default async function LegacyUserTabPage({
  params,
}: {
  params: Promise<{ username: string; tab: string }>;
}) {
  const { username, tab } = await params;
  const safe = validateRouteUsername(username);
  if (!safe) notFound();
  const safeTab = normalizeTab(tab);
  if (!safeTab) notFound();
  return <LegacyProfileHandoff username={safe} tab={safeTab} />;
}
