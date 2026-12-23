"use client";

import { Box, HStack, Text, VStack } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { LuCheck, LuRotateCcw, LuShare2 } from "react-icons/lu";
import { toaster } from "@/components/ui/toaster";
import { BigTitle, HomeButton, PrimaryButton, PrimaryLink } from "@/components/quick-game/kit";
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
  nextPaint,
  nodeToPng,
  shareOrDownloadImage,
  slugify,
} from "@/components/tournaments/share/capture";
import { TrophyBadge } from "@/components/trophies/trophy-badge";
import { getSeriesWins } from "@/contexts/tournament-context/algorithms/series";
import type { TournamentState } from "@/contexts/tournament-context/types";
import { orderedMatches } from "@/lib/cup/match-day";
import { GAMES, matchGameOf } from "@/lib/games";
import { joinNames, membersOf } from "@/lib/teams";
import { ChampionCard } from "./champion-card";
import { Quiet, TextButton } from "./match-screen";
import { FixResult } from "./schedule";

export function ChampionScreen({
  id,
  name,
  state,
  winner,
  readOnly,
  onSave,
  onReopen,
  onDetails,
}: {
  id: string;
  name: string;
  state: TournamentState;
  winner: string;
  readOnly: boolean;
  onSave: () => Promise<boolean>;
  onReopen: (matchId: string) => void;
  onDetails: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"save" | "share" | null>(null);
  const kind = matchGameOf(state.algorithm);
  const players = membersOf(winner, state.members);
  const names = joinNames(players);
  const last = orderedMatches(state).filter((m) => m.status === "completed").pop();
  const isSeries = kind === "score";
  const wins = isSeries ? getSeriesWins(state.matches, state.teams as [string, string]) : null;
  const how = wins
    ? `${wins[winner]}–${Math.min(...Object.values(wins))} in games`
    : last?.isPlayoff && last.result
      ? last.result.margin
        ? `Won the final by ${last.result.margin} ${
            last.result.margin === 1 ? last.result.marginType?.slice(0, -1) : last.result.marginType
          }`
        : "Won the final on a tie-break"
      : "Top of the table";

  // Only for a win that just happened, not each time an old game is opened.
  useEffect(() => {
    if (readOnly || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    import("canvas-confetti").then(({ default: confetti }) =>
      confetti({ particleCount: 140, spread: 85, origin: { y: 0.35 }, colors: [C.gold, C.text, C.roseSoft] }),
    ).catch(() => {});
  }, [readOnly]);

  const save = async () => {
    setBusy("save");
    const ok = await onSave();
    setBusy(null);
    if (!ok)
      toaster.create({
        type: "error",
        title: "Couldn’t save. The win is safe on this phone, so try again when you have signal.",
      });
  };
  const share = async () => {
    if (!card.current) return;
    setBusy("share");
    try {
      await nextPaint();
      const { shared } = await shareOrDownloadImage(
        await nodeToPng(card.current),
        `${slugify(name)}-champion.png`,
        { title: name, text: `${names} won ${name}` },
      );
      if (!shared) toaster.create({ type: "success", title: "Image saved" });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        toaster.create({ type: "error", title: "Couldn’t make the image. Try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <CreaseScreen bg={C.groundGold}>
      <HStack justify="space-between" minH="44px">
        <HomeButton href={GAMES[kind].path} label={`${GAMES[kind].name} home`} />
        <Text fontSize="15px" color={C.textMuted} truncate>
          {name}
        </Text>
      </HStack>
      <VStack flex="1" justify="center" gap={2.5} pt={2} pb={6} textAlign="center">
        <TrophyBadge config={state.trophy ?? { shape: "classic", metal: "gold" }} size="md" showWonBy={false} />
        <Eyebrow color={C.gold}>{players.length > 1 ? "Champions" : "Champion"}</Eyebrow>
        <BigTitle size={names.length > 16 ? "38px" : names.length > 8 ? "50px" : "68px"}>{names}</BigTitle>
        <Text fontSize="17px" color={C.textSoft}>
          {how}
        </Text>
        <VStack align="stretch" gap={2} mt={3} w="full" maxW="320px">
          {players.map((p, i) => (
            <HStack key={p} gap={3} px={3} minH="56px" borderRadius="16px" bg="rgba(223,185,88,0.12)">
              <Initials name={p} fill={AVATAR_FILLS[i % AVATAR_FILLS.length]} size={36} />
              <Text flex="1" textAlign="left" fontSize="16px" fontWeight="500" truncate>
                {p}
              </Text>
              <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="15px" color={C.gold}>
                {readOnly ? "Title won" : "+1 title"}
              </Text>
            </HStack>
          ))}
        </VStack>
        <VStack align="stretch" gap={1.5} w="full" maxW="320px" mt={2}>
          <Quiet onClick={share} busy={busy === "share" && "Making the image"}>
            <LuShare2 size={18} /> Share
          </Quiet>
          <TextButton onClick={onDetails}>{isSeries ? "See every game" : "See matches and table"}</TextButton>
          {!readOnly && last && <FixResult state={state} match={last} onReopen={() => onReopen(last.id)} />}
        </VStack>
      </VStack>
      <CreaseFooter bg={C.groundGold}>
        <VStack align="stretch" gap={2.5}>
          {readOnly ? (
            <PrimaryLink href={`${GAMES[kind].path}/new?again=${id}`} icon={<LuRotateCcw size={20} />}>
              Play again
            </PrimaryLink>
          ) : (
            <PrimaryButton onClick={save} busy={busy === "save" && "Saving"}>
              <LuCheck size={22} /> Save the win
            </PrimaryButton>
          )}
        </VStack>
      </CreaseFooter>
      <Box position="fixed" top={0} left="-99999px" pointerEvents="none" aria-hidden>
        <ChampionCard ref={card} name={name} state={state} winner={winner} how={how} />
      </Box>
    </CreaseScreen>
  );
}
