import { notFound } from "next/navigation";
import { validateRouteRepoName, validateRouteUsername } from "@/lib/routes";
import { LegacyProfileHandoff } from "@/components/ActiveProfilePage";

export default async function LegacyUserRepoAuditPage({
  params,
}: {
  params: Promise<{ username: string; repo: string }>;
}) {
  const { username, repo } = await params;
  const safeUser = validateRouteUsername(username);
  const safeRepo = validateRouteRepoName(repo);
  if (!safeUser || !safeRepo) notFound();
  return <LegacyProfileHandoff username={safeUser} repoName={safeRepo} />;
}
