"use client";

// The home of Hold the Belt: who holds it right now, records, careers and every
// past game. Merges games saved to the account with decided ones still only on
// this phone (and uploads those in the background).

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LuCrown, LuFlame, LuPlus, LuSwords, LuTrophy, LuZap } from "react-icons/lu";
import { saveBeltGameAction } from "@/app/belt/actions";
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
  UnfinishedRow,
} from "@/components/quick-game/kit";
import { BRAND } from "@/lib/brand";
import { BeltStore } from "@/lib/hold-the-belt/belt-store";
import { deriveView } from "@/lib/hold-the-belt/engine";
import {
  type BeltCareer,
  type BeltRecords,
  championOf,
  deriveRecords,
  finishedAt,
  isFinished,
  type RecordHolder,
} from "@/lib/hold-the-belt/records";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { BeltArt } from "./belt-art";

const Btn = chakra("button");
const FIRST_PAGE = 8;

interface LocalGames {
  /** Decided here but not saved to the account yet. */
  unsaved: BeltSession[];
  unfinished: BeltSession[];
}

function readLocal(): LocalGames {
  const all = BeltStore.listLocal();
  return {
    unsaved: all.filter((s) => isFinished(s) && !BeltStore.isSynced(s.id)),
    unfinished: all
      .filter((s) => !isFinished(s))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  };
}

export function BeltHub({ saved }: { saved: BeltSession[] }) {
  const [local, setLocal] = useState<LocalGames | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const found = readLocal();
    setLocal(found);
    // Failures simply stay on the phone and are tried again on the next visit.
    (async () => {
      for (const game of found.unsaved) {
        try {
          const { ok } = await saveBeltGameAction(game);
          if (ok) BeltStore.markSynced(game.id);
        } catch {
          return; // no signal
        }
      }
    })();
  }, []);

  const savedIds = useMemo(() => new Set(saved.map((g) => g.id)), [saved]);
  const games = useMemo(() => {
    // This phone's version wins: it may have been edited since it was saved.
    const here = new Set(
      [...(local?.unsaved ?? []), ...(local?.unfinished ?? [])].map((g) => g.id),
    );
    return [...saved.filter((g) => !here.has(g.id)), ...(local?.unsaved ?? [])].sort(
      (a, b) => finishedAt(b) - finishedAt(a),
    );
  }, [saved, local]);
  const records = useMemo(() => deriveRecords(games), [games]);
  const visible = showAll ? games : games.slice(0, FIRST_PAGE);

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href="/" label={`${BRAND.name} home`} />
        <Eyebrow>Hold the Belt</Eyebrow>
      </HStack>

      <VStack align="stretch" gap={7} pt={3} pb={8}>
        {records.reigning ? (
          <Holder reigning={records.reigning} />
        ) : (
          local && <EmptyHero />
        )}

        {!!local?.unfinished.length && (
          <Section title="Still in progress">
            {local.unfinished.map((g) => (
              <UnfinishedRow
                key={g.id}
                href={`/belt/${g.id}`}
                title={g.players.join(", ")}
                detail={`${plural(g.results.length, "game")} played`}
                onDiscard={() => {
                  BeltStore.remove(g.id);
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
              <RecordTile icon={<LuFlame size={18} />} label="Longest run" record={records.longestReign} />
              <RecordTile icon={<LuTrophy size={18} />} label="Most wins" record={records.mostWins} />
              <RecordTile icon={<LuCrown size={18} />} label="Titles in a row" record={records.titlesInARow} />
              <Tile
                icon={<LuZap size={18} />}
                label="Belts snatched"
                value={records.mostTakeovers ? String(records.mostTakeovers.value) : "–"}
                who={records.mostTakeovers?.player ?? "Not set yet"}
              />
            </Grid>
          </Section>
        )}

        {records.careers.length > 0 && (
          <Section title="Players" aside="Titles">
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
        <PrimaryLink href="/belt/new" icon={<LuPlus size={20} />}>
          New game
        </PrimaryLink>
      </CreaseFooter>
    </CreaseScreen>
  );
}

const longDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Holder({ reigning }: { reigning: NonNullable<BeltRecords["reigning"]> }) {
  return (
    <Link href={`/belt/${reigning.gameId}`}>
      <VStack gap={1} pt={5} px={4} borderRadius="24px" overflow="hidden" bg={C.gold} color={C.ground} textAlign="center">
        <BeltArt onGold />
        <Text
          as="h1"
          mt={1}
          fontFamily={HEADING_FONT}
          fontWeight="800"
          fontSize={reigning.player.length > 9 ? "36px" : "52px"}
          lineHeight="1"
          letterSpacing="-0.03em"
          lineClamp={2}
        >
          {reigning.player}
        </Text>
        <Text fontSize="17px" fontWeight="500">
          holds the belt
        </Text>
        <HStack mt={4} mx={-4} px={4} minH="52px" bg={C.goldDeep} alignSelf="stretch" justify="center" gap={1.5}>
          <Text fontSize="14px" fontWeight="500" suppressHydrationWarning>
            {reigning.titlesInARow > 1
              ? `Champion ${reigning.titlesInARow} games in a row`
              : `Since ${longDate(reigning.at)}`}
          </Text>
          <LinkArrow />
        </HStack>
      </VStack>
    </Link>
  );
}

function EmptyHero() {
  return (
    <VStack gap={3} py={8} textAlign="center">
      <BeltArt />
      <BigTitle>No champion yet</BigTitle>
      <Text fontSize="16px" color={C.textMuted} maxW="300px">
        Three to eight players. Winner stays on, and a run of wins takes the belt.
        Champions and records show up here.
      </Text>
    </VStack>
  );
}

function RecordTile({
  record,
  ...rest
}: {
  icon: ReactNode;
  label: string;
  record: RecordHolder | null;
}) {
  if (!record) return <Tile {...rest} value="–" who="Not set yet" />;
  return (
    <Link href={`/belt/${record.gameId}`}>
      <Tile {...rest} value={String(record.value)} who={record.player} />
    </Link>
  );
}

function Careers({ careers }: { careers: BeltCareer[] }) {
  const [all, setAll] = useState(false);
  const rows = all ? careers : careers.slice(0, 5);
  return (
    <VStack align="stretch" gap={0} borderRadius="18px" bg={C.surface} px={4}>
      {rows.map((c, i) => (
        <HStack key={c.key} gap={3} py={3} borderTopWidth={i ? "1px" : 0} borderColor={C.line}>
          <Initials name={c.player} fill={AVATAR_FILLS[i % AVATAR_FILLS.length]} size={40} />
          <VStack align="start" gap={0} flex="1" minW={0}>
            <Text fontSize="16px" fontWeight="500" truncate maxW="full">
              {c.player}
            </Text>
            <Text fontSize="13px" color={C.textMuted}>
              {c.wins} won, {c.losses} lost, best run {c.bestReign}
            </Text>
          </VStack>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px" color={i === 0 ? C.gold : C.text}>
            {c.titles}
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

function GameRow({ game, onPhoneOnly }: { game: BeltSession; onPhoneOnly: boolean }) {
  const champion = championOf(game);
  const best = deriveView(game).standings.find((s) => s.player === champion)?.longestReign ?? 0;
  return (
    <Link href={`/belt/${game.id}`}>
      <HStack gap={3} px={4} py={3} minH="68px" borderRadius="16px" bg={C.surface}>
        <Box color={C.gold}>
          <LuSwords size={20} />
        </Box>
        <VStack align="start" gap={0.5} flex="1" minW={0}>
          <Text fontSize="16px" fontWeight="500" truncate maxW="full">
            {champion}
            <Text as="span" color={C.textMuted} fontWeight="400">
              {" "}
              beat {game.players.filter((p) => p !== champion).join(", ")}
            </Text>
          </Text>
          <Text fontSize="13px" color={C.textMuted} suppressHydrationWarning>
            {longDate(finishedAt(game))}, {best} in a row
            {onPhoneOnly ? ", on this phone only" : ""}
          </Text>
        </VStack>
        <Box color={C.textMuted}>
          <LinkArrow />
        </Box>
      </HStack>
    </Link>
  );
}
