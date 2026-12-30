import { GamesHome } from "@/components/games/games-home";
import { championOf } from "@/lib/hold-the-belt/records";
import { formatClock } from "@/lib/hold-the-crease/engine";
import { deriveRecords } from "@/lib/hold-the-crease/records";
import { finishedGames } from "@/lib/people";
import { listBeltGames } from "@/lib/repositories/belt-repository";
import { listCreaseGames } from "@/lib/repositories/crease-repository";
import { listMemberships } from "@/lib/repositories/claim-repository";
import { listPlayedGames, listTournaments } from "@/lib/repositories/tournament-repository";
import { requireUser } from "@/lib/session";
import { joinNames } from "@/lib/teams";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  const [tournaments, played, crease, belts, memberships] = await Promise.all([
    listTournaments(user.id),
    listPlayedGames(user.id),
    listCreaseGames(user.id),
    listBeltGames(user.id),
    listMemberships(user.id),
  ]);
  const finished = finishedGames(played, crease, belts);
  const holder = (game: "cup" | "score") => {
    const last = finished.find((g) => g.game === game);
    return last && joinNames(last.winners);
  };
  const stay = deriveRecords(crease).longestStay;
  const belt = belts.find((b) => championOf(b));

  return (
    <GamesHome
      open={tournaments.filter((t) => t.status !== "completed")}
      isNew={!tournaments.length && !finished.length && !memberships.length}
      wins={finished.slice(0, 3)}
      holders={{
        cup: holder("cup") && `Held by ${holder("cup")}`,
        score: holder("score") && `Last won by ${holder("score")}`,
        crease: stay ? `${stay.player}, ${formatClock(stay.value)} to beat` : undefined,
        belt: belt && `Held by ${championOf(belt)}`,
      }}
    />
  );
}
