"use client";

// The home of Hold the Cup and of Settle the Score: who holds it, games to
// carry on with, what is coming up, records and every past game.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import Link from "next/link";
import { LuCalendar, LuCrown, LuFlame, LuPlay, LuPlus, LuTrophy } from "react-icons/lu";
import {
  AVATAR_FILLS,
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
  Initials,
} from "@/components/hold-the-crease/crease-theme";
import {
  BigTitle,
  HomeButton,
  LinkArrow,
  plural,
  PrimaryLink,
  Section,
  Tile,
} from "@/components/quick-game/kit";
import { BRAND } from "@/lib/brand";
import { championsOf, deriveCupRecords, type CupRecord, type PlayedGame } from "@/lib/cup/records";
import { whenText } from "@/lib/cup/when";
import { GAMES, type MatchGame } from "@/lib/games";
import { splitTournaments } from "@/lib/home";
import type { TournamentSummary } from "@/lib/repositories/tournament-repository";
import { joinNames } from "@/lib/teams";
import { TrophyBadge } from "@/components/trophies/trophy-badge";

const Btn = chakra("button");
const FIRST_PAGE = 8;

export function GameHub({
  kind,
  open,
  played,
}: {
  kind: MatchGame;
  open: TournamentSummary[];
  played: PlayedGame[]; // latest first
}) {
  const game = GAMES[kind];
  const [showAll, setShowAll] = useState(false);
  const [now] = useState(() => Date.now());
  const records = deriveCupRecords(played);
  const { upcoming, ongoing } = splitTournaments(open, now);
  const visible = showAll ? played : played.slice(0, FIRST_PAGE);
  const r = records.reigning;

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href="/" label={`${BRAND.name} home`} />
        <Eyebrow>{game.name}</Eyebrow>
      </HStack>

      <VStack align="stretch" gap={7} pt={3} pb={8}>
        {r ? (
          <Link href={`${game.path}/${r.gameId}`}>
            <VStack gap={1} px={5} pt={6} pb={5} borderRadius="24px" bg={C.gold} color={C.ground} textAlign="center">
              <LuCrown size={34} />
              <Text as="h1" mt={1} fontFamily={HEADING_FONT} fontWeight="800" fontSize={joinNames(r.players).length > 12 ? "32px" : "50px"} lineHeight="1.02" letterSpacing="-0.03em">
                {joinNames(r.players)}
              </Text>
              <Text fontSize="17px" fontWeight="500">
                {kind === "cup"
                  ? r.players.length > 1 ? "hold the cup" : "holds the cup"
                  : "won the last one"}
              </Text>
              <Text mt={1} fontSize="14px" color={C.goldInk}>
                {r.titlesInARow > 1 ? `${r.titlesInARow} in a row` : r.gameName}
              </Text>
            </VStack>
          </Link>
        ) : (
          <VStack gap={3} py={8} textAlign="center">
            <TrophyBadge config={{ shape: kind === "cup" ? "classic" : "crown", metal: "gold" }} size="md" showWonBy={false} />
            <BigTitle>{kind === "cup" ? "The cup is empty" : "Nothing settled yet"}</BigTitle>
            <Text fontSize="16px" color={C.textMuted} maxW="310px">
              {kind === "cup"
                ? "Everyone plays everyone, then playoffs until one is left. Play solo or in teams."
                : "Two sides, best of 3, 5 or 7. Play one on one or in teams."}
            </Text>
          </VStack>
        )}

        {ongoing.length > 0 && (
          <Section title="Carry on">
            {ongoing.map((t) => (
              <Row key={t.id} href={`${game.path}/${t.id}`} icon={<LuPlay size={20} />} title={t.name} detail={t.teams.map((x) => joinNames(x.members)).join(", ")} />
            ))}
          </Section>
        )}
        {upcoming.length > 0 && (
          <Section title="Coming up">
            {upcoming.map((t) => (
              <Row key={t.id} href={`${game.path}/${t.id}`} icon={<LuCalendar size={20} />} title={t.name} detail={whenText(t.scheduledStart as string)} />
            ))}
          </Section>
        )}

        {played.length > 0 && (
          <Section title="Records">
            <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
              <RecordTile icon={<LuTrophy size={18} />} label="Most titles" record={records.mostTitles} path={game.path} />
              <RecordTile icon={<LuFlame size={18} />} label="Highest total" record={records.highestTotal} path={game.path} />
              <RecordTile icon={<LuCrown size={18} />} label="Biggest win, runs" record={records.biggestWin} path={game.path} />
              <Tile icon={<LuPlay size={18} />} label="Games played" value={String(played.length)} />
            </Grid>
          </Section>
        )}

        {records.careers.length > 0 && <Careers careers={records.careers} />}

        {played.length > 0 && (
          <Section title="Past games">
            {visible.map((g) => {
              const champions = championsOf(g);
              return (
                <Row
                  key={g.id}
                  href={`${game.path}/${g.id}`}
                  icon={<LuTrophy size={20} />}
                  title={joinNames(champions)}
                  detail={`${g.name}, ${new Date(g.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`}
                />
              );
            })}
            {played.length > visible.length && (
              <ShowAll onClick={() => setShowAll(true)}>Show all {played.length} games</ShowAll>
            )}
          </Section>
        )}
      </VStack>

      <CreaseFooter>
        <PrimaryLink href={`${game.path}/new`} icon={<LuPlus size={20} />}>
          New game
        </PrimaryLink>
      </CreaseFooter>
    </CreaseScreen>
  );
}

function RecordTile({ record, path, ...rest }: { icon: React.ReactNode; label: string; record: CupRecord | null; path: string }) {
  if (!record) return <Tile {...rest} value="–" who="Not set yet" />;
  return (
    <Link href={`${path}/${record.gameId}`}>
      <Tile {...rest} value={String(record.value)} who={record.who} />
    </Link>
  );
}

function Careers({ careers }: { careers: ReturnType<typeof deriveCupRecords>["careers"] }) {
  const [all, setAll] = useState(false);
  const rows = all ? careers : careers.slice(0, 5);
  return (
    <Section title="Players" aside="Titles">
      <VStack align="stretch" gap={0} borderRadius="18px" bg={C.surface} px={4}>
        {rows.map((c, i) => (
          <HStack key={c.key} gap={3} py={3} borderTopWidth={i ? "1px" : 0} borderColor={C.line}>
            <Initials name={c.player} fill={AVATAR_FILLS[i % AVATAR_FILLS.length]} size={40} />
            <Box flex="1" minW={0}>
              <Text fontSize="16px" fontWeight="500" truncate>{c.player}</Text>
              <Text fontSize="13px" color={C.textMuted}>
                Won {c.won} of {plural(c.played, "match").replace("matchs", "matches")}
              </Text>
            </Box>
            <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px" color={c.titles ? C.gold : C.textMuted}>
              {c.titles}
            </Text>
          </HStack>
        ))}
      </VStack>
      {careers.length > rows.length && <ShowAll onClick={() => setAll(true)}>Show all {careers.length} players</ShowAll>}
    </Section>
  );
}

export function ShowAll({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Btn type="button" onClick={onClick} h="48px" borderRadius="14px" borderWidth="1px" borderColor={C.line} color={C.textSoft} fontSize="15px" cursor="pointer">
      {children}
    </Btn>
  );
}

export function Row({ href, icon, title, detail }: { href: string; icon: React.ReactNode; title: string; detail: string }) {
  return (
    <Link href={href}>
      <HStack gap={3} px={4} py={3} minH="68px" borderRadius="16px" bg={C.surface}>
        <Box color={C.gold}>{icon}</Box>
        <Box flex="1" minW={0}>
          <Text fontSize="16px" fontWeight="500" truncate>{title}</Text>
          <Text fontSize="13px" color={C.textMuted} truncate suppressHydrationWarning>{detail}</Text>
        </Box>
        <Box color={C.textMuted}><LinkArrow /></Box>
      </HStack>
    </Link>
  );
}
