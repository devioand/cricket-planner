import { PeopleView } from "@/components/people/people-view";
import { derivePeople } from "@/lib/people";
import { listBeltGames } from "@/lib/repositories/belt-repository";
import { listCreaseGames } from "@/lib/repositories/crease-repository";
import { listPlayedGames } from "@/lib/repositories/tournament-repository";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const user = await requireUser();
  const [played, crease, belts] = await Promise.all([
    listPlayedGames(user.id),
    listCreaseGames(user.id),
    listBeltGames(user.id),
  ]);
  return <PeopleView people={derivePeople(played, crease, belts)} />;
}
