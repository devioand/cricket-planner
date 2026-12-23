"use client";

// A cup or a series from its first match to its champion. Everything is one
// page, so moving between the schedule and a match never needs a signal.

import { Box, chakra, Grid, HStack, Input, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { LuCloudOff, LuPlay, LuShare2 } from "react-icons/lu";
import { deleteGameAction } from "@/app/cup/actions";
import {
  BigTitle,
  BusyLabel,
  DeleteGame,
  HomeButton,
  PrimaryButton,
  Section,
} from "@/components/quick-game/kit";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
} from "@/components/hold-the-crease/crease-theme";
import { FixtureShareDialog } from "@/components/tournaments/fixture-share-dialog";
import { GameLoading } from "@/components/quick-game/loading";
import { StatsView } from "@/components/tournaments/stats-view";
import { getSeriesWins } from "@/contexts/tournament-context/algorithms/series";
import { getTournamentWinner } from "@/contexts/tournament-context/engine";
import { useLiveTournament } from "@/contexts/tournament-context/live-provider";
import type { Match, TournamentState } from "@/contexts/tournament-context/types";
import {
  currentMatch,
  matchName,
  nextMatch,
  orderedMatches,
  resultLine,
  scoreText,
  sideText,
} from "@/lib/cup/match-day";
import { fromLocalInput, toLocalInput, whenText } from "@/lib/cup/when";
import { GAMES, matchGameOf } from "@/lib/games";
import type { FormData } from "@/lib/predictions";
import { teamLabel } from "@/lib/teams";
import { ChampionScreen } from "./champion-screen";
import { MatchScreen, Quiet, TextButton } from "./match-screen";
import { FixResult, Schedule } from "./schedule";
import { PointsTable } from "./table";
import { useSaveGame } from "./use-save-game";

const Btn = chakra("button");

type View =
  | { at: "home" }
  | { at: "champion" }
  | { at: "match"; id: string }
  | { at: "result"; id: string };

export function GameRoom({ formData }: { formData: FormData }) {
  const { state, store, readOnly, hydrating, isDirty } = useLiveTournament();
  const { save, finish, saving } = useSaveGame();
  const [chosen, setView] = useState<View | null>(null);
  if (hydrating) return <GameLoading />;

  const winner = getTournamentWinner(state);
  // Opening the game goes straight to what matters: the match being played.
  const live = readOnly ? null : currentMatch(state);
  const view: View =
    chosen ??
    (live ? { at: "match", id: live.id } : winner ? { at: "champion" } : { at: "home" });

  const go = (next: View) => {
    setView(next);
    window.scrollTo(0, 0);
  };
  const reopen = (id: string) => {
    store.reopenMatch(id);
    void save();
    go({ at: "match", id });
  };

  if (view.at === "champion" && winner)
    return (
      <ChampionScreen
        id={store.id}
        name={store.name}
        state={state}
        winner={winner}
        readOnly={readOnly}
        onSave={finish}
        onReopen={reopen}
        onDetails={() => go({ at: "home" })}
      />
    );

  const match =
    view.at === "match" || view.at === "result"
      ? state.matches.find((m) => m.id === view.id)
      : undefined;

  if (match && view.at === "match" && !readOnly)
    return (
      <MatchScreen
        key={match.id}
        state={state}
        match={match}
        store={store}
        formData={formData}
        onExit={() => go({ at: "home" })}
        onFinished={() => {
          void save();
          const done = getTournamentWinner(store.getSnapshot().state) !== null;
          go(done ? { at: "champion" } : { at: "result", id: match.id });
        }}
      />
    );

  if (match && view.at === "result")
    return (
      <ResultScreen
        state={state}
        match={match}
        onNext={(id) => go({ at: "match", id })}
        onHome={() => go({ at: "home" })}
        onReopen={() => reopen(match.id)}
      />
    );

  return (
    <RoomHome
      state={state}
      id={store.id}
      name={store.name}
      readOnly={readOnly}
      unsaved={isDirty && !readOnly}
      saving={saving}
      formData={formData}
      winner={winner}
      onSave={save}
      onSchedule={(iso) => {
        store.setSchedule(iso, undefined);
        void save();
      }}
      onDeleted={() => store.clear()}
      onChampion={() => go({ at: "champion" })}
      onPlay={(id) => go({ at: "match", id })}
      onReopen={reopen}
    />
  );
}

// ── Between matches ──────────────────────────────────────────────────────────

function ResultScreen({
  state,
  match,
  onNext,
  onHome,
  onReopen,
}: {
  state: TournamentState;
  match: Match;
  onNext: (matchId: string) => void;
  onHome: () => void;
  onReopen: () => void;
}) {
  const next = nextMatch(state);
  const isSeries = state.algorithm === "series";
  return (
    <CreaseScreen>
      <HStack justify="center" minH="44px">
        <Eyebrow>{matchName(state, match)}</Eyebrow>
      </HStack>
      <VStack align="stretch" gap={6} py={6}>
        <VStack gap={2} textAlign="center">
          <BigTitle size="40px">{resultLine(match)}</BigTitle>
          {!match.result?.isNoResult && (
            <Text fontSize="17px" color={C.textSoft}>
              {teamLabel(match.team1)} {scoreText(match.result?.team1Innings)}, {teamLabel(match.team2)}{" "}
              {scoreText(match.result?.team2Innings)}
            </Text>
          )}
        </VStack>
        {isSeries ? (
          <SeriesScore state={state} />
        ) : (
          !match.isPlayoff && (
            <Section title="The table now">
              <PointsTable state={state} limit={5} />
            </Section>
          )
        )}
        <FixResult state={state} match={match} onReopen={onReopen} />
      </VStack>
      <CreaseFooter>
        <VStack align="stretch" gap={1.5}>
          {next && (
            <>
              <Text textAlign="center" fontSize="15px" color={C.textSoft} lineClamp={2}>
                {matchName(state, next)}: {sideText(state, next, 1)} v {sideText(state, next, 2)}
              </Text>
              <PrimaryButton onClick={() => onNext(next.id)}>
                <LuPlay size={20} /> Next match
              </PrimaryButton>
            </>
          )}
          <TextButton onClick={onHome}>All matches</TextButton>
        </VStack>
      </CreaseFooter>
    </CreaseScreen>
  );
}

function SeriesScore({ state }: { state: TournamentState }) {
  const teams = state.teams as [string, string];
  const wins = getSeriesWins(state.matches, teams);
  return (
    <Grid templateColumns="1fr auto 1fr" gap={3} alignItems="center" p={5} borderRadius="22px" bg={C.surface} textAlign="center">
      <Text fontSize="17px" fontWeight="500">{teamLabel(teams[0])}</Text>
      <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="52px" lineHeight="1" letterSpacing="-0.03em">
        {wins[teams[0]]}–{wins[teams[1]]}
      </Text>
      <Text fontSize="17px" fontWeight="500">{teamLabel(teams[1])}</Text>
    </Grid>
  );
}

// ── The game's own page ──────────────────────────────────────────────────────

type Tab = "matches" | "table" | "stats";

function RoomHome({
  state,
  id,
  name,
  readOnly,
  unsaved,
  saving,
  formData,
  winner,
  onSave,
  onSchedule,
  onDeleted,
  onChampion,
  onPlay,
  onReopen,
}: {
  state: TournamentState;
  id: string;
  name: string;
  readOnly: boolean;
  unsaved: boolean;
  saving: boolean;
  formData: FormData;
  winner: string | null;
  onSave: () => Promise<boolean>;
  onSchedule: (iso: string | undefined) => void;
  onDeleted: () => void;
  onChampion: () => void;
  onPlay: (matchId: string) => void;
  onReopen: (matchId: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("matches");
  const [sharing, setSharing] = useState(false);
  const kind = matchGameOf(state.algorithm);
  const isSeries = kind === "score";
  const matches = orderedMatches(state);
  const done = matches.filter((m) => m.status === "completed").length;
  const next = readOnly ? null : nextMatch(state);
  const hasTable = !isSeries && matches.some((m) => !m.isPlayoff);
  const tabs: { id: Tab; label: string }[] = [
    { id: "matches", label: "Matches" },
    ...(hasTable ? [{ id: "table" as const, label: "Table" }] : []),
    { id: "stats", label: "Stats" },
  ];
  const untouched = done === 0 && !currentMatch(state) && !readOnly;

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href={GAMES[kind].path} label={`${GAMES[kind].name} home`} />
        {unsaved ? (
          <Btn type="button" onClick={() => void onSave()} disabled={saving} h="44px" display="flex" alignItems="center" gap={2} fontSize="14px" color={C.textSoft} cursor="pointer">
            {saving ? (
              <BusyLabel size={16}>Saving</BusyLabel>
            ) : (
              <>
                <LuCloudOff size={16} />
                On this phone. Tap to save
              </>
            )}
          </Btn>
        ) : (
          <Eyebrow>{GAMES[kind].name}</Eyebrow>
        )}
      </HStack>

      <VStack align="stretch" gap={5} pt={3} pb={8}>
        <Box>
          <BigTitle size={name.length > 16 ? "30px" : "38px"}>{name}</BigTitle>
          <Text mt={1.5} fontSize="15px" color={C.textMuted}>
            {matches.length === 0
              ? "No matches"
              : untouched && state.scheduledStart
                ? whenText(state.scheduledStart)
                : `${done} of ${matches.length} matches played`}
          </Text>
          {matches.length > 0 && (
            <Box mt={3} h="6px" borderRadius="full" bg={C.surface} overflow="hidden" aria-hidden="true">
              <Box h="full" borderRadius="full" bg={C.gold} w={`${(done / matches.length) * 100}%`} transition="width 0.4s" />
            </Box>
          )}
        </Box>

        {isSeries && matches.length > 0 && <SeriesScore state={state} />}

        {!state.isGenerated ? (
          <Text fontSize="16px" color={C.textSoft}>
            This game was started but never set up. Delete it and start a new one.
          </Text>
        ) : (
          <>
            <Grid templateColumns={`repeat(${tabs.length}, minmax(0, 1fr))`} gap={1.5} p={1} borderRadius="14px" bg={C.surface} role="tablist">
              {tabs.map((t) => (
                <Btn
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  h="44px"
                  borderRadius="10px"
                  bg={tab === t.id ? C.gold : "transparent"}
                  color={tab === t.id ? C.ground : C.textSoft}
                  fontWeight="600"
                  fontSize="15px"
                  cursor="pointer"
                >
                  {t.label}
                </Btn>
              ))}
            </Grid>
            {tab === "matches" && <Schedule state={state} readOnly={readOnly} onPlay={onPlay} onReopen={onReopen} />}
            {tab === "table" && <PointsTable state={state} />}
            {tab === "stats" && <StatsView />}
          </>
        )}

        {tab === "matches" && (
          <VStack align="stretch" gap={2} pt={2}>
            {untouched && state.isGenerated && (
              <Box as="label" display="block" px={4} py={3} borderRadius="16px" bg={C.surface}>
                <Text fontSize="14px" color={C.textMuted}>
                  Playing on
                </Text>
                <Input
                  type="datetime-local"
                  variant="flushed"
                  border="none"
                  h="40px"
                  fontSize="16px"
                  value={toLocalInput(state.scheduledStart)}
                  onChange={(e) => onSchedule(fromLocalInput(e.target.value))}
                />
              </Box>
            )}
            {state.isGenerated && !winner && (
              <Quiet onClick={() => setSharing(true)}>
                <LuShare2 size={18} /> Share the matches
              </Quiet>
            )}
            <Box textAlign="center">
              <DeleteGame remove={() => deleteGameAction(id)} onDeleted={onDeleted} homeHref={GAMES[kind].path} />
            </Box>
          </VStack>
        )}
      </VStack>

      {(next || winner) && (
        <CreaseFooter>
          {winner ? (
            <PrimaryButton onClick={onChampion}>See the champion</PrimaryButton>
          ) : (
            next && (
              <PrimaryButton onClick={() => onPlay(next.id)}>
                <LuPlay size={20} />
                {next.status === "in-progress" ? "Back to the match" : done === 0 ? "Start the first match" : "Next match"}
              </PrimaryButton>
            )
          )}
        </CreaseFooter>
      )}
      {sharing && (
        <FixtureShareDialog open onClose={() => setSharing(false)} name={name} state={state} formData={formData} />
      )}
    </CreaseScreen>
  );
}
