"use client";

// One match, filling the screen. Nothing here ends a match by accident: every
// ball can be undone, and the result is shown and confirmed before it counts.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useRef, useState } from "react";
import { LuCheck, LuPencil, LuUndo2 } from "react-icons/lu";
import { buzz, useWakeLock } from "@/components/quick-game/device";
import { BigTitle, BusyLabel, PrimaryButton, TopBar } from "@/components/quick-game/kit";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
} from "@/components/hold-the-crease/crease-theme";
import { displayCricketOvers } from "@/contexts/tournament-context/algorithms/cricket-stats";
import type { Match, TournamentState } from "@/contexts/tournament-context/types";
import type { TournamentStore } from "@/lib/local/tournament-store";
import {
  type Ball,
  battingTeams,
  EMPTY_SCORE,
  inningsOf,
  matchName,
  type MatchView,
  outcome,
  scoreText,
  type Score,
  team1BatsFirst,
  thisOver,
  viewMatch,
} from "@/lib/cup/match-day";
import { EMPTY_FORM, predictWin, type FormData } from "@/lib/predictions";
import { teamLabel } from "@/lib/teams";
import { ScoreForm } from "./score-form";

const Btn = chakra("button");
/** Two taps closer than this are one thumb bouncing, not two balls. */
const BOUNCE_MS = 280;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const plays = (team: string, one: string, many: string) =>
  team.includes(" + ") ? many : one;

export function MatchScreen({
  state,
  match,
  store,
  formData = EMPTY_FORM,
  onExit,
  onFinished,
}: {
  state: TournamentState;
  match: Match;
  store: TournamentStore;
  formData?: FormData;
  onExit: () => void;
  onFinished: () => void;
}) {
  const view = viewMatch(match);
  const label = matchName(state, match);
  useWakeLock(match.status === "in-progress");

  if (view.phase === "toss")
    return (
      <Toss
        match={match}
        label={label}
        formData={formData}
        onExit={onExit}
        onStart={(first) => {
          store.setToss(match.id, first, "bat");
          store.startMatch(match.id);
        }}
        onNotPlayed={
          match.isPlayoff
            ? undefined
            : () => {
                store.completeAsNoResult(match.id);
                onFinished();
              }
        }
      />
    );

  return (
    <Scoring
      // A fresh screen for each innings, so no half-open confirm carries over.
      key={view.phase}
      match={match}
      view={view}
      label={label}
      store={store}
      canTie={!match.isPlayoff}
      onExit={onExit}
      onFinished={onFinished}
    />
  );
}

// ── Before the match ─────────────────────────────────────────────────────────

function Toss({
  match,
  label,
  formData,
  onExit,
  onStart,
  onNotPlayed,
}: {
  match: Match;
  label: string;
  formData: FormData;
  onExit: () => void;
  onStart: (battingFirst: string) => void;
  onNotPlayed?: () => void;
}) {
  const [flip, setFlip] = useState<"idle" | "spinning" | string>("idle");
  const [skipping, setSkipping] = useState(false);
  const teams = [match.team1, match.team2];
  const chance = predictWin(match.team1, match.team2, formData);
  const wonBy = teams.includes(flip) ? flip : null;
  const other = wonBy === match.team1 ? match.team2 : match.team1;

  const toss = () => {
    setFlip("spinning");
    const winner = teams[Math.random() < 0.5 ? 0 : 1];
    setTimeout(() => {
      setFlip(winner);
      buzz(80);
    }, 900);
  };

  return (
    <CreaseScreen>
      <TopBar onBack={onExit} label={label} />
      <VStack flex="1" justify="center" gap={3} py={6} textAlign="center">
        <BigTitle size={nameSize(match.team1)}>{teamLabel(match.team1)}</BigTitle>
        <Text color={C.roseSoft} fontSize="18px">
          against
        </Text>
        <BigTitle size={nameSize(match.team2)}>{teamLabel(match.team2)}</BigTitle>
        <Text fontSize="15px" color={C.textMuted} mt={2}>
          {plural(match.overs, "over")} a side, {plural(match.maxWickets, "wicket")}
        </Text>
        {chance !== null && (
          <Text fontSize="14px" color={C.textMuted} maxW="300px">
            {teamLabel(chance >= 0.5 ? match.team1 : match.team2)}{" "}
            {Math.round(Math.max(chance, 1 - chance) * 100)}% favourite on past results
          </Text>
        )}
      </VStack>

      <VStack align="stretch" gap={3} pb={4}>
        {wonBy ? (
          <>
            <Text textAlign="center" fontSize="18px" fontWeight="500">
              {teamLabel(wonBy)} won the toss
            </Text>
            <Pair>
              <PrimaryButton onClick={() => onStart(wonBy)}>Bat first</PrimaryButton>
              <PrimaryButton onClick={() => onStart(other)} bg={C.roseSoft}>
                Bowl first
              </PrimaryButton>
            </Pair>
          </>
        ) : (
          <>
            <PrimaryButton onClick={toss} disabled={flip === "spinning"}>
              <Box
                as="span"
                w="24px"
                h="24px"
                borderRadius="full"
                borderWidth="3px"
                borderColor="currentColor"
                className={flip === "spinning" ? "cup-coin" : undefined}
              />
              {flip === "spinning" ? "In the air" : "Flip the coin"}
            </PrimaryButton>
            <Text textAlign="center" fontSize="14px" color={C.textMuted}>
              Or tap who bats first
            </Text>
            <Pair>
              {teams.map((t) => (
                <Quiet key={t} onClick={() => onStart(t)} disabled={flip === "spinning"}>
                  {teamLabel(t)}
                </Quiet>
              ))}
            </Pair>
          </>
        )}
      </VStack>

      {onNotPlayed && (
        <CreaseFooter>
          {skipping ? (
            <Confirm
              text="Skip this match? Both sides get 1 point."
              yes="Skip it"
              onYes={onNotPlayed}
              onNo={() => setSkipping(false)}
            />
          ) : (
            <TextButton onClick={() => setSkipping(true)}>This match won’t be played</TextButton>
          )}
        </CreaseFooter>
      )}
      <style>{`
        @keyframes cupCoin { to { transform: rotateY(1440deg) } }
        .cup-coin { animation: cupCoin .9s cubic-bezier(.3,.6,.4,1) both }
        @media (prefers-reduced-motion: reduce) { .cup-coin { animation: none } }
      `}</style>
    </CreaseScreen>
  );
}

// ── Scoring ──────────────────────────────────────────────────────────────────

function Scoring({
  match,
  view,
  label,
  store,
  canTie,
  onExit,
  onFinished,
}: {
  match: Match;
  view: MatchView;
  label: string;
  store: TournamentStore;
  canTie: boolean;
  onExit: () => void;
  onFinished: () => void;
}) {
  const [ending, setEnding] = useState(false);
  // Which side's total is being typed in, if any.
  const [typing, setTyping] = useState<"now" | "first" | "second" | null>(null);
  const lastTap = useRef(0);

  const second = view.phase === "second";
  const [one, two] = battingTeams(match);
  const [firstInnings, secondInnings] = inningsOf(match);
  const canUndo = match.balls?.[match.balls.length - 1]?.second === second;
  const stopped = view.over !== null || ending;

  const ball = (b: Ball) => {
    const now = Date.now();
    if (now - lastTap.current < BOUNCE_MS) return;
    lastTap.current = now;
    buzz(b.kind === "wicket" ? 140 : 25);
    store.scoreBall(match.id, b);
  };
  const undo = () => {
    setEnding(false);
    store.undoBall(match.id);
  };
  /** An innings that ended without a ball still counts, as nothing for none. */
  const closeInnings = () => {
    if (!(second ? secondInnings : firstInnings))
      store.updateInnings(match.id, view.battingIsTeam1, EMPTY_SCORE);
  };
  const finish = (tieBreakWinner?: string) => {
    closeInnings();
    store.finishMatch(match.id, tieBreakWinner);
    onFinished();
  };

  if (typing) {
    const isFirst = typing === "first" || (typing === "now" && !second);
    const team = isFirst ? one : two;
    return (
      <ScoreForm
        title={teamLabel(team)}
        initial={(isFirst ? firstInnings : secondInnings) ?? { ...EMPTY_SCORE, overs: match.overs }}
        maxOvers={match.overs}
        maxWickets={match.maxWickets}
        onCancel={() => setTyping(null)}
        onSave={(score: Score) => {
          if (typing === "now") store.enterTotal(match.id, score);
          else store.updateInnings(match.id, isFirst === team1BatsFirst(match), score);
          setTyping(null);
          if (typing === "now") setEnding(true);
        }}
      />
    );
  }

  if (stopped && second)
    return (
      <CreaseScreen>
        <TopBar onBack={onExit} label={label} />
        <ConfirmResult
          match={match}
          canTie={canTie}
          first={firstInnings}
          secondScore={secondInnings}
          onEdit={setTyping}
          onConfirm={finish}
          back={
            view.over === null
              ? { label: "Keep playing", run: () => setEnding(false) }
              : canUndo
                ? { label: "Undo last ball", run: undo }
                : undefined
          }
        />
      </CreaseScreen>
    );

  return (
    <CreaseScreen>
      <TopBar onBack={onExit} label={label} />

      <VStack flex="1" justify="center" gap={1} py={4} textAlign="center">
        <Text fontSize="20px" fontWeight="500" maxW="full" lineClamp={2}>
          {teamLabel(view.batting)} {plays(view.batting, "is", "are")} batting
        </Text>
        <Text
          fontFamily={HEADING_FONT}
          fontWeight="800"
          fontSize="clamp(84px, 30vw, 132px)"
          lineHeight="0.95"
          letterSpacing="-0.05em"
          fontVariantNumeric="tabular-nums"
          aria-live="polite"
        >
          {view.score.runs}
          <Text as="span" color={C.roseSoft} fontSize="0.55em">
            /{view.score.wickets}
          </Text>
        </Text>
        <Text fontSize="17px" color={C.textSoft} fontVariantNumeric="tabular-nums">
          {displayCricketOvers(view.score.overs)} of {plural(match.overs, "over")}
        </Text>
        {second && !stopped && (
          <Text mt={2} px={4} py={2} borderRadius="full" bg={C.gold} color={C.ground} fontWeight="600" fontSize="16px">
            {plural(view.runsNeeded ?? 0, "run")} to win from {plural(view.ballsLeft, "ball")}
          </Text>
        )}
        <HStack gap={1.5} minH="34px" mt={3} justify="center" wrap="wrap" aria-label="This over">
          {thisOver(match).map((b, i) => (
            <Box
              key={i}
              minW="32px"
              h="32px"
              px={1.5}
              borderRadius="full"
              display="grid"
              placeItems="center"
              fontSize="14px"
              fontWeight="600"
              bg={b === "W" ? C.rose : b === "4" || b === "6" ? C.gold : C.raised}
              color={b === "W" || b === "4" || b === "6" ? C.ground : C.text}
            >
              {b}
            </Box>
          ))}
        </HStack>
      </VStack>

      <CreaseFooter>
        {stopped ? (
          <VStack align="stretch" gap={3}>
            <VStack gap={0.5} textAlign="center" pb={1}>
              <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px">
                {view.over === "all-out"
                  ? "All out"
                  : view.over === "overs"
                    ? "Overs done"
                    : "End the innings?"}
              </Text>
              <Text fontSize="16px" color={C.textSoft}>
                {teamLabel(two)} will need {view.score.runs + 1} to win
              </Text>
            </VStack>
            <PrimaryButton
              onClick={() => {
                closeInnings();
                store.setSecondInnings(match.id, true);
              }}
            >
              Start the chase
            </PrimaryButton>
            {view.over === null ? (
              <Quiet onClick={() => setEnding(false)}>Keep batting</Quiet>
            ) : (
              canUndo && (
                <Quiet onClick={undo}>
                  <LuUndo2 size={18} /> Undo last ball
                </Quiet>
              )
            )}
          </VStack>
        ) : (
          <VStack align="stretch" gap={2}>
            <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap={2}>
              {[0, 1, 2, 3, 4, 6].map((runs) => (
                <Key key={runs} onClick={() => ball({ kind: "runs", runs })} label={`${plural(runs, "run")}`} big>
                  {runs}
                </Key>
              ))}
              <Key onClick={() => ball({ kind: "wide" })}>Wide</Key>
              <Key onClick={() => ball({ kind: "no-ball" })}>No ball</Key>
              <Key onClick={() => ball({ kind: "wicket" })} bg={C.rose} color={C.ground}>
                Out
              </Key>
            </Grid>
            <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap={2}>
              {second && !canUndo ? (
                <TextButton onClick={() => store.setSecondInnings(match.id, false)}>
                  1st innings
                </TextButton>
              ) : (
                <TextButton onClick={undo} disabled={!canUndo}>
                  <LuUndo2 size={17} /> Undo
                </TextButton>
              )}
              <TextButton onClick={() => setTyping("now")}>
                <LuPencil size={16} /> Type total
              </TextButton>
              <TextButton onClick={() => setEnding(true)}>End innings</TextButton>
            </Grid>
          </VStack>
        )}
      </CreaseFooter>
    </CreaseScreen>
  );
}

/** The result as it would stand. It only counts once confirmed. */
function ConfirmResult({
  match,
  first,
  secondScore,
  canTie,
  onEdit,
  onConfirm,
  back,
}: {
  match: Match;
  first: Score | null;
  secondScore: Score | null;
  canTie: boolean;
  onEdit: (which: "first" | "second") => void;
  onConfirm: (tieBreakWinner?: string) => void;
  back?: { label: string; run: () => void };
}) {
  const [one, two] = battingTeams(match);
  const { winner, line } = outcome(match);
  return (
    <>
      <VStack flex="1" justify="center" align="stretch" gap={5} py={6}>
        <VStack gap={2} textAlign="center">
          <Eyebrow>Is this right?</Eyebrow>
          <BigTitle size="38px">{line}</BigTitle>
          {!winner && (
            <Text fontSize="16px" color={C.textSoft} maxW="300px">
              {canTie
                ? "Play a tie-break and tap who won it, or leave it as a tie."
                : "Someone has to go through. Play a tie-break and tap who won it."}
            </Text>
          )}
        </VStack>
        <VStack align="stretch" gap={2}>
          {([["first", one, first], ["second", two, secondScore]] as const).map(([which, team, score]) => (
            <Btn
              key={which}
              type="button"
              onClick={() => onEdit(which)}
              aria-label={`Change ${teamLabel(team)}’s score`}
              display="flex"
              alignItems="center"
              gap={3}
              w="full"
              px={4}
              minH="68px"
              borderRadius="16px"
              bg={C.surface}
              textAlign="left"
              cursor="pointer"
            >
              <Text flex="1" minW={0} fontSize="17px" fontWeight="500" lineClamp={2}>
                {teamLabel(team)}
              </Text>
              <VStack align="end" gap={0}>
                <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="24px" lineHeight="1.1" color={team === winner ? C.gold : C.text}>
                  {scoreText(score ?? EMPTY_SCORE)}
                </Text>
                <Text fontSize="13px" color={C.textMuted}>
                  {displayCricketOvers(score?.overs ?? 0)} overs
                </Text>
              </VStack>
              <Box color={C.textMuted}>
                <LuPencil size={16} />
              </Box>
            </Btn>
          ))}
        </VStack>
      </VStack>
      <CreaseFooter>
        <VStack align="stretch" gap={2.5}>
          {winner ? (
            <PrimaryButton onClick={() => onConfirm()}>
              <LuCheck size={22} /> Yes, confirm
            </PrimaryButton>
          ) : (
            <>
              <Pair>
                {[one, two].map((t) => (
                  <PrimaryButton key={t} onClick={() => onConfirm(t)}>
                    <Text as="span" truncate px={2}>
                      {teamLabel(t)}
                    </Text>
                  </PrimaryButton>
                ))}
              </Pair>
              {canTie && <Quiet onClick={() => onConfirm()}>Leave it as a tie</Quiet>}
            </>
          )}
          {back && <Quiet onClick={back.run}>{back.label}</Quiet>}
        </VStack>
      </CreaseFooter>
    </>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

const nameSize = (team: string) => {
  const n = teamLabel(team).length;
  return n > 18 ? "30px" : n > 9 ? "40px" : "52px";
};

function Pair({ children }: { children: ReactNode }) {
  return (
    <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
      {children}
    </Grid>
  );
}

function Key({
  children,
  onClick,
  label,
  big,
  bg = C.raised,
  color = C.text,
}: {
  children: ReactNode;
  onClick: () => void;
  label?: string;
  big?: boolean;
  bg?: string;
  color?: string;
}) {
  return (
    <Btn
      type="button"
      aria-label={label}
      onClick={onClick}
      h="58px"
      borderRadius="16px"
      bg={bg}
      color={color}
      fontFamily={HEADING_FONT}
      fontWeight="800"
      fontSize={big ? "26px" : "17px"}
      cursor="pointer"
      css={{ touchAction: "manipulation" }}
      _active={{ transform: "scale(0.95)", bg: C.gold, color: C.ground }}
    >
      {children}
    </Btn>
  );
}

export function Quiet({
  children,
  onClick,
  disabled,
  busy,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Its label while it works, shown with a spinner. */
  busy?: string | false;
}) {
  return (
    <Btn
      type="button"
      onClick={onClick}
      disabled={disabled || !!busy}
      aria-busy={!!busy}
      minH="50px"
      px={3}
      borderRadius="16px"
      borderWidth="1px"
      borderColor={C.lineStrong}
      color={C.text}
      fontSize="16px"
      fontWeight="500"
      display="flex"
      alignItems="center"
      justifyContent="center"
      gap={2}
      cursor="pointer"
      _disabled={busy ? { cursor: "progress" } : { opacity: 0.5, cursor: "not-allowed" }}
    >
      {busy ? <BusyLabel size={18}>{busy}</BusyLabel> : children}
    </Btn>
  );
}

export function TextButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Btn
      type="button"
      onClick={onClick}
      disabled={disabled}
      w="full"
      minH="46px"
      fontSize="15px"
      color={C.textSoft}
      display="flex"
      alignItems="center"
      justifyContent="center"
      gap={1.5}
      whiteSpace="nowrap"
      cursor="pointer"
      _disabled={{ opacity: 0.4, cursor: "not-allowed" }}
    >
      {children}
    </Btn>
  );
}

export function Confirm({
  text,
  yes,
  onYes,
  onNo,
}: {
  text: string;
  yes: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <VStack align="stretch" gap={2.5}>
      <Text textAlign="center" fontSize="16px">
        {text}
      </Text>
      <Pair>
        <Quiet onClick={onNo}>Go back</Quiet>
        <Btn type="button" onClick={onYes} minH="50px" borderRadius="16px" bg={C.rose} color={C.ground} fontSize="16px" fontWeight="600" cursor="pointer">
          {yes}
        </Btn>
      </Pair>
    </VStack>
  );
}
