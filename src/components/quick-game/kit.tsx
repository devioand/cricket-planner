"use client";

// Screen pieces shared by the quick games (Hold the Crease, Hold the Belt). Both
// use the floodlit look from hold-the-crease/crease-theme.

import { Box, chakra, Heading, HStack, Spinner, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useState, useTransition } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { LuChevronLeft, LuChevronRight, LuHouse, LuPlay, LuPlus, LuShuffle, LuX } from "react-icons/lu";
import { toaster } from "@/components/ui/toaster";
import {
  C,
  Eyebrow,
  fillFor,
  HEADING_FONT,
  Initials,
} from "@/components/hold-the-crease/crease-theme";

const Btn = chakra("button");
const Input = chakra("input");

/** An icon inside a link that turns into a spinner while the page loads. */
export function LinkIcon({ size, children }: { size: number; children: ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <Spinner boxSize={`${size}px`} borderWidth="2px" flexShrink={0} aria-label="Loading" /> : children;
}

export function LinkArrow({ size = 18 }: { size?: number }) {
  return (
    <LinkIcon size={size}>
      <LuChevronRight size={size} style={{ flexShrink: 0 }} />
    </LinkIcon>
  );
}

/** What a working button shows instead of its label. */
export function BusyLabel({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <>
      <Spinner boxSize={`${size}px`} borderWidth="2.5px" flexShrink={0} />
      {children}
    </>
  );
}

/** Move to a page, knowing whether it is still loading. */
export function useGo(): [boolean, (href: () => string) => void] {
  const router = useRouter();
  const [going, startTransition] = useTransition();
  return [going, (href) => startTransition(() => router.push(href()))];
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Round house button: back to the app, or to this game's own home. */
export function HomeButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label}>
      <Box
        w="44px"
        h="44px"
        borderRadius="full"
        borderWidth="1px"
        borderColor={C.line}
        bg={C.surface}
        color={C.text}
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <LinkIcon size={18}>
          <LuHouse size={18} />
        </LinkIcon>
      </Box>
    </Link>
  );
}

export function TopBar({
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
          <Box {...style}>
            <LinkIcon size={20}>{icon}</LinkIcon>
          </Box>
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

export function BigTitle({ children, size = "34px" }: { children: ReactNode; size?: string }) {
  return (
    <Heading
      fontFamily={HEADING_FONT}
      fontWeight="800"
      fontSize={size}
      lineHeight="1.02"
      letterSpacing="-0.02em"
      textTransform="uppercase"
      color={C.text}
    >
      {children}
    </Heading>
  );
}

export function SectionTitle({ children }: { children: string }) {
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

export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <VStack as="section" align="stretch" gap={2.5}>
      <HStack justify="space-between" align="baseline">
        <Text as="h2" fontFamily={HEADING_FONT} fontWeight="700" fontSize="18px">
          {title}
        </Text>
        {aside && (
          <Text fontSize="13px" color={C.textMuted}>
            {aside}
          </Text>
        )}
      </HStack>
      {children}
    </VStack>
  );
}

export function Tile({ icon, label, value, who }: { icon: ReactNode; label: string; value: string; who?: string }) {
  return (
    <VStack align="start" gap={1} p={3.5} h="full" borderRadius="16px" bg={C.surface} minW={0}>
      <HStack gap={2} color={C.gold} maxW="full">
        {icon}
        <Text fontSize="13px" color={C.textMuted} truncate>
          {label}
        </Text>
      </HStack>
      <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="28px" lineHeight="1.1">
        {value}
      </Text>
      {who && (
        <Text fontSize="14px" color={C.textSoft} truncate maxW="full">
          {who}
        </Text>
      )}
    </VStack>
  );
}

const primary = {
  flex: "1",
  w: "full",
  minH: "58px",
  borderRadius: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 2.5,
  fontFamily: HEADING_FONT,
  fontWeight: "800",
  fontSize: "18px",
  letterSpacing: "0.02em",
  textTransform: "uppercase",
  cursor: "pointer",
  _active: { transform: "scale(0.98)" },
} as const;

/** The main action. `busy` is its label while it works, shown with a spinner. */
export function PrimaryButton({
  children,
  onClick,
  disabled,
  busy,
  type = "button",
  bg = C.gold,
  color = C.ground,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  busy?: string | false;
  type?: "button" | "submit";
  bg?: string;
  color?: string;
}) {
  return (
    <Btn
      type={type}
      onClick={onClick}
      disabled={disabled || !!busy}
      aria-busy={!!busy}
      {...primary}
      bg={bg}
      color={color}
      // A working button keeps its colour, so it doesn't read as switched off.
      _disabled={busy ? { cursor: "progress" } : { bg: C.raised, color: C.textMuted, cursor: "not-allowed" }}
    >
      {busy ? <BusyLabel>{busy}</BusyLabel> : children}
    </Btn>
  );
}

/** The main action when it opens a page. The icon spins until it is there. */
export function PrimaryLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link href={href} style={{ display: "block" }}>
      <Box {...primary} bg={C.gold} color={C.ground}>
        <LinkIcon size={20}>{icon}</LinkIcon>
        {children}
      </Box>
    </Link>
  );
}

/** A quiet line under the main action that opens a page. */
export function QuietLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ display: "block" }}>
      <HStack justify="center" gap={2} h="44px" mt={1} color={C.textMuted} fontSize="14px">
        <LinkIcon size={14}>{null}</LinkIcon>
        {children}
      </HStack>
    </Link>
  );
}

/** A game left part-way: tap to carry on, or discard it after confirming. */
export function UnfinishedRow({
  href,
  title,
  detail,
  onDiscard,
}: {
  href: string;
  title: string;
  detail: string;
  onDiscard: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <HStack gap={2} px={4} minH="68px" borderRadius="16px" bg={C.raised}>
        <Text flex="1" fontSize="15px">
          Discard this game?
        </Text>
        <Btn type="button" onClick={() => setConfirming(false)} h="44px" px={3} color={C.textSoft} fontSize="15px" cursor="pointer">
          Keep
        </Btn>
        <Btn type="button" onClick={onDiscard} h="44px" px={4} borderRadius="12px" bg={C.rose} color={C.ground} fontWeight="600" fontSize="15px" cursor="pointer">
          Discard
        </Btn>
      </HStack>
    );
  return (
    <HStack gap={1} pr={2} borderRadius="16px" bg={C.surface} borderWidth="1px" borderColor={C.lineStrong}>
      <Link href={href} style={{ flex: 1, minWidth: 0 }}>
        <HStack gap={3} pl={4} py={3} minH="68px">
          <Box color={C.gold}>
            <LinkIcon size={22}>
              <LuPlay size={22} />
            </LinkIcon>
          </Box>
          <VStack align="start" gap={0.5} minW={0}>
            <Text fontSize="16px" fontWeight="500" truncate maxW="full">
              {title}
            </Text>
            <Text fontSize="13px" color={C.textMuted}>
              {detail}. Tap to carry on
            </Text>
          </VStack>
        </HStack>
      </Link>
      <Btn
        type="button"
        aria-label="Discard this game"
        onClick={() => setConfirming(true)}
        w="44px"
        h="44px"
        color={C.textMuted}
        display="flex"
        alignItems="center"
        justifyContent="center"
        cursor="pointer"
      >
        <LuX size={18} />
      </Btn>
    </HStack>
  );
}

/** Deletes the saved copy first, then runs `onDeleted` for this phone's copy. */
export function DeleteGame({
  remove: removeSaved,
  onDeleted,
  homeHref,
}: {
  remove: () => Promise<{ ok: boolean }>;
  onDeleted: () => void;
  homeHref: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "deleting">("idle");
  const remove = async () => {
    setStep("deleting");
    const { ok } = await removeSaved().catch(() => ({ ok: false }));
    if (!ok) {
      setStep("idle");
      toaster.create({ type: "error", title: "Couldn’t delete the game. Check your signal and try again." });
      return;
    }
    onDeleted();
    router.replace(homeHref);
  };
  if (step === "idle")
    return (
      <Btn type="button" onClick={() => setStep("confirm")} h="44px" px={4} fontSize="14px" color={C.roseSoft} cursor="pointer">
        Delete game
      </Btn>
    );
  return (
    <VStack gap={1} pt={2} textAlign="center">
      <Text fontSize="14px" color={C.textSoft}>
        Delete this game and its records for good?
      </Text>
      <HStack gap={2}>
        <Btn type="button" onClick={() => setStep("idle")} disabled={step === "deleting"} h="44px" px={4} fontSize="15px" color={C.textSoft} cursor="pointer">
          Keep
        </Btn>
        <Btn type="button" onClick={remove} disabled={step === "deleting"} aria-busy={step === "deleting"} display="flex" alignItems="center" gap={2} h="44px" px={4} borderRadius="12px" bg={C.rose} color={C.ground} fontWeight="600" fontSize="15px" cursor="pointer">
          {step === "deleting" ? <BusyLabel size={16}>Deleting</BusyLabel> : "Delete"}
        </Btn>
      </HStack>
    </VStack>
  );
}

/** Pick who is playing: one tap for regulars, or type a new name. */
export function PlayerPicker({
  players,
  onChange,
  regulars,
  max,
  hint,
  maxName = 12,
}: {
  players: string[];
  onChange: (players: string[]) => void;
  regulars: string[];
  max: number;
  hint?: string;
  maxName?: number;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const full = players.length >= max;
  const suggestions = regulars.filter(
    (r) => !players.some((p) => p.toLowerCase() === r.toLowerCase()),
  );

  const addPlayer = () => {
    const name = draft.trim();
    if (!name) return setError("Type a name first");
    if (players.some((p) => p.toLowerCase() === name.toLowerCase()))
      return setError(`${name} is already in`);
    if (full) return setError(`${max} players max`);
    onChange([...players, name]);
    setDraft("");
    setError(null);
  };

  return (
    <VStack align="stretch" gap={2.5}>
      <HStack justify="space-between" align="baseline">
        <SectionTitle>Players</SectionTitle>
        <Text fontSize="13px" color={C.textMuted}>
          {players.length} of {max}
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
                onClick={() => onChange(players.filter((x) => x !== p))}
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
      {!full && suggestions.length > 0 && (
        <HStack gap={2} wrap="wrap" role="group" aria-label="Played before">
          {suggestions.map((name) => (
            <Btn
              key={name}
              type="button"
              aria-label={`Add ${name}`}
              onClick={() => {
                onChange([...players, name]);
                setError(null);
              }}
              h="44px"
              px={4}
              borderRadius="full"
              borderWidth="1px"
              borderStyle="dashed"
              borderColor={C.lineStrong}
              color={C.textSoft}
              fontSize="15px"
              display="flex"
              alignItems="center"
              gap={1.5}
              cursor="pointer"
            >
              <LuPlus size={16} />
              {name}
            </Btn>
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
            maxLength={maxName}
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
        {error ?? hint}
      </Text>
    </VStack>
  );
}

/** The drawn order, dealt in one by one. Whoever is first is highlighted. */
export function DrawList({
  order,
  players,
  describe,
  children,
}: {
  order: string[];
  players: string[];
  describe: (index: number) => string;
  children?: ReactNode;
}) {
  return (
    <VStack align="stretch" gap={2.5}>
      {order.map((p, i) => {
        const first = i === 0;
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
            className="quick-deal"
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
            {/* A gold avatar would vanish on the gold row. */}
            <Initials name={p} fill={first ? C.text : fillFor(players, p)} />
            <VStack align="start" gap={0} minW={0}>
              <Text fontSize="18px" fontWeight="500" color={first ? C.ground : C.text} truncate maxW="full">
                {p}
              </Text>
              <Text fontSize="13px" color={first ? C.goldInk : C.textMuted}>
                {describe(i)}
              </Text>
            </VStack>
          </HStack>
        );
      })}
      {children}
      <style>{`
      @keyframes quickDeal { from { transform: translateY(18px) scale(.96); opacity: .2 } to { transform: none; opacity: 1 } }
      .quick-deal { animation: quickDeal .45s cubic-bezier(.2,.8,.2,1) both }
      @media (prefers-reduced-motion: reduce) { .quick-deal { animation: none } }
    `}</style>
    </VStack>
  );
}

export function ShuffleButton({ onClick }: { onClick: () => void }) {
  return (
    <Btn
      type="button"
      onClick={onClick}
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
  );
}
