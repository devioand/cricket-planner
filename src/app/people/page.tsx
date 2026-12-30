import { FacesProvider } from "@/components/people/faces";
import { PeopleView } from "@/components/people/people-view";
import { loadPeople, playerRef } from "@/lib/group";
import { getInviteToken, listMemberships } from "@/lib/repositories/claim-repository";
import { listFaces } from "@/lib/repositories/names";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string | string[] }>;
}) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const [memberships, own] = await Promise.all([listMemberships(user.id), loadPeople(user.id)]);
  // Games kept by friends, open to everyone who claimed their name in them.
  const friends = memberships.filter((m) => m.ownerId !== user.id);
  const chosen =
    friends.find((m) => m.personId === params.with) ??
    (own.length || params.with ? undefined : friends[0]);
  const ownerId = chosen?.ownerId ?? user.id;
  const [people, faces, token] = await Promise.all([
    chosen ? loadPeople(ownerId) : own,
    listFaces(ownerId),
    chosen || !own.length ? null : getInviteToken(user.id),
  ]);

  return (
    <FacesProvider faces={faces.map(({ key, name, photo }) => ({ key, name, photo }))}>
      <PeopleView
        key={ownerId}
        people={people}
        claimed={Object.fromEntries(faces.flatMap((f) => (f.claimedBy ? [[f.key, f.claimedBy === user.id ? "me" : "friend"] as const] : [])))}
        invite={token ? { path: `/join/${token}`, refs: Object.fromEntries(own.map((p) => [p.key, playerRef(user.id, p.name)])) } : null}
        groups={
          friends.length
            ? [
                { label: "Yours", href: "/people?with=me", active: !chosen },
                ...friends.map((m) => ({ label: m.ownerName, href: `/people?with=${m.personId}`, active: m === chosen })),
              ]
            : []
        }
      />
    </FacesProvider>
  );
}
