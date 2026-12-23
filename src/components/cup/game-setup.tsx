"use client";

// Setting up Hold the Cup or Settle the Score: who, in what sides, the rules,
// then play now or later.

import { Box, chakra, Grid, HStack, Input, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { LuCalendar, LuPlay } from "react-icons/lu";
import { createGameAction } from "@/app/cup/actions";
import { toaster } from "@/components/ui/toaster";
import {
  BigTitle,
  PlayerPicker,
  PrimaryButton,
  SectionTitle,
  TopBar,
} from "@/components/quick-game/kit";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  HEADING_FONT,
} from "@/components/hold-the-crease/crease-theme";
import {
  type Assignment,
  buildTeams,
  pruneAssignment,
  TeamBuilder,
} from "@/components/tournaments/wizard/team-builder";
import {
  choiceToSelection,
  defaultPlayoffChoice,
  type PlayoffChoice,
  playoffChoices,
  PlayoffStep,
} from "@/components/tournaments/wizard/playoff-step";
import { TrophyDesigner } from "@/components/tournaments/wizard/trophy-designer";
import { TrophyBadge } from "@/components/trophies/trophy-badge";
import { gamesToWin } from "@/contexts/tournament-context/algorithms/series";
import type { PlayoffConfig, SeriesBestOf, TrophyConfig } from "@/contexts/tournament-context/types";
import { buildGame } from "@/lib/cup/build";
import { orderedMatches, sideText } from "@/lib/cup/match-day";
import { fromLocalInput } from "@/lib/cup/when";
import { GAMES, type MatchGame } from "@/lib/games";
import { Stepper } from "./score-form";

const Btn = chakra("button");

export interface SetupDefaults {
  overs: number;
  wickets: number;
  /** Filled in when playing an old game again. */
  sides?: string[][];
}

const LIMITS = { cup: { min: 3, max: 20 }, score: { min: 2, max: 8 } };
const SIZES = [
  { size: 1, label: "Solo" },
  { size: 2, label: "Pairs" },
  { size: 3, label: "Threes" },
] as const;
const FINAL_ONLY: PlayoffConfig = {
  qualifiers: 2,
  matches: [
    {
      id: "PO-001",
      label: "Final",
      round: 1,
      slot1: { kind: "seed", seed: 1 },
      slot2: { kind: "seed", seed: 2 },
      isFinal: true,
    },
  ],
};

type Step = "players" | "teams" | "rules" | "start";

export function GameSetup({
  kind,
  regulars,
  defaults,
}: {
  kind: MatchGame;
  regulars: string[];
  defaults: SetupDefaults;
}) {
  const game = GAMES[kind];
  const limits = LIMITS[kind];
  const old = defaults.sides;

  const [step, setStep] = useState<Step>("players");
  const [players, setPlayers] = useState<string[]>(old?.flat() ?? []);
  const [wanted, setWanted] = useState<number>(old ? Math.min(...old.map((s) => s.length)) : 1);
  const [extra, setExtra] = useState<"bigger" | "sitout">("bigger");
  const [assign, setAssign] = useState<Assignment>(() =>
    Object.fromEntries((old ?? []).flatMap((side, i) => side.map((p) => [p, i]))),
  );
  const [overs, setOvers] = useState(defaults.overs);
  const [wickets, setWickets] = useState(defaults.wickets);
  const [twice, setTwice] = useState(false);
  const [playoff, setPlayoff] = useState<PlayoffChoice | null>(null);
  const [custom, setCustom] = useState<PlayoffConfig>(FINAL_ONLY);
  const [bestOf, setBestOf] = useState<SeriesBestOf>(3);
  const [trophy, setTrophy] = useState<TrophyConfig>({ shape: "classic", metal: "gold" });
  const [changingTrophy, setChangingTrophy] = useState(false);
  const [name, setName] = useState("");
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [creating, startCreating] = useTransition();

  // A cup splits into sides of the size you pick; a series is always two sides.
  const fits = (size: number) => Math.floor(players.length / size) >= limits.min;
  const size =
    kind === "score"
      ? Math.max(1, Math.floor(players.length / 2))
      : fits(wanted)
        ? wanted
        : 1;
  const count = kind === "score" ? 2 : undefined;
  const built = buildTeams(players, size, extra, assign, count);
  const solo = size === 1 && (kind === "cup" || players.length === 2);
  const sides = solo ? players.map((p) => [p]) : built.members;
  const enough = players.length >= limits.min;

  const choice =
    playoff && playoffChoices(sides.length).includes(playoff)
      ? playoff
      : defaultPlayoffChoice(sides.length);
  const selection = choiceToSelection(choice, custom, sides.length);

  // Named after the day it is played.
  const day = (later && at ? new Date(at) : new Date()).toLocaleDateString(undefined, {
    weekday: "long",
  });
  const fallbackName = kind === "cup" ? `${day} Cup` : `${day} Series`;
  const state =
    step === "start"
      ? buildGame({
          kind, sides, overs, wickets, trophy, twice, bestOf,
          startsAt: later ? fromLocalInput(at) : undefined,
          playoffFormat: selection.format,
          playoffConfig: selection.config,
        })
      : null;

  const steps: Step[] = solo ? ["players", "rules", "start"] : ["players", "teams", "rules", "start"];
  const index = steps.indexOf(step);
  const go = (to: Step) => {
    setStep(to);
    window.scrollTo(0, 0);
  };
  const next = () => go(steps[index + 1]);
  const back = () => go(steps[index - 1]);

  // Stays busy until the new game is on screen.
  const create = () => {
    if (!state || creating) return;
    startCreating(async () => {
      try {
        await createGameAction(name.trim() || fallbackName, state, players);
      } catch (e) {
        unstable_rethrow(e); // the move to the new game arrives this way
        toaster.create({
          type: "error",
          title: "Couldn’t create the game. Check your signal and try again.",
        });
      }
    });
  };

  const top = (
    <TopBar
      {...(index === 0 ? { href: game.path } : { onBack: back })}
      label={game.name}
    />
  );

  if (step === "players")
    return (
      <CreaseScreen>
        {top}
        <VStack align="stretch" gap={7} pt={3} pb={6}>
          <BigTitle>Who’s playing?</BigTitle>
          <PlayerPicker
            players={players}
            onChange={(p) => {
              setPlayers(p);
              // The number of players decides the teams, so a change starts them over.
              setAssign((a) => (p.length === players.length ? pruneAssignment(a, p) : {}));
            }}
            regulars={regulars}
            max={limits.max}
            hint={
              enough
                ? undefined
                : kind === "cup"
                ? "At least 3. Two of you? Play Settle the Score."
                : "2 to 8 players, split into two sides."
            }
          />
          {kind === "cup" && enough && (
            <VStack align="stretch" gap={2.5}>
              <SectionTitle>Sides</SectionTitle>
              <Options
                label="Sides"
                value={size}
                onChange={(s) => {
                  setWanted(s);
                  setAssign({});
                }}
                options={SIZES.map((o) => ({ value: o.size, label: o.label, disabled: !fits(o.size) }))}
              />
              <Text fontSize="14px" color={C.textMuted}>
                {size === 1
                  ? `Everyone for themselves, ${players.length} players.`
                  : `${Math.floor(players.length / size)} teams. A win counts for everyone in the team.`}
                {!fits(2) && " Pairs need 6 players."}
                {fits(2) && !fits(3) && " Threes need 9 players."}
              </Text>
            </VStack>
          )}
        </VStack>
        <CreaseFooter>
          <PrimaryButton onClick={next} disabled={!enough}>
            {enough
              ? solo ? "Set the rules" : "Make the teams"
              : `Add ${limits.min - players.length} more`}
          </PrimaryButton>
        </CreaseFooter>
      </CreaseScreen>
    );

  if (step === "teams")
    return (
      <CreaseScreen>
        {top}
        <VStack align="stretch" gap={5} pt={3} pb={6}>
          <BigTitle>Make the teams</BigTitle>
          <TeamBuilder
            attendees={players}
            size={size}
            count={count}
            extraMode={extra}
            onExtraModeChange={(m) => {
              setExtra(m);
              setAssign({});
            }}
            assign={assign}
            onAssignChange={setAssign}
          />
        </VStack>
        <CreaseFooter>
          <PrimaryButton onClick={next} disabled={!built.complete}>
            {built.complete ? "Set the rules" : "Place every player"}
          </PrimaryButton>
        </CreaseFooter>
      </CreaseScreen>
    );

  if (step === "rules")
    return (
      <CreaseScreen>
        {top}
        <VStack align="stretch" gap={7} pt={3} pb={6}>
          <BigTitle>Set the rules</BigTitle>
          <VStack align="stretch" gap={2}>
            <Stepper label="Overs" hint="For each side" value={overs} text={String(overs)} min={1} max={50} onChange={setOvers} />
            <Stepper label="Wickets" hint="Before all out" value={wickets} text={String(wickets)} min={1} max={11} onChange={setWickets} />
          </VStack>
          {kind === "score" ? (
            <VStack align="stretch" gap={2.5}>
              <SectionTitle>Best of</SectionTitle>
              <Options
                label="Best of"
                value={bestOf}
                onChange={(v) => setBestOf(v as SeriesBestOf)}
                options={[3, 5, 7].map((v) => ({ value: v, label: String(v) }))}
              />
              <Text fontSize="14px" color={C.textMuted}>
                First to win {gamesToWin(bestOf)} games settles it.
              </Text>
            </VStack>
          ) : (
            <>
              <VStack align="stretch" gap={2.5}>
                <SectionTitle>Everyone plays each other</SectionTitle>
                <Options
                  label="Everyone plays each other"
                  value={twice ? 2 : 1}
                  onChange={(v) => setTwice(v === 2)}
                  options={[{ value: 1, label: "Once" }, { value: 2, label: "Twice" }]}
                />
                <Text fontSize="14px" color={C.textMuted}>
                  {(sides.length * (sides.length - 1) * (twice ? 2 : 1)) / 2} matches before the playoffs.
                </Text>
              </VStack>
              <VStack align="stretch" gap={2.5}>
                <SectionTitle>How it’s won</SectionTitle>
                <PlayoffStep
                  teamCount={sides.length}
                  choice={choice}
                  onChoice={setPlayoff}
                  customConfig={custom}
                  onCustomConfig={setCustom}
                />
              </VStack>
            </>
          )}
        </VStack>
        <CreaseFooter>
          <PrimaryButton onClick={next} disabled={kind === "cup" && !selection.valid}>
            See the matches
          </PrimaryButton>
        </CreaseFooter>
      </CreaseScreen>
    );

  const matches = state ? orderedMatches(state) : [];
  return (
    <CreaseScreen>
      {top}
      <VStack align="stretch" gap={7} pt={3} pb={6}>
        <BigTitle>Ready to go</BigTitle>
        <VStack align="stretch" gap={2.5}>
          <SectionTitle>Name</SectionTitle>
          <Field>
            <Input
              aria-label="Name"
              variant="flushed"
              border="none"
              h="52px"
              fontSize="17px"
              maxLength={60}
              placeholder={fallbackName}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        </VStack>

        <VStack align="stretch" gap={2.5}>
          <SectionTitle>When</SectionTitle>
          <Options
            label="When"
            value={later ? 2 : 1}
            onChange={(v) => setLater(v === 2)}
            options={[{ value: 1, label: "Play now" }, { value: 2, label: "Play later" }]}
          />
          {later && (
            <Field>
              <Input
                aria-label="Day and time"
                type="datetime-local"
                variant="flushed"
                border="none"
                h="52px"
                fontSize="17px"
                value={at}
                onChange={(e) => setAt(e.target.value)}
              />
            </Field>
          )}
        </VStack>

        <VStack align="stretch" gap={2.5}>
          <SectionTitle>Trophy</SectionTitle>
          {changingTrophy ? (
            <TrophyDesigner config={trophy} onChange={setTrophy} />
          ) : (
            <Btn
              type="button"
              onClick={() => setChangingTrophy(true)}
              display="flex"
              alignItems="center"
              gap={4}
              px={4}
              py={3}
              borderRadius="16px"
              bg={C.surface}
              cursor="pointer"
            >
              <TrophyBadge config={trophy} size="sm" showWonBy={false} />
              <Text fontSize="16px">Change the trophy</Text>
            </Btn>
          )}
        </VStack>

        <VStack align="stretch" gap={2.5}>
          <SectionTitle>{`${matches.length} matches`}</SectionTitle>
          <VStack as="ol" align="stretch" gap={0} px={4} borderRadius="16px" bg={C.surface}>
            {state &&
              matches.map((m, i) => (
                <HStack as="li" key={m.id} gap={3} py={3} align="baseline" borderTopWidth={i ? "1px" : 0} borderColor={C.line}>
                  <Text minW="20px" fontFamily={HEADING_FONT} fontWeight="800" color={C.roseSoft}>
                    {i + 1}
                  </Text>
                  <Box flex="1" minW={0}>
                    <Text fontSize="16px" color={m.isPlayoff ? C.textSoft : C.text}>
                      {sideText(state, m, 1)} v {sideText(state, m, 2)}
                    </Text>
                    {m.isPlayoff && (
                      <Text fontSize="13px" color={C.gold}>
                        {m.label}
                      </Text>
                    )}
                  </Box>
                </HStack>
              ))}
          </VStack>
          {kind === "score" && (
            <Text fontSize="14px" color={C.textMuted}>
              It stops as soon as one side can’t be caught.
            </Text>
          )}
        </VStack>
      </VStack>
      <CreaseFooter>
        <PrimaryButton onClick={create} disabled={!state || (later && !at)} busy={creating && (later ? "Saving" : "Setting up")}>
          {later ? <LuCalendar size={20} /> : <LuPlay size={20} />}
          {later ? (at ? "Save for later" : "Pick a day") : "Start playing"}
        </PrimaryButton>
      </CreaseFooter>
    </CreaseScreen>
  );
}

function Field({ children }: { children: ReactNode }) {
  return (
    <Box px={4} borderRadius="16px" bg={C.surface} borderWidth="1px" borderColor={C.line} _focusWithin={{ borderColor: C.gold }}>
      {children}
    </Box>
  );
}

function Options({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: number; label: string; disabled?: boolean }[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <Grid templateColumns={`repeat(${options.length}, minmax(0, 1fr))`} gap={1.5} p={1} borderRadius="14px" bg={C.surface} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Btn
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            h="48px"
            borderRadius="10px"
            bg={on ? C.gold : "transparent"}
            color={on ? C.ground : C.textSoft}
            fontWeight="600"
            fontSize="16px"
            cursor="pointer"
            _disabled={{ opacity: 0.4, cursor: "not-allowed" }}
          >
            {o.label}
          </Btn>
        );
      })}
    </Grid>
  );
}
