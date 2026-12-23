"use client";

// What is on now, what is next and what has been played.

import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { Section } from "@/components/quick-game/kit";
import { C, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import { displayCricketOvers } from "@/contexts/tournament-context/algorithms/cricket-stats";
import { reopenBlocked } from "@/contexts/tournament-context/engine";
import type { Match, TournamentState } from "@/contexts/tournament-context/types";
import {
  isReady,
  matchName,
  nextMatch,
  orderedMatches,
  resultLine,
  scoreText,
  sideText,
} from "@/lib/cup/match-day";
import { membersOf } from "@/lib/teams";
import { Confirm, TextButton } from "./match-screen";

const Btn = chakra("button");

export function Schedule({
  state,
  readOnly,
  onPlay,
  onReopen,
}: {
  state: TournamentState;
  readOnly: boolean;
  onPlay: (matchId: string) => void;
  onReopen: (matchId: string) => void;
}) {
  const [player, setPlayer] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const players = state.teams.flatMap((t) => membersOf(t, state.members));
  const includes = (m: Match) =>
    !player ||
    [m.team1, m.team2].some((t) => membersOf(t, state.members).includes(player));

  const next = readOnly ? null : nextMatch(state);
  const all = orderedMatches(state).filter(includes);
  const coming = all.filter((m) => m.status !== "completed" && m.id !== next?.id);
  const played = all.filter((m) => m.status === "completed").reverse();
  const showFilter = players.length > 3 && state.algorithm !== "series";

  return (
    <VStack align="stretch" gap={6}>
      {showFilter && (
        <HStack
          gap={2}
          overflowX="auto"
          mx={-5}
          px={5}
          role="group"
          aria-label="Show matches for"
          css={{ scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
        >
          {[null, ...players].map((p) => (
            <Btn
              key={p ?? "all"}
              type="button"
              aria-pressed={player === p}
              onClick={() => setPlayer(p)}
              flexShrink={0}
              h="44px"
              px={4}
              borderRadius="full"
              fontSize="15px"
              bg={player === p ? C.gold : C.surface}
              color={player === p ? C.ground : C.textSoft}
              cursor="pointer"
            >
              {p ?? "Everyone"}
            </Btn>
          ))}
        </HStack>
      )}

      {next && includes(next) && (
        <Section title={next.status === "in-progress" ? "On now" : "Next match"}>
          <Btn
            type="button"
            onClick={() => onPlay(next.id)}
            w="full"
            p={5}
            borderRadius="22px"
            bg={C.gold}
            color={C.ground}
            textAlign="left"
            display="flex"
            alignItems="center"
            gap={3}
            cursor="pointer"
          >
            <Box flex="1" minW={0}>
              <Text fontSize="14px" color={C.goldInk}>
                {matchName(state, next)}
              </Text>
              <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="24px" lineHeight="1.15" lineClamp={3}>
                {sideText(state, next, 1)} v {sideText(state, next, 2)}
              </Text>
              {next.status === "in-progress" && next.result && (
                <Text mt={1} fontSize="15px" color={C.goldInk}>
                  {scoreText(next.result.team1Innings)} and {scoreText(next.result.team2Innings)}
                </Text>
              )}
            </Box>
            <LuChevronRight size={24} />
          </Btn>
        </Section>
      )}

      {coming.length > 0 && (
        <Section title="Coming up">
          <Rows>
            {coming.map((m) => {
              // One match at a time: the one under way has to end first.
              const playable = !readOnly && isReady(m) && next?.status !== "in-progress";
              const body = (
                <HStack gap={3} px={4} py={3} minH="64px" w="full" textAlign="left">
                  <Box flex="1" minW={0}>
                    <Text fontSize="16px" fontWeight="500" color={isReady(m) ? C.text : C.textSoft}>
                      {sideText(state, m, 1)} v {sideText(state, m, 2)}
                    </Text>
                    <Text fontSize="13px" color={m.isPlayoff ? C.gold : C.textMuted}>
                      {matchName(state, m)}
                    </Text>
                  </Box>
                  {playable && (
                    <Text fontSize="14px" color={C.textMuted}>
                      Play
                    </Text>
                  )}
                </HStack>
              );
              return playable ? (
                <Btn key={m.id} type="button" w="full" onClick={() => onPlay(m.id)} cursor="pointer">
                  {body}
                </Btn>
              ) : (
                <Box key={m.id}>{body}</Box>
              );
            })}
          </Rows>
        </Section>
      )}

      {played.length > 0 && (
        <Section title="Played">
          <Rows>
            {played.map((m) => (
              <Box key={m.id}>
                <Btn
                  type="button"
                  w="full"
                  textAlign="left"
                  aria-expanded={open === m.id}
                  onClick={() => setOpen(open === m.id ? null : m.id)}
                  cursor="pointer"
                  px={4}
                  py={3}
                >
                  {([1, 2] as const).map((side) => {
                    const team = side === 1 ? m.team1 : m.team2;
                    const inn = side === 1 ? m.result?.team1Innings : m.result?.team2Innings;
                    const won = m.result?.winner === team;
                    return (
                      <HStack key={side} justify="space-between" gap={3} align="baseline">
                        <Text fontSize="16px" fontWeight={won ? "600" : "400"} color={won ? C.text : C.textSoft}>
                          {sideText(state, m, side)}
                        </Text>
                        {!m.result?.isNoResult && (
                          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="17px" color={won ? C.gold : C.textSoft} whiteSpace="nowrap">
                            {scoreText(inn)}
                            {open === m.id && inn && (
                              <Text as="span" fontFamily="body" fontWeight="400" fontSize="13px" color={C.textMuted}>
                                {" "}in {displayCricketOvers(inn.overs)}
                              </Text>
                            )}
                          </Text>
                        )}
                      </HStack>
                    );
                  })}
                  <Text mt={0.5} fontSize="13px" color={C.textMuted}>
                    {matchName(state, m)}. {resultLine(m)}
                  </Text>
                </Btn>
                {open === m.id && !readOnly && (
                  <Box px={4} pb={3}>
                    <FixResult state={state} match={m} busy={next?.status === "in-progress"} onReopen={() => onReopen(m.id)} />
                  </Box>
                )}
              </Box>
            ))}
          </Rows>
        </Section>
      )}
    </VStack>
  );
}

/** Open a finished match again, after saying what that does. */
export function FixResult({
  state,
  match,
  busy,
  onReopen,
}: {
  state: TournamentState;
  match: Match;
  busy?: boolean;
  onReopen: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const blocked = busy ? "Finish the match being played first" : reopenBlocked(state, match.id);
  if (blocked)
    return (
      <Text fontSize="14px" color={C.textMuted} textAlign="center" py={2}>
        This score can’t be changed. {blocked}.
      </Text>
    );
  if (asking)
    return (
      <Confirm
        text="Open this match again? Its result won’t count until you confirm it."
        yes="Open it"
        onYes={onReopen}
        onNo={() => setAsking(false)}
      />
    );
  return <TextButton onClick={() => setAsking(true)}>Score wrong? Fix this match</TextButton>;
}

function Rows({ children }: { children: ReactNode }) {
  return (
    <VStack
      align="stretch"
      gap={0}
      borderRadius="18px"
      bg={C.surface}
      overflow="hidden"
      css={{ "& > * + *": { borderTopWidth: "1px", borderColor: C.line } }}
    >
      {children}
    </VStack>
  );
}
