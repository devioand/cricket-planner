import type { Metadata } from "next";
import { InviteGone, JoinFlow } from "@/components/people/join-flow";
import { BRAND } from "@/lib/brand";
import { loadGroup } from "@/lib/group";
import { findInvite } from "@/lib/repositories/claim-repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ p?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invite = await findInvite((await params).token);
  const title = invite ? `Your games with ${invite.ownerName}` : BRAND.name;
  const description = "Tap your name to get your games, titles and records.";
  return {
    title,
    description,
    robots: { index: false },
    openGraph: { title, description, siteName: BRAND.name, images: ["/icons/icon-512.png"] },
  };
}

export default async function JoinPage({ params, searchParams }: Props) {
  const [{ token }, { p }, session] = await Promise.all([params, searchParams, getSession()]);
  const invite = await findInvite(token);
  if (!invite) return <InviteGone />;
  const me = session?.user;
  const players = await loadGroup(invite.ownerId);

  return (
    <JoinFlow
      token={token}
      owner={invite.ownerName}
      isOwner={me?.id === invite.ownerId}
      me={me ? { name: me.name, photo: me.image ?? null } : null}
      mine={(me && players.find((x) => x.claimedBy === me.id)?.name) ?? null}
      invited={typeof p === "string" ? p : null}
      players={players
        .filter((x) => !x.claimedBy)
        .map(({ ref, name, played, titles }) => ({ ref, name, played, titles }))}
    />
  );
}
