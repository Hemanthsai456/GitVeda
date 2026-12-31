import { notFound } from "next/navigation";
import { validateRouteUsername } from "@/lib/routes";
import { LegacyProfileHandoff } from "@/components/ActiveProfilePage";

export default async function LegacyUserOverviewPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const safe = validateRouteUsername(username);
  if (!safe) notFound();
  return <LegacyProfileHandoff username={safe} tab="overview" />;
}
