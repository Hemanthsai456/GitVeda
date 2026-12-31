"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getActiveProfile, setActiveRepo, setActiveUsername } from "@/lib/active-profile";
import { REPO_AUDIT_PATH, TAB_PATHS } from "@/lib/routes";
import { ProfileDashboard } from "@/components/ProfileDashboard";
import { RepoAuditView } from "@/components/RepoAuditView";
import { Navbar, type NavTabId } from "@/components/Navbar";

export function ActiveTabPage({ tab }: { tab: NavTabId }) {
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);

  useLayoutEffect(() => {
    const active = getActiveProfile();
    if (!active?.username) {
      router.replace("/");
      return;
    }
    setUsername(active.username);
  }, [router]);

  if (!username) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar activeTab={tab} />
      </div>
    );
  }
  return (
    <ProfileDashboard
      username={username}
      initialTab={tab}
      onUsernameChange={setUsername}
    />
  );
}

export function ActiveRepoAuditPage() {
  const router = useRouter();
  const [selection, setSelection] = useState<{ username: string; repoName: string } | null>(
    null,
  );

  useLayoutEffect(() => {
    const active = getActiveProfile();
    if (!active?.username) {
      router.replace("/");
      return;
    }
    if (!active.repoName) {
      router.replace(TAB_PATHS.repos);
      return;
    }
    setSelection({ username: active.username, repoName: active.repoName });
  }, [router]);

  if (!selection) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar activeTab="repos" />
      </div>
    );
  }
  return <RepoAuditView username={selection.username} repoName={selection.repoName} />;
}

export function LegacyProfileHandoff({
  username,
  tab = "overview",
  repoName,
}: {
  username: string;
  tab?: NavTabId;
  repoName?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    if (repoName) {
      setActiveRepo(username, repoName);
      router.replace(REPO_AUDIT_PATH);
    } else {
      setActiveUsername(username);
      router.replace(TAB_PATHS[tab] ?? "/overview");
    }
  }, [username, tab, repoName, router]);

  return null;
}
