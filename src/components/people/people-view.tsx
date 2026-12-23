"use client";

// Everyone who plays, and what each of them has won across every game.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import Link from "next/link";
import { LuChevronDown, LuUsers } from "react-icons/lu";
import { GAME_ICONS } from "@/components/games/game-icons";
import { AVATAR_FILLS, C, HEADING_FONT, Initials } from "@/components/hold-the-crease/crease-theme";
import { BigTitle, LinkArrow, plural } from "@/components/quick-game/kit";
import { GAME_ORDER, GAMES } from "@/lib/games";
import type { Person } from "@/lib/people";

const Btn = chakra("button");
const WINS_SHOWN = 5;

export function PeopleView({ people }: { people: Person[] }) {
  const [open, setOpen] = useState<string | null>(people[0]?.titles ? people[0].key : null);
  return (
    <Box px={5} pt={5} pb={8} maxW="600px" mx="auto" w="full">
      <VStack align="stretch" gap={5}>
        <Box>
          <BigTitle>People</BigTitle>
          <Text mt={1.5} fontSize="15px" color={C.textMuted}>
            {people.length
              ? "Titles from every game, including wins as part of a team."
              : "Finish a game and everyone who played shows up here with what they’ve won."}
          </Text>
        </Box>
        {people.length > 0 && (
          <VStack align="stretch" gap={2.5}>
            {people.map((p, i) => (
              <PersonCard
                key={p.key}
                person={p}
                fill={AVATAR_FILLS[i % AVATAR_FILLS.length]}
                open={open === p.key}
                onToggle={() => setOpen(open === p.key ? null : p.key)}
              />
            ))}
          </VStack>
        )}
        <Link href="/club">
          <HStack gap={3} px={4} minH="60px" borderRadius="16px" borderWidth="1px" borderColor={C.line} color={C.textSoft}>
            <LuUsers size={20} />
            <Text flex="1" fontSize="16px">Saved names and clubs</Text>
            <LinkArrow />
          </HStack>
        </Link>
      </VStack>
    </Box>
  );
}

function PersonCard({ person: p, fill, open, onToggle }: { person: Person; fill: string; open: boolean; onToggle: () => void }) {
  const [all, setAll] = useState(false);
  const wins = all ? p.wins : p.wins.slice(0, WINS_SHOWN);
  return (
    <Box borderRadius="20px" bg={C.surface} overflow="hidden">
      <Btn type="button" onClick={onToggle} aria-expanded={open} w="full" display="flex" alignItems="center" gap={3} px={4} py={3.5} textAlign="left" cursor="pointer">
        <Initials name={p.name} fill={fill} size={46} />
        <Box flex="1" minW={0}>
          <Text fontSize="18px" fontWeight="500" truncate>{p.name}</Text>
          <Text fontSize="14px" color={C.textMuted}>{plural(p.played, "game")} played</Text>
        </Box>
        <VStack gap={0} align="end">
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="28px" lineHeight="1" color={p.titles ? C.gold : C.textMuted}>
            {p.titles}
          </Text>
          <Text fontSize="13px" color={C.textMuted}>{p.titles === 1 ? "title" : "titles"}</Text>
        </VStack>
        <Box color={C.textMuted} transform={open ? "rotate(180deg)" : undefined} transition="transform 0.2s">
          <LuChevronDown size={18} />
        </Box>
      </Btn>
      {open && (
        <VStack align="stretch" gap={4} px={4} pb={4}>
          <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2}>
            {GAME_ORDER.filter((g) => p.byGame[g].played > 0).map((g) => {
              const Icon = GAME_ICONS[g];
              return (
                <Box key={g} p={3} borderRadius="14px" bg={C.raised}>
                  <HStack gap={1.5} color={C.gold}>
                    <Icon size={16} />
                    <Text fontSize="13px" color={C.textSoft} truncate>{GAMES[g].name}</Text>
                  </HStack>
                  <Text mt={1} fontSize="15px">
                    Won {p.byGame[g].titles} of {p.byGame[g].played}
                  </Text>
                </Box>
              );
            })}
          </Grid>
          {p.matchesPlayed > 0 && (
            <Text fontSize="14px" color={C.textSoft}>
              {p.matchesWon} of {p.matchesPlayed} matches won in cups and series.
            </Text>
          )}
          {wins.length > 0 && (
            <VStack align="stretch" gap={0}>
              {wins.map((w) => (
                <Link key={w.id} href={w.href}>
                  <HStack gap={3} minH="52px" py={2} borderTopWidth="1px" borderColor={C.line}>
                    <Box flex="1" minW={0}>
                      <Text fontSize="15px" truncate>{w.name}</Text>
                      <Text fontSize="13px" color={C.textMuted} truncate suppressHydrationWarning>
                        {new Date(w.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                        {w.with ? `, with ${w.with}` : ""}
                      </Text>
                    </Box>
                    <Box color={C.textMuted}><LinkArrow /></Box>
                  </HStack>
                </Link>
              ))}
              {p.wins.length > wins.length && (
                <Btn type="button" onClick={() => setAll(true)} minH="44px" fontSize="14px" color={C.textSoft} cursor="pointer">
                  Show all {p.wins.length} wins
                </Btn>
              )}
            </VStack>
          )}
        </VStack>
      )}
    </Box>
  );
}
