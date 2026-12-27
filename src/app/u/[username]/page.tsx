import { notFound } from "next/navigation";
import { validateRouteUsername } from "@/lib/routes";
import { ProfileDashboard } from "@/components/ProfileDashboard";

interface PageProps {
  params: Promise<{ username: string }>;
}

export default async function UserProfilePage({ params }: PageProps) {
  const { username: rawUsername } = await params;
  const username = validateRouteUsername(rawUsername);
  if (!username) {
    notFound();
  }

  return <ProfileDashboard username={username} initialTab="overview" />;
}
