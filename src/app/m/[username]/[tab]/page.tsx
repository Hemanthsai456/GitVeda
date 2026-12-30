import { notFound, redirect } from "next/navigation";
import { normalizeTab, profilePath, validateRouteUsername } from "@/lib/routes";
import { ProfileDashboard } from "@/components/ProfileDashboard";

interface PageProps {
  params: Promise<{ username: string; tab: string }>;
}

export default async function UserProfileTabPage({ params }: PageProps) {
  const { username: rawUsername, tab: rawTab } = await params;
  const username = validateRouteUsername(rawUsername);
  if (!username) {
    notFound();
  }

  const tab = normalizeTab(rawTab);
  if (!tab) {
    notFound();
  }

  // Keep /u/{username} canonical for the default overview tab.
  if (tab === "overview") {
    redirect(profilePath(username, "overview"));
  }

  return <ProfileDashboard username={username} initialTab={tab} />;
}
