"use client";

// The home of Hold the Crease: the all-time time to beat, who holds the title,
// records, careers and every past game. Merges games saved to the account with
// finished ones still only on this phone (and uploads those in the background).

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LuArrowUp,
    LuCrown,
  LuHourglass,
  LuPlus,
  LuTimer,
  LuTrophy,
  LuZap,
} from "react-icons/lu";
import { saveCreaseGameAction } from "@/app/crease/actions";
import { BRAND } from "@/lib/brand";
import { CreaseStore } from "@/lib/hold-the-crease/crease-store";
import { deriveView, formatClock } from "@/lib/hold-the-crease/engine";
import {
  deriveRecords,
  finishedAt,
  isFinished,
  winnersOf,
  type CreaseCareer,
  type RecordHolder,
} from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import {
  HomeButton,
  LinkArrow,
  plural,
  PrimaryLink,
  Section,
  Tile,
  UnfinishedRow,
} from "@/components/quick-game/kit";
import {
  AVATAR_FILLS,
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
  Initials,
} from "./crease-theme";

const Btn = chakra("button");
const FIRST_PAGE = 8;

interface LocalGames {
  /** Finished here but not saved to the account yet. */
  unsaved: CreaseSession[];
  unfinished: CreaseSession[];
}

function readLocal(): LocalGames {
  const all = CreaseStore.listLocal();
  return {
    unsaved: all.filter((s) => isFinished(s) && !CreaseStore.isSynced(s.id)),
    unfinished: all
      .filter((s) => !isFinished(s))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  };
}

export function CreaseHub({ saved }: { saved: CreaseSession[] }) {
  const [local, setLocal] = useState<LocalGames | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const found = readLocal();
    setLocal(found);
    // Upload whatever finished offline. Failures simply stay on the phone and
    // are tried again on the next visit.
    (async () => {
      for (const game of found.unsaved) {
        try {
          const { ok } = await saveCreaseGameAction(game);
          if (ok) CreaseStore.markSynced(game.id);
        } catch {
          return; // no signal
        }
      }
    })();
  }, []);

  const savedIds = useMemo(() => new Set(saved.map((g) => g.id)), [saved]);
  const games = useMemo(
    () =>
      [...saved, ...(local?.unsaved ?? []).filter((g) => !savedIds.has(g.id))].sort(
        (a, b) => finishedAt(b) - finishedAt(a),
      ),
    [saved, savedIds, local],
  );
  const records = useMemo(() => deriveRecords(games), [games]);
  const visible = showAll ? games : games.slice(0, FIRST_PAGE);

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href="/" label={`${BRAND.name} home`} />
        <Eyebrow>Hold the Crease</Eyebrow>
      </HStack>

      <VStack align="stretch" gap={7} pt={3} pb={8}>
        {records.longestStay ? (
          <TimeToBeat record={records.longestStay} reigning={records.reigning} />
        ) : (
          local && <EmptyHero />
        )}

        {!!local?.unfinished.length && (
          <Section title="Still in progress">
            {local.unfinished.map((g) => (
              <UnfinishedRow
                key={g.id}
                href={`/crease/${g.id}`}
                title={g.players.join(", ")}
                detail={`${g.innings.filter((i) => i.endedAt !== null).length} of ${g.rounds * g.players.length} innings done`}
                onDiscard={() => {
                  CreaseStore.remove(g.id);
                  setLocal({
                    ...local,
                    unfinished: local.unfinished.filter((x) => x.id !== g.id),
                  });
                }}
              />
            ))}
          </Section>
        )}

        {games.length > 0 && (
          <Section title="Records">
            <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
              <RecordTile
                icon={<LuHourglass size={18} />}
                label="Best game total"
                record={records.biggestTotal}
                format={formatClock}
              />
              <RecordTile
                icon={<LuArrowUp size={18} />}
                label="Most runs"
                record={records.mostRuns}
                format={String}
              />
              <RecordTile
                icon={<LuZap size={18} />}
                label="Quickest out"
                record={records.quickestOut}
                format={formatClock}
              />
              <Tile icon={<LuTrophy size={18} />} label="Games played" value={String(games.length)} />
            </Grid>
          </Section>
        )}

        {records.careers.length > 0 && (
          <Section title="Players" aside="Best stay">
            <Careers careers={records.careers} />
          </Section>
        )}

        {games.length > 0 && (
          <Section title="Past games">
            {visible.map((g) => (
              <GameRow key={g.id} game={g} onPhoneOnly={!savedIds.has(g.id)} />
            ))}
            {games.length > visible.length && (
              <Btn
                type="button"
                onClick={() => setShowAll(true)}
                h="48px"
                borderRadius="14px"
                borderWidth="1px"
                borderColor={C.line}
                color={C.textSoft}
                fontSize="15px"
                cursor="pointer"
              >
                Show all {games.length} games
              </Btn>
            )}
          </Section>
        )}
      </VStack>

      <CreaseFooter>
        <PrimaryLink href="/crease/new" icon={<LuPlus size={20} />}>
          New game
        </PrimaryLink>
      </CreaseFooter>
    </CreaseScreen>
  );
}

function TimeToBeat({
  record,
  reigning,
}: {
  record: RecordHolder;
  reigning: ReturnType<typeof deriveRecords>["reigning"];
}) {
  return (
    <VStack align="stretch" gap={0} borderRadius="24px" overflow="hidden" bg={C.gold} color={C.ground}>
      <Link href={`/crease/${record.gameId}`}>
        <VStack gap={1} pt={6} pb={5} px={4} textAlign="center">
          <Text fontSize="14px" fontWeight="500" color={C.goldInk}>
            Longest stay ever
          </Text>
          <Text
            as="h1"
            fontFamily={HEADING_FONT}
            fontWeight="800"
            fontSize={record.value >= 3_600_000 ? "64px" : "88px"}
            lineHeight="0.95"
            letterSpacing="-0.04em"
            fontVariantNumeric="tabular-nums"
          >
            {formatClock(record.value)}
          </Text>
          <Text fontSize="17px" fontWeight="500" maxW="full" truncate>
            {record.player} has the time to beat
          </Text>
        </VStack>
      </Link>
      {reigning && (
        <Link href={`/crease/${reigning.gameId}`}>
          <HStack gap={3} px={4} minH="60px" bg={C.goldDeep}>
            <LuCrown size={22} />
            <VStack align="start" gap={0} minW={0} flex="1">
              <Text fontWeight="600" fontSize="16px" truncate maxW="full">
                {reigning.players.join(" & ")}
              </Text>
              <Text fontSize="13px" color={C.goldInk}>
                {reigning.defences > 0
                  ? `Champion, ${reigning.defences + 1} games in a row`
                  : reigning.players.length > 1
                    ? "Share the title from the last game"
                    : "Champion of the last game"}
              </Text>
            </VStack>
            <LinkArrow size={20} />
          </HStack>
        </Link>
      )}
    </VStack>
  );
}

function EmptyHero() {
  return (
    <VStack gap={3} py={10} textAlign="center">
      <Box
        w="76px"
        h="76px"
        borderRadius="full"
        bg={C.gold}
        color={C.ground}
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <LuTimer size={38} strokeWidth={2.2} />
      </Box>
      <Text
        as="h1"
        fontFamily={HEADING_FONT}
        fontWeight="800"
        fontSize="34px"
        lineHeight="1"
        letterSpacing="-0.02em"
        textTransform="uppercase"
      >
        Set the first record
      </Text>
      <Text fontSize="16px" color={C.textMuted} maxW="300px">
        Two to five players. Most time at the crease wins. Finished games and
        records show up here.
      </Text>
    </VStack>
  );
}

function RecordTile({
  record,
  format,
  ...rest
}: {
  icon: ReactNode;
  label: string;
  record: RecordHolder | null;
  format: (n: number) => string;
}) {
  if (!record) return <Tile {...rest} value="–" who="Not set yet" />;
  return (
    <Link href={`/crease/${record.gameId}`}>
      <Tile {...rest} value={format(record.value)} who={record.player} />
    </Link>
  );
}

function Careers({ careers }: { careers: CreaseCareer[] }) {
  const [all, setAll] = useState(false);
  const rows = all ? careers : careers.slice(0, 5);
  return (
    <VStack align="stretch" gap={0} borderRadius="18px" bg={C.surface} px={4}>
      {rows.map((c, i) => (
        <HStack
          key={c.key}
          gap={3}
          py={3}
          borderTopWidth={i ? "1px" : 0}
          borderColor={C.line}
        >
          <Initials name={c.player} fill={AVATAR_FILLS[i % AVATAR_FILLS.length]} size={40} />
          <VStack align="start" gap={0} flex="1" minW={0}>
            <Text fontSize="16px" fontWeight="500" truncate maxW="full">
              {c.player}
            </Text>
            <Text fontSize="13px" color={C.textMuted}>
              {plural(c.titles, "title")} in {plural(c.games, "game")}, {plural(c.runs, "run")}
            </Text>
          </VStack>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="20px" color={i === 0 ? C.gold : C.text}>
            {formatClock(c.bestMs)}
          </Text>
        </HStack>
      ))}
      {careers.length > rows.length && (
        <Btn
          type="button"
          onClick={() => setAll(true)}
          h="48px"
          borderTopWidth="1px"
          borderColor={C.line}
          color={C.textSoft}
          fontSize="15px"
          cursor="pointer"
        >
          Show all {careers.length} players
        </Btn>
      )}
    </VStack>
  );
}

function GameRow({ game, onPhoneOnly }: { game: CreaseSession; onPhoneOnly: boolean }) {
  const winners = winnersOf(game);
  const top = deriveView(game, 0).standings[0];
  const others = game.players.filter((p) => !winners.includes(p));
  const date = new Date(finishedAt(game)).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <Link href={`/crease/${game.id}`}>
      <HStack gap={3} px={4} py={3} minH="68px" borderRadius="16px" bg={C.surface}>
        <VStack align="start" gap={0.5} flex="1" minW={0}>
          <Text fontSize="16px" fontWeight="500" truncate maxW="full">
            {winners.join(" & ")}
            {others.length > 0 && (
              <Text as="span" color={C.textMuted} fontWeight="400">
                {" "}
                beat {others.join(", ")}
              </Text>
            )}
          </Text>
          <Text fontSize="13px" color={C.textMuted} suppressHydrationWarning>
            {date}
            {onPhoneOnly ? " · on this phone only" : ""}
          </Text>
        </VStack>
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="18px">
          {formatClock(top.totalMs)}
        </Text>
        <Box color={C.textMuted}>
          <LinkArrow />
        </Box>
      </HStack>
    </Link>
  );
}
