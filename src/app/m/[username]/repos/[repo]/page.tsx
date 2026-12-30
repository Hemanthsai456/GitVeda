import { notFound } from "next/navigation";
import { validateRouteRepoName, validateRouteUsername } from "@/lib/routes";
import { RepoAuditView } from "@/components/RepoAuditView";

interface PageProps {
  params: Promise<{ username: string; repo: string }>;
}

export default async function RepoAuditPage({ params }: PageProps) {
  const { username: rawUser, repo: rawRepo } = await params;
  const username = validateRouteUsername(rawUser);
  const repo = validateRouteRepoName(rawRepo);

  if (!username || !repo) {
    notFound();
  }

  return <RepoAuditView username={username} repoName={repo} />;
}
