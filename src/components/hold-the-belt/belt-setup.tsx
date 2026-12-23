"use client";

import { Box, chakra, Grid, Heading, HStack, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { LuPlay, LuShuffle, LuSwords } from "react-icons/lu";
import {
  DrawList,
  PlayerPicker,
  PrimaryButton,
  SectionTitle,
  ShuffleButton,
  TopBar,
  useGo,
} from "@/components/quick-game/kit";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  HEADING_FONT,
} from "@/components/hold-the-crease/crease-theme";
import { BeltStore, beltName } from "@/lib/hold-the-belt/belt-store";
import { shuffle } from "@/lib/hold-the-crease/engine";

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 8;
const STREAKS = [2, 3, 4, 5];
const CAPS = [8, 12, 16, 20, 30];

const Btn = chakra("button");

export function BeltSetup({ regulars = [] }: { regulars?: string[] }) {
  const [step, setStep] = useState<"form" | "draw">("form");
  const [players, setPlayers] = useState<string[]>([]);
  const [target, setTarget] = useState(3);
  const [cap, setCap] = useState(12);
  const [order, setOrder] = useState<string[]>([]);
  const [deal, setDeal] = useState(0);
  const [starting, go] = useGo();

  const missing = MIN_PLAYERS - players.length;
  const draw = () => {
    setOrder(shuffle(players));
    setDeal((d) => d + 1);
    setStep("draw");
  };
  const start = () => {
    if (starting) return;
    const session = BeltStore.create({
      name: beltName(),
      players: order,
      targetStreak: target,
      gameCap: cap,
    });
    go(() => `/belt/${session.id}`);
  };

  if (step === "draw") {
    return (
      <CreaseScreen>
        <TopBar onBack={() => setStep("form")} label={`${target} in a row wins`} />
        <VStack align="stretch" gap={1} pt={4} pb={5}>
          <Heading
            fontFamily={HEADING_FONT}
            fontWeight="800"
            fontSize="34px"
            lineHeight="1.02"
            textTransform="uppercase"
            letterSpacing="-0.02em"
          >
            Who starts
          </Heading>
          <Text fontSize="15px" color={C.textMuted}>
            Drawn at random. Not happy? Shuffle again.
          </Text>
        </VStack>
        <Box pb={6}>
          <DrawList
            key={deal}
            order={order}
            players={order}
            describe={(i) =>
              i === 0
                ? "Starts with the belt"
                : i === 1
                  ? "First challenger"
                  : i === 2
                    ? "Next in line"
                    : `Waiting, ${i - 1} in the queue`
            }
          />
        </Box>
        <CreaseFooter>
          <HStack gap={2.5}>
            <ShuffleButton onClick={draw} />
            <PrimaryButton onClick={start} busy={starting && "Starting"}>
              <LuPlay size={20} />
              Start the game
            </PrimaryButton>
          </HStack>
        </CreaseFooter>
      </CreaseScreen>
    );
  }

  return (
    <CreaseScreen>
      <TopBar href="/belt" label="New game" />

      <VStack gap={1.5} pt={2} pb={5} textAlign="center">
        <Box w="60px" h="60px" borderRadius="full" bg={C.gold} color={C.ground} display="grid" placeItems="center">
          <LuSwords size={30} strokeWidth={2.2} />
        </Box>
        <Heading
          as="h1"
          fontFamily={HEADING_FONT}
          fontWeight="800"
          fontSize="32px"
          lineHeight="1"
          letterSpacing="-0.02em"
          textTransform="uppercase"
          mt={1}
        >
          Hold the Belt
        </Heading>
        <Text fontSize="15px" color={C.textMuted}>
          Winner stays on, loser joins the queue.
        </Text>
      </VStack>

      <VStack align="stretch" gap={6} pb={6}>
        <PlayerPicker
          players={players}
          onChange={setPlayers}
          regulars={regulars}
          max={MAX_PLAYERS}
          hint={`${MIN_PLAYERS}–${MAX_PLAYERS} players. Best with 3 to 5.`}
        />

        <VStack align="stretch" gap={2.5}>
          <SectionTitle>Wins in a row</SectionTitle>
          <Choices label="Wins in a row" options={STREAKS} value={target} onChange={setTarget} />
          <Text fontSize="13px" color={C.textMuted}>
            Win {target} games back to back and the belt is yours.
          </Text>
        </VStack>

        <VStack align="stretch" gap={2.5}>
          <SectionTitle>Most games</SectionTitle>
          <Choices label="Most games" options={CAPS} value={cap} onChange={setCap} />
          <Text fontSize="13px" color={C.textMuted}>
            If nobody has done it after {cap} games, the longest run wins.
          </Text>
        </VStack>
      </VStack>

      <CreaseFooter>
        <PrimaryButton onClick={draw} disabled={missing > 0}>
          <LuShuffle size={22} />
          {missing > 0
            ? `Add ${missing} more player${missing === 1 ? "" : "s"}`
            : "Draw who starts"}
        </PrimaryButton>
      </CreaseFooter>
    </CreaseScreen>
  );
}

function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: number[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <Grid
      templateColumns={`repeat(${options.length}, minmax(0, 1fr))`}
      gap={1.5}
      p={1}
      borderRadius="14px"
      bg={C.surface}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((n) => {
        const on = n === value;
        return (
          <Btn
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(n)}
            h="44px"
            borderRadius="10px"
            bg={on ? C.gold : "transparent"}
            color={on ? C.ground : C.textSoft}
            fontFamily={HEADING_FONT}
            fontWeight={on ? "800" : "700"}
            fontSize="16px"
            cursor="pointer"
          >
            {n}
          </Btn>
        );
      })}
    </Grid>
  );
}
