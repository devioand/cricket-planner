"use client";

import { Box, chakra, Grid, Heading, HStack, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LuChevronLeft,
  LuCrown,
  LuPlay,
  LuPlus,
  LuShuffle,
  LuTimer,
  LuX,
} from "react-icons/lu";
import { CreaseStore } from "@/lib/hold-the-crease/crease-store";
import { shuffle } from "@/lib/hold-the-crease/engine";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
  Initials,
  fillFor,
} from "./crease-theme";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 5;
const MAX_NAME = 12;
const CAP_OPTIONS = [3, 5, 6, 8, 10]; // minutes
const RUN_BONUS_SECONDS = 3;

const Btn = chakra("button");
const Input = chakra("input");

export function CreaseSetup() {
  const router = useRouter();
  const [step, setStep] = useState<"form" | "draw">("form");
  const [players, setPlayers] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rounds, setRounds] = useState(2);
  const [capOn, setCapOn] = useState(true);
  const [capMin, setCapMin] = useState(6);
  const [leaderLast, setLeaderLast] = useState(true);
  const [runBonus, setRunBonus] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [deal, setDeal] = useState(0);
  const [starting, setStarting] = useState(false);

  const full = players.length >= MAX_PLAYERS;
  const ready = players.length >= MIN_PLAYERS;

  const addPlayer = () => {
    const name = draft.trim();
    if (!name) return setError("Type a name first");
    if (players.some((p) => p.toLowerCase() === name.toLowerCase()))
      return setError(`${name} is already in`);
    if (full) return setError(`${MAX_PLAYERS} players max`);
    setPlayers([...players, name]);
    setDraft("");
    setError(null);
  };

  const draw = () => {
    setOrder(shuffle(players));
    setDeal((d) => d + 1);
    setStep("draw");
  };

  const start = () => {
    if (starting) return;
    setStarting(true);
    const date = new Date().toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
    const session = CreaseStore.create({
      name: `Hold the Crease · ${date}`,
      players,
      order,
      rounds,
      capSeconds: capOn ? capMin * 60 : null,
      runBonusSeconds: runBonus ? RUN_BONUS_SECONDS : 0,
      leaderBatsLast: leaderLast,
    });
    router.push(`/crease/${session.id}`);
  };

  if (step === "draw") {
    return (
      <CreaseScreen>
        <TopBar
          onBack={() => setStep("form")}
          label={rounds > 1 ? `Round 1 of ${rounds}` : "One round"}
        />
        <VStack align="stretch" gap={1} pt={4} pb={5}>
          <Heading
            fontFamily={HEADING_FONT}
            fontWeight="800"
            fontSize="34px"
            lineHeight="1.02"
            textTransform="uppercase"
            letterSpacing="-0.02em"
          >
            Batting order
          </Heading>
          <Text fontSize="15px" color={C.textMuted}>
            Random for round 1. Not happy? Shuffle again.
          </Text>
        </VStack>

        <VStack align="stretch" gap={2.5} key={deal}>
          {order.map((p, i) => {
            const first = i === 0;
            const sub =
              i === 0
                ? "First in. Sets the time to beat"
                : i === order.length - 1
                  ? "Last in. Bats knowing the target"
                  : `In at number ${i + 1}`;
            return (
              <HStack
                key={p}
                gap={3.5}
                h="76px"
                px={4}
                borderRadius="18px"
                bg={first ? C.gold : C.surface}
                borderWidth="1px"
                borderColor={first ? C.gold : C.line}
                className="crease-deal"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <Text
                  fontFamily={HEADING_FONT}
                  fontWeight="800"
                  fontSize="32px"
                  w="30px"
                  color={first ? C.ground : C.rose}
                >
                  {i + 1}
                </Text>
                <Initials name={p} fill={fillFor(players, p)} />
                <VStack align="start" gap={0} minW={0}>
                  <Text
                    fontSize="18px"
                    fontWeight="500"
                    color={first ? C.ground : C.text}
                    truncate
                  >
                    {p}
                  </Text>
                  <Text fontSize="13px" color={first ? C.goldInk : C.textMuted}>
                    {sub}
                  </Text>
                </VStack>
              </HStack>
            );
          })}
          {rounds > 1 && leaderLast && (
            <HStack
              gap={3}
              align="start"
              mt={2}
              p={4}
              borderRadius="16px"
              borderWidth="1px"
              borderStyle="dashed"
              borderColor={C.lineStrong}
            >
              <Box color={C.gold} pt="2px">
                <LuCrown size={18} />
              </Box>
              <Text fontSize="14px" lineHeight="1.45" color={C.textSoft}>
                From round 2 the order flips: whoever leads bats last and knows
                exactly what to beat.
              </Text>
            </HStack>
          )}
        </VStack>

        <CreaseFooter>
          <HStack gap={2.5}>
            <Btn
              type="button"
              onClick={() => {
                setOrder(shuffle(players));
                setDeal((d) => d + 1);
              }}
              aria-label="Shuffle again"
              w="58px"
              h="58px"
              flexShrink={0}
              borderRadius="18px"
              borderWidth="1px"
              borderColor={C.lineStrong}
              bg={C.surface}
              color={C.text}
              display="flex"
              alignItems="center"
              justifyContent="center"
              cursor="pointer"
            >
              <LuShuffle size={22} />
            </Btn>
            <PrimaryButton onClick={start} disabled={starting}>
              <LuPlay size={20} />
              <VStack gap={0}>
                <span>Start the game</span>
                <Text as="span" fontFamily="body" fontSize="12px" fontWeight="500" textTransform="none" letterSpacing="0">
                  {order[0]} to the crease
                </Text>
              </VStack>
            </PrimaryButton>
          </HStack>
        </CreaseFooter>
        <DealKeyframes />
      </CreaseScreen>
    );
  }

  return (
    <CreaseScreen>
      <TopBar href="/" label="New game" />

      <VStack gap={1.5} pt={2} pb={5} textAlign="center">
        <Box
          w="60px"
          h="60px"
          borderRadius="full"
          bg={C.gold}
          color={C.ground}
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          <LuTimer size={30} strokeWidth={2.2} />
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
          Hold the Crease
        </Heading>
        <Text fontSize="15px" color={C.textMuted}>
          Stay in. Outlast everyone. Most time at the crease wins.
        </Text>
      </VStack>

      <VStack align="stretch" gap={5} pb={6}>
        {/* Players */}
        <VStack align="stretch" gap={2.5}>
          <HStack justify="space-between" align="baseline">
            <SectionTitle>Players</SectionTitle>
            <Text fontSize="13px" color={C.textMuted}>
              {players.length} of {MAX_PLAYERS}
            </Text>
          </HStack>
          {players.length > 0 && (
            <HStack gap={2} wrap="wrap">
              {players.map((p) => (
                <HStack
                  key={p}
                  gap={2}
                  h="44px"
                  pl="6px"
                  pr="4px"
                  borderRadius="full"
                  bg={C.surface}
                  borderWidth="1px"
                  borderColor={C.line}
                  fontSize="15px"
                >
                  <Initials name={p} fill={fillFor(players, p)} size={32} />
                  <Text>{p}</Text>
                  <Btn
                    type="button"
                    aria-label={`Remove ${p}`}
                    onClick={() => setPlayers(players.filter((x) => x !== p))}
                    w="36px"
                    h="36px"
                    borderRadius="full"
                    color={C.textMuted}
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    cursor="pointer"
                    _hover={{ bg: C.raised }}
                  >
                    <LuX size={16} />
                  </Btn>
                </HStack>
              ))}
            </HStack>
          )}
          {!full && (
            <chakra.form
              display="flex"
              gap={2}
              onSubmit={(e) => {
                e.preventDefault();
                addPlayer();
              }}
            >
              <Input
                aria-label="Player name"
                placeholder={players.length === 0 ? "First player’s name" : "Add another player"}
                value={draft}
                maxLength={MAX_NAME}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
                flex="1"
                minW={0}
                h="48px"
                px={4}
                borderRadius="14px"
                bg={C.surface}
                borderWidth="1px"
                borderColor={error ? C.rose : C.line}
                color={C.text}
                fontSize="16px"
                outline="none"
                _placeholder={{ color: C.roseSoft }}
                _focusVisible={{ borderColor: C.gold }}
              />
              <Btn
                type="submit"
                h="48px"
                px={4}
                borderRadius="14px"
                borderWidth="1px"
                borderStyle="dashed"
                borderColor={C.rose}
                color={C.textSoft}
                display="flex"
                alignItems="center"
                gap={1.5}
                fontSize="15px"
                cursor="pointer"
              >
                <LuPlus size={16} />
                Add
              </Btn>
            </chakra.form>
          )}
          <Text fontSize="13px" color={error ? C.roseSoft : C.textMuted} role={error ? "alert" : undefined}>
            {error ?? `${MIN_PLAYERS}–${MAX_PLAYERS} players. Everyone else bowls and fields.`}
          </Text>
        </VStack>

        {/* Rounds */}
        <VStack align="stretch" gap={2.5}>
          <SectionTitle>Rounds</SectionTitle>
          <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap={1.5} p={1} borderRadius="14px" bg={C.surface} role="radiogroup" aria-label="Rounds">
            {[1, 2, 3].map((r) => (
              <Btn
                key={r}
                type="button"
                role="radio"
                aria-checked={rounds === r}
                onClick={() => setRounds(r)}
                h="44px"
                borderRadius="10px"
                bg={rounds === r ? C.gold : "transparent"}
                color={rounds === r ? C.ground : C.textSoft}
                fontFamily={HEADING_FONT}
                fontWeight={rounds === r ? "800" : "700"}
                fontSize="16px"
                cursor="pointer"
              >
                {r}
              </Btn>
            ))}
          </Grid>
          <Text fontSize="13px" color={C.textMuted}>
            {rounds === 1
              ? "Everyone bats once."
              : `Everyone bats ${rounds === 2 ? "twice" : "three times"}. Times add up.`}
          </Text>
        </VStack>

        {/* House rules */}
        <Box borderRadius="16px" bg={C.surface} borderWidth="1px" borderColor={C.line}>
          <Box px={4} pt={3.5} pb={1}>
            <SectionTitle>House rules</SectionTitle>
          </Box>
          <ToggleRow
            label="Time cap"
            helper={capOn ? `Hit ${capMin}:00 and you carried the bat` : "No limit on one innings"}
            on={capOn}
            onToggle={() => setCapOn(!capOn)}
          />
          {capOn && (
            <Grid templateColumns="repeat(5, minmax(0, 1fr))" gap={1.5} px={4} pb={3} role="radiogroup" aria-label="Time cap minutes">
              {CAP_OPTIONS.map((m) => (
                <Btn
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={capMin === m}
                  onClick={() => setCapMin(m)}
                  h="44px"
                  borderRadius="12px"
                  borderWidth="1px"
                  borderColor={capMin === m ? C.gold : C.line}
                  bg={capMin === m ? C.gold : "transparent"}
                  color={capMin === m ? C.ground : C.textSoft}
                  fontFamily={HEADING_FONT}
                  fontWeight="700"
                  fontSize="15px"
                  cursor="pointer"
                >
                  {m}
                  <Box as="span" fontFamily="body" fontWeight="400" fontSize="12px">
                    m
                  </Box>
                </Btn>
              ))}
            </Grid>
          )}
          <Divider />
          <ToggleRow
            label="Leader bats last"
            helper={rounds > 1 ? "From round 2, chase a known time" : "Kicks in with 2+ rounds"}
            on={leaderLast}
            onToggle={() => setLeaderLast(!leaderLast)}
          />
          <Divider />
          <ToggleRow
            label="Runs add seconds"
            helper={`+${RUN_BONUS_SECONDS}s per run, so blocking isn’t enough`}
            on={runBonus}
            onToggle={() => setRunBonus(!runBonus)}
          />
        </Box>
      </VStack>

      <CreaseFooter>
        <PrimaryButton onClick={draw} disabled={!ready}>
          <LuShuffle size={22} />
          {ready ? "Draw batting order" : `Add ${MIN_PLAYERS - players.length} more player${MIN_PLAYERS - players.length === 1 ? "" : "s"}`}
        </PrimaryButton>
      </CreaseFooter>
    </CreaseScreen>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function TopBar({
  href,
  onBack,
  label,
}: {
  href?: string;
  onBack?: () => void;
  label: string;
}) {
  const icon = <LuChevronLeft size={20} />;
  const style = {
    w: "44px",
    h: "44px",
    borderRadius: "full",
    borderWidth: "1px",
    borderColor: C.line,
    bg: C.surface,
    color: C.text,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  } as const;
  return (
    <HStack justify="space-between" pb={2}>
      {href ? (
        <Link href={href} aria-label="Back">
          <Box {...style}>{icon}</Box>
        </Link>
      ) : (
        <Btn type="button" aria-label="Back" onClick={onBack} {...style}>
          {icon}
        </Btn>
      )}
      <Eyebrow>{label}</Eyebrow>
      <Box w="44px" />
    </HStack>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      fontFamily={HEADING_FONT}
      fontWeight="700"
      fontSize="14px"
      letterSpacing="0.06em"
      textTransform="uppercase"
    >
      {children}
    </Text>
  );
}

function Divider() {
  return <Box h="1px" bg={C.line} mx={4} />;
}

function ToggleRow({
  label,
  helper,
  on,
  onToggle,
}: {
  label: string;
  helper: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <Btn
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      w="full"
      display="flex"
      alignItems="center"
      justifyContent="space-between"
      gap={3}
      px={4}
      py={2.5}
      minH="56px"
      textAlign="left"
      cursor="pointer"
      color={C.text}
    >
      <VStack align="start" gap={0.5}>
        <Text fontSize="15px">{label}</Text>
        <Text fontSize="13px" color={C.textMuted}>
          {helper}
        </Text>
      </VStack>
      <Box
        as="span"
        position="relative"
        w="46px"
        h="28px"
        flexShrink={0}
        borderRadius="full"
        bg={on ? C.gold : C.line}
        transition="background 0.2s"
      >
        <Box
          as="span"
          position="absolute"
          top="3px"
          left={on ? "21px" : "3px"}
          w="22px"
          h="22px"
          borderRadius="full"
          bg={on ? C.ground : C.roseSoft}
          transition="left 0.2s"
        />
      </Box>
    </Btn>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  bg = C.gold,
  color = C.ground,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  bg?: string;
  color?: string;
}) {
  return (
    <Btn
      type="button"
      onClick={onClick}
      disabled={disabled}
      flex="1"
      w="full"
      h="58px"
      borderRadius="18px"
      bg={bg}
      color={color}
      display="flex"
      alignItems="center"
      justifyContent="center"
      gap={2.5}
      fontFamily={HEADING_FONT}
      fontWeight="800"
      fontSize="18px"
      letterSpacing="0.02em"
      textTransform="uppercase"
      cursor="pointer"
      _disabled={{ bg: C.raised, color: C.textMuted, cursor: "not-allowed" }}
      _active={{ transform: "scale(0.98)" }}
    >
      {children}
    </Btn>
  );
}

function DealKeyframes() {
  return (
    <style>{`
      @keyframes creaseDeal { from { transform: translateY(18px) scale(.96); opacity: .2 } to { transform: none; opacity: 1 } }
      .crease-deal { animation: creaseDeal .45s cubic-bezier(.2,.8,.2,1) both }
      @media (prefers-reduced-motion: reduce) { .crease-deal { animation: none } }
    `}</style>
  );
}
