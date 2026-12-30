import { ProfileView, type GroupRecord } from "@/components/people/profile-view";
import { loadPeople } from "@/lib/group";
import { playerKey } from "@/lib/hold-the-crease/records";
import { getInviteToken, listMemberships } from "@/lib/repositories/claim-repository";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser({ fresh: true });
  const memberships = await listMemberships(user.id);
  const [groups, own] = await Promise.all([
    Promise.all(
      memberships.map(async (m): Promise<GroupRecord> => {
        const me = (await loadPeople(m.ownerId)).find((p) => p.key === playerKey(m.name));
        return {
          id: m.personId,
          owner: m.ownerId === user.id ? null : m.ownerName,
          name: m.name,
          played: me?.played ?? 0,
          titles: me?.titles ?? 0,
        };
      }),
    ),
    // Someone who keeps score but hasn't said which player they are.
    memberships.some((m) => m.ownerId === user.id) ? [] : loadPeople(user.id),
  ]);
  return (
    <ProfileView
      user={{ name: user.name, email: user.email, photo: user.image ?? null }}
      groups={groups}
      claimOwn={own.length ? `/join/${await getInviteToken(user.id)}` : null}
    />
  );
}
