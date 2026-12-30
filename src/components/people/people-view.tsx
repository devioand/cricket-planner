"use client";

// Everyone who plays, and what each of them has won across every game.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useState } from "react";
import Link from "next/link";
import { LuBadgeCheck, LuChevronDown, LuShare2, LuUserRound, LuUserRoundCheck, LuUsers } from "react-icons/lu";
import { takeBackAction } from "@/app/me/actions";
import { GAME_ICONS } from "@/components/games/game-icons";
import { AVATAR_FILLS, C, HEADING_FONT, Initials } from "@/components/hold-the-crease/crease-theme";
import { BigTitle, BusyLabel, LinkArrow, plural, PrimaryButton } from "@/components/quick-game/kit";
import { toaster } from "@/components/ui/toaster";
import { BRAND } from "@/lib/brand";
import { GAME_ORDER, GAMES } from "@/lib/games";
import type { Person } from "@/lib/people";
import { useRefreshFaces } from "./faces";
import { shareMessage } from "./invite";

const Btn = chakra("button");
const WINS_SHOWN = 5;

interface Props {
  people: Person[];
  /** Whose profile a player is, for those who claimed theirs. */
  claimed: Record<string, "me" | "friend">;
  /** The invite link for these games; null in games someone else keeps. */
  invite: { path: string; refs: Record<string, string> } | null;
  /** Your games and your friends', when there is more than one to choose from. */
  groups: { label: string; href: string; active: boolean }[];
}

export function PeopleView({ people, claimed, invite, groups }: Props) {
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
        {groups.length > 0 && (
          <Box as="nav" aria-label="Whose games" mx={-5} px={5} overflowX="auto">
            <HStack gap={2} w="max-content">
              {groups.map((g) => (
                <Link key={g.href} href={g.href} replace scroll={false} aria-current={g.active ? "page" : undefined}>
                  <HStack h="44px" px={4} borderRadius="full" bg={g.active ? C.gold : C.surface} color={g.active ? C.ground : C.textSoft} fontWeight={g.active ? "600" : "400"} fontSize="15px">
                    {g.label}
                  </HStack>
                </Link>
              ))}
            </HStack>
          </Box>
        )}
        {invite && people.some((p) => !claimed[p.key]) && <InviteCard path={invite.path} someClaimed={Object.values(claimed).includes("friend")} />}
        {invite && !Object.values(claimed).includes("me") && (
          <PlainRow href={invite.path} icon={<LuUserRoundCheck size={20} />}>Which one is you?</PlainRow>
        )}
        {people.length > 0 && (
          <VStack align="stretch" gap={2.5}>
            {people.map((p, i) => (
              <PersonCard
                key={p.key}
                person={p}
                claimed={claimed[p.key]}
                invitePath={invite && `${invite.path}?p=${invite.refs[p.key]}`}
                fill={AVATAR_FILLS[i % AVATAR_FILLS.length]}
                open={open === p.key}
                onToggle={() => setOpen(open === p.key ? null : p.key)}
              />
            ))}
          </VStack>
        )}
        <VStack align="stretch" gap={2.5}>
          <PlainRow href="/me" icon={<LuUserRound size={20} />}>Your profile</PlainRow>
          <PlainRow href="/club" icon={<LuUsers size={20} />}>Saved names and clubs</PlainRow>
        </VStack>
      </VStack>
    </Box>
  );
}

function PlainRow({ href, icon, children }: { href: string; icon: ReactNode; children: string }) {
  return (
    <Link href={href}>
      <HStack gap={3} px={4} minH="60px" borderRadius="16px" borderWidth="1px" borderColor={C.line} color={C.textSoft}>
        {icon}
        <Text flex="1" fontSize="16px">{children}</Text>
        <LinkArrow />
      </HStack>
    </Link>
  );
}

function InviteCard({ path, someClaimed }: { path: string; someClaimed: boolean }) {
  return (
    <VStack align="stretch" gap={3.5} p={4} borderRadius="20px" bg={C.raised}>
      <Box>
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="20px">
          {someClaimed ? "Invite the rest" : "Let everyone claim their games"}
        </Text>
        <Text mt={1} fontSize="15px" lineHeight="1.45" color={C.textSoft}>
          Send one link to your group. Each player taps their name, and their games, titles and photo are theirs.
        </Text>
      </Box>
      <PrimaryButton onClick={() => shareMessage(`Your games are on ${BRAND.name}. Open this and tap your name to claim them:`, path)}>
        <LuShare2 size={20} />
        Invite everyone
      </PrimaryButton>
    </VStack>
  );
}

const quiet = { display: "flex", alignItems: "center", justifyContent: "center", gap: 2, minH: "48px", w: "full", borderRadius: "14px", borderWidth: "1px", borderColor: C.lineStrong, fontSize: "15px", color: C.text, cursor: "pointer" } as const;

/** Undo a claim made by the wrong person. */
function TakeBack({ name }: { name: string }) {
  const [step, setStep] = useState<"idle" | "confirm" | "working">("idle");
  const refreshFaces = useRefreshFaces();
  const takeBack = async () => {
    setStep("working");
    const { ok } = await takeBackAction(name).catch(() => ({ ok: false }));
    setStep("idle");
    if (ok) return refreshFaces();
    toaster.create({ type: "error", title: "Couldn’t do that. Check your signal and try again." });
  };
  if (step === "idle")
    return (
      <Btn type="button" onClick={() => setStep("confirm")} minH="44px" fontSize="14px" color={C.textMuted} textAlign="left" cursor="pointer">
        Claimed by the wrong person?
      </Btn>
    );
  return (
    <VStack align="stretch" gap={2}>
      <Text fontSize="14px" lineHeight="1.45" color={C.textSoft}>
        This brings back the old name and removes their photo. Your invite link changes too, so send the new one.
      </Text>
      <HStack gap={2}>
        <Btn type="button" onClick={() => setStep("idle")} disabled={step === "working"} h="44px" px={4} fontSize="15px" color={C.textSoft} cursor="pointer">Keep</Btn>
        <Btn type="button" onClick={takeBack} disabled={step === "working"} display="flex" alignItems="center" gap={2} h="44px" px={4} borderRadius="12px" bg={C.rose} color={C.ground} fontWeight="600" fontSize="15px" cursor="pointer">
          {step === "working" ? <BusyLabel size={16}>Taking back</BusyLabel> : "Take it back"}
        </Btn>
      </HStack>
    </VStack>
  );
}

function PersonCard({
  person: p,
  fill,
  open,
  onToggle,
  claimed,
  invitePath,
}: {
  person: Person;
  fill: string;
  open: boolean;
  onToggle: () => void;
  claimed?: "me" | "friend";
  /** Their own invite; null in games someone else keeps. */
  invitePath: string | null;
}) {
  const [all, setAll] = useState(false);
  const wins = all ? p.wins : p.wins.slice(0, WINS_SHOWN);
  return (
    <Box borderRadius="20px" bg={C.surface} overflow="hidden">
      <Btn type="button" onClick={onToggle} aria-expanded={open} w="full" display="flex" alignItems="center" gap={3} px={4} py={3.5} textAlign="left" cursor="pointer">
        <Initials name={p.name} fill={fill} size={46} />
        <Box flex="1" minW={0}>
          <HStack gap={1.5}>
            <Text fontSize="18px" fontWeight="500" truncate>{p.name}</Text>
            {claimed && <Box color={C.gold} flexShrink={0} aria-label="Has claimed their profile" role="img"><LuBadgeCheck size={18} /></Box>}
          </HStack>
          <Text fontSize="14px" color={C.textMuted}>{claimed === "me" ? "You, " : ""}{plural(p.played, "game")} played</Text>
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
                // Only whoever keeps the game can open it.
                <MaybeLink key={w.id} href={invitePath && w.href}>
                  <HStack gap={3} minH="52px" py={2} borderTopWidth="1px" borderColor={C.line}>
                    <Box flex="1" minW={0}>
                      <Text fontSize="15px" truncate>{w.name}</Text>
                      <Text fontSize="13px" color={C.textMuted} truncate suppressHydrationWarning>
                        {new Date(w.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                        {w.with ? `, with ${w.with}` : ""}
                      </Text>
                    </Box>
                    {invitePath && <Box color={C.textMuted}><LinkArrow /></Box>}
                  </HStack>
                </MaybeLink>
              ))}
              {p.wins.length > wins.length && (
                <Btn type="button" onClick={() => setAll(true)} minH="44px" fontSize="14px" color={C.textSoft} cursor="pointer">
                  Show all {p.wins.length} wins
                </Btn>
              )}
            </VStack>
          )}
          {invitePath && !claimed && (
            <Btn type="button" onClick={() => shareMessage(`${p.name}, your ${BRAND.name} records are waiting. Open this to claim them:`, invitePath)} {...quiet}>
              <LuShare2 size={18} />
              Invite {p.name}
            </Btn>
          )}
          {invitePath && claimed === "friend" && <TakeBack name={p.name} />}
        </VStack>
      )}
    </Box>
  );
}

function MaybeLink({ href, children }: { href: string | null; children: ReactNode }) {
  return href ? <Link href={href}>{children}</Link> : <>{children}</>;
}
