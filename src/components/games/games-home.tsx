"use client";

// Home: carry on with what's under way, see what's coming up, or pick a game.

import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LuCalendar, LuUserRoundCheck } from "react-icons/lu";
import { LeapFigure } from "@/components/brand/brand-mark";
import { Row, ShowAll } from "@/components/cup/game-hub";
import { C, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import { BigTitle, LinkArrow, Section } from "@/components/quick-game/kit";
import { whenText } from "@/lib/cup/when";
import { GAME_ORDER, GAMES, matchGameHref, type GameId } from "@/lib/games";
import { BeltStore } from "@/lib/hold-the-belt/belt-store";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { CreaseStore } from "@/lib/hold-the-crease/crease-store";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import { liveGames, splitTournaments } from "@/lib/home";
import type { FinishedGame } from "@/lib/people";
import type { TournamentSummary } from "@/lib/repositories/tournament-repository";
import { joinNames } from "@/lib/teams";
import { GAME_ICONS } from "./game-icons";

const Svg = chakra("svg");
const LIVE_SHOWN = 3;

export function GamesHome({
  open,
  isNew,
  wins,
  holders,
}: {
  open: TournamentSummary[];
  /** Nothing played or claimed yet: maybe a friend has their games. */
  isNew: boolean;
  wins: FinishedGame[];
  holders: Partial<Record<GameId, string>>;
}) {
  // Quick games live on this phone, so they join in once the page is mounted.
  const [quick, setQuick] = useState<{ crease: CreaseSession[]; belts: BeltSession[] }>({
    crease: [],
    belts: [],
  });
  const [showAll, setShowAll] = useState(false);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    setQuick({ crease: CreaseStore.listLocal(), belts: BeltStore.listLocal() });
  }, []);

  const { upcoming, ongoing } = splitTournaments(open, now);
  const live = liveGames(ongoing, quick.crease, quick.belts, now);
  const shown = showAll ? live : live.slice(0, LIVE_SHOWN);

  return (
    <Box px={5} pt={4} pb={8} maxW="600px" mx="auto" w="full" overflowX="clip">
      <VStack gap={7} align="stretch">
        <HStack justify="space-between" align="center">
          <BigTitle size="40px">Who’s playing today?</BigTitle>
          <Svg viewBox="10 9 44 46" w="112px" h="112px" flexShrink={0} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="home-leap">
            <LeapFigure />
          </Svg>
        </HStack>

        {isNew && (
          <Row href="/me" icon={<LuUserRoundCheck size={22} />} title="Played with friends before?" detail="Get the games they saved for you" />
        )}

        {live.length > 0 && (
          <Section title="Carry on">
            {shown.map((g) => {
              const Icon = GAME_ICONS[g.kind];
              return <Row key={g.key} href={g.href} icon={<Icon size={20} />} title={g.title} detail={g.detail} />;
            })}
            {live.length > shown.length && (
              <ShowAll onClick={() => setShowAll(true)}>Show all {live.length}</ShowAll>
            )}
          </Section>
        )}

        {upcoming.length > 0 && (
          <Section title="Coming up">
            {upcoming.map((t) => (
              <Row key={t.id} href={matchGameHref(t.algorithm, t.id)} icon={<LuCalendar size={20} />} title={t.name} detail={whenText(t.scheduledStart as string)} />
            ))}
          </Section>
        )}

        <Section title="Pick a game">
          {GAME_ORDER.map((id) => (
            <GameCard key={id} id={id} holder={holders[id]} />
          ))}
        </Section>

        {wins.length > 0 && (
          <Section title="Latest winners">
            {wins.map((w) => {
              const Icon = GAME_ICONS[w.game];
              return <Row key={w.id} href={w.href} icon={<Icon size={20} />} title={joinNames(w.winners)} detail={w.name} />;
            })}
          </Section>
        )}
      </VStack>
      <style>{`
        @keyframes homeLeap { from { transform: translateX(-28px) } to { transform: none } }
        .home-leap { animation: homeLeap .6s cubic-bezier(.2,.9,.3,1) both }
        @media (prefers-reduced-motion: reduce) { .home-leap { animation: none } }
      `}</style>
    </Box>
  );
}

function GameCard({ id, holder }: { id: GameId; holder?: string }) {
  const game = GAMES[id];
  const Icon = GAME_ICONS[id];
  // Hold the Cup is the main event; the rest sit on the maroon.
  const main = id === "cup";
  return (
    <Link href={game.path}>
      <HStack gap={4} p={5} minH={main ? "148px" : "112px"} borderRadius="24px" bg={main ? C.gold : C.raised} color={main ? C.ground : C.text} transition="transform 0.1s" _active={{ transform: "scale(0.985)" }}>
        <Box flex="1" minW={0}>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize={main ? "32px" : "24px"} lineHeight="1.05" letterSpacing="-0.02em">
            {game.name}
          </Text>
          <Text mt={1.5} fontSize="15px" color={main ? C.goldInk : C.textSoft}>
            {game.rule}
          </Text>
          <HStack mt={1} gap={1} fontSize="14px" fontWeight={holder ? "600" : "400"} color={main ? C.goldInk : holder ? C.gold : C.textMuted}>
            <Text truncate>{holder ?? game.players}</Text>
            <LinkArrow size={16} />
          </HStack>
        </Box>
        <Box flexShrink={0} color={main ? C.ground : C.gold}>
          <Icon size={main ? 60 : 40} strokeWidth={1.6} />
        </Box>
      </HStack>
    </Link>
  );
}
