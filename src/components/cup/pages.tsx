// The server side of Hold the Cup and Settle the Score. Both games are the same
// three pages, so each route only says which game it is.

import { notFound, redirect } from "next/navigation";
import { LiveTournamentProvider } from "@/contexts/tournament-context/live-provider";
import { GAMES, matchGameHref, matchGameOf, type MatchGame } from "@/lib/games";
import { listRegulars } from "@/lib/repositories/regulars";
import {
  getGameForm,
  getTournament,
  listPlayedGames,
  listTournaments,
} from "@/lib/repositories/tournament-repository";
import { requireUser } from "@/lib/session";
import { membersOf } from "@/lib/teams";
import { GameHub } from "./game-hub";
import { GameRoom } from "./game-room";
import { GameSetup } from "./game-setup";

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function HubPage({ kind }: { kind: MatchGame }) {
  const user = await requireUser();
  const [all, played] = await Promise.all([listTournaments(user.id), listPlayedGames(user.id)]);
  return (
    <GameHub
      kind={kind}
      open={all.filter((t) => t.status !== "completed" && matchGameOf(t.algorithm) === kind)}
      played={played.filter((g) => g.kind === kind)}
    />
  );
}

export async function SetupPage({
  kind,
  searchParams,
}: {
  kind: MatchGame;
  searchParams: Promise<{ again?: string }>;
}) {
  const user = await requireUser();
  const { again } = await searchParams;
  const [regulars, all, old] = await Promise.all([
    listRegulars(user.id, kind, 24),
    listTournaments(user.id),
    again && isId(again) ? getTournament(user.id, again) : null,
  ]);
  // Start from the rules of the last game: a group mostly plays the same way.
  const last = old?.state ?? all.find((t) => matchGameOf(t.algorithm) === kind);
  return (
    <GameSetup
      kind={kind}
      regulars={regulars}
      defaults={{
        overs: last?.maxOvers ?? 3,
        wickets: last?.maxWickets ?? 3,
        sides: old?.state.teams.map((t) => membersOf(t, old.state.members)),
      }}
    />
  );
}

export async function RoomPage({
  kind,
  params,
}: {
  kind: MatchGame;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  if (!isId(id)) notFound();
  const [record, form] = await Promise.all([getTournament(user.id, id), getGameForm(user.id, id)]);
  if (!record) notFound();
  const home = matchGameHref(record.state.algorithm, id);
  if (!home.startsWith(`${GAMES[kind].path}/`)) redirect(home);
  return (
    <LiveTournamentProvider
      key={`${id}-${record.status}`}
      init={{ id, name: record.name, status: record.status, state: record.state }}
    >
      <GameRoom formData={form} />
    </LiveTournamentProvider>
  );
}
