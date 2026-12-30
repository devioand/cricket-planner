"use client";

// You: your photo and name, what you've won everywhere, and whose games you're
// in. If there are none yet, how to get them.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type FormEvent, type ReactNode, useState } from "react";
import Link from "next/link";
import { LuGamepad2, LuPencil, LuShare2, LuTrophy, LuUserRoundCheck, LuUsers } from "react-icons/lu";
import { leaveAction, saveProfileAction } from "@/app/me/actions";
import { C, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import { TextField } from "@/components/quick-game/field";
import { BigTitle, BusyLabel, LinkArrow, plural, PrimaryButton, Section, Tile } from "@/components/quick-game/kit";
import { toaster } from "@/components/ui/toaster";
import { BRAND } from "@/lib/brand";
import { MAX_NAME } from "@/lib/names";
import { useRefreshFaces } from "./faces";
import { shareMessage } from "./invite";
import { PhotoPicker } from "./photo-picker";

const Btn = chakra("button");

export interface GroupRecord {
  id: string;
  /** Who keeps these games; null for your own. */
  owner: string | null;
  /** How you're shown in them. */
  name: string;
  played: number;
  titles: number;
}

const failed = () =>
  toaster.create({ type: "error", title: "Couldn’t save that. Check your signal and try again." });

export function ProfileView({
  user,
  groups,
  claimOwn,
}: {
  user: { name: string; email: string; photo: string | null };
  groups: GroupRecord[];
  claimOwn: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState<"name" | "photo" | null>(null);
  const refreshFaces = useRefreshFaces();
  const total = (of: "played" | "titles") => groups.reduce((n, g) => n + g[of], 0);

  const save = async (what: "name" | "photo", value: string | Blob) => {
    setSaving(what);
    const form = new FormData();
    form.set(what, value);
    const { ok } = await saveProfileAction(form).catch(() => ({ ok: false }));
    setSaving(null);
    if (!ok) return failed();
    refreshFaces();
    setEditing(false);
  };

  return (
    <Box px={5} pt={5} pb={8} maxW="600px" mx="auto" w="full">
      <VStack align="stretch" gap={6}>
        <HStack gap={4}>
          <PhotoPicker name={user.name} photo={user.photo} size={104} busy={saving === "photo"} onPick={(b) => save("photo", b)} />
          <Box flex="1" minW={0}>
            <BigTitle size="30px"><chakra.span overflowWrap="anywhere">{user.name}</chakra.span></BigTitle>
            <Text mt={1} fontSize="14px" color={C.textMuted} truncate>{user.email}</Text>
            {!editing && (
              <Btn type="button" onClick={() => { setName(user.name); setEditing(true); }} display="flex" alignItems="center" gap={2} minH="44px" fontSize="15px" color={C.gold} cursor="pointer">
                <LuPencil size={16} />
                Change name
              </Btn>
            )}
          </Box>
        </HStack>

        {editing && (
          <chakra.form
            noValidate
            display="flex"
            flexDirection="column"
            gap={3}
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (name.trim()) save("name", name);
            }}
          >
            <TextField label="Your name, in every game" autoFocus maxLength={MAX_NAME} value={name} readOnly={saving === "name"} onChange={(e) => setName(e.target.value)} />
            <PrimaryButton type="submit" disabled={!name.trim()} busy={saving === "name" && "Saving"}>Save name</PrimaryButton>
            <Btn type="button" onClick={() => setEditing(false)} disabled={saving === "name"} minH="44px" fontSize="15px" color={C.textSoft} cursor="pointer">
              Cancel
            </Btn>
          </chakra.form>
        )}

        {groups.length > 0 && (
          <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
            <Tile icon={<LuTrophy size={18} />} label="Titles" value={String(total("titles"))} />
            <Tile icon={<LuGamepad2 size={18} />} label="Games played" value={String(total("played"))} />
          </Grid>
        )}

        {claimOwn && (
          <Link href={claimOwn}>
            <HStack gap={3} p={4} minH="76px" borderRadius="20px" bg={C.gold} color={C.ground}>
              <LuUserRoundCheck size={26} />
              <Box flex="1" minW={0}>
                <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="18px">Which player are you?</Text>
                <Text fontSize="14px" color={C.goldInk}>Pick your name in the games you keep.</Text>
              </Box>
              <LinkArrow />
            </HStack>
          </Link>
        )}

        {groups.length > 0 && (
          <Section title="Where you play">
            {groups.map((g) => <GroupCard key={g.id} group={g} known={user.name} />)}
          </Section>
        )}

        {!groups.some((g) => g.owner) && <FindGames name={user.name} first={groups.length === 0 && !claimOwn} />}
      </VStack>
    </Box>
  );
}

function GroupCard({ group: g, known }: { group: GroupRecord; known: string }) {
  const [step, setStep] = useState<"idle" | "confirm" | "leaving">("idle");
  const refreshFaces = useRefreshFaces();
  const leave = async () => {
    setStep("leaving");
    const { ok } = await leaveAction(g.id).catch(() => ({ ok: false }));
    if (ok) return refreshFaces();
    setStep("idle");
    failed();
  };
  return (
    <Box borderRadius="20px" bg={C.surface} overflow="hidden">
      <Link href={g.owner ? `/people?with=${g.id}` : "/people"}>
        <HStack gap={3} px={4} minH="72px">
          <Box color={C.gold}><LuUsers size={22} /></Box>
          <Box flex="1" minW={0}>
            <Text fontSize="17px" fontWeight="500" truncate>{g.owner ? `Games with ${g.owner}` : "The games you keep"}</Text>
            <Text fontSize="14px" color={C.textMuted}>{plural(g.titles, "title")} in {plural(g.played, "game")}</Text>
          </Box>
          <Box color={C.textMuted}><LinkArrow /></Box>
        </HStack>
      </Link>
      <Box px={4} pb={2}>
        {g.name !== known && (
          <Text fontSize="14px" lineHeight="1.45" color={C.textSoft}>
            Shown as {g.name} here, because someone else already goes by {known}.
          </Text>
        )}
        {step === "idle" ? (
          <Btn type="button" onClick={() => setStep("confirm")} minH="44px" fontSize="14px" color={C.textMuted} cursor="pointer">
            That’s not me
          </Btn>
        ) : (
          <VStack align="stretch" gap={1} py={1}>
            <Text fontSize="14px" color={C.textSoft}>Give this player back? The old name returns and the games stay.</Text>
            <HStack gap={2}>
              <Btn type="button" onClick={() => setStep("idle")} disabled={step === "leaving"} h="44px" px={4} fontSize="15px" color={C.textSoft} cursor="pointer">Keep</Btn>
              <Btn type="button" onClick={leave} disabled={step === "leaving"} display="flex" alignItems="center" gap={2} h="44px" px={4} borderRadius="12px" bg={C.rose} color={C.ground} fontWeight="600" fontSize="15px" cursor="pointer">
                {step === "leaving" ? <BusyLabel size={16}>Giving back</BusyLabel> : "Give back"}
              </Btn>
            </HStack>
          </VStack>
        )}
      </Box>
    </Box>
  );
}

/** How to get games someone else kept score of. */
function FindGames({ name, first }: { name: string; first: boolean }) {
  const steps: ReactNode[] = [
    "Ask whoever keeps score for your link.",
    <>They open <b>People</b> and tap <b>Invite</b>.</>,
    "Open the link and tap your name.",
  ];
  return (
    <Section title={first ? "Played before? Get your games" : "Play in someone else’s games?"}>
      <VStack align="stretch" gap={4} p={4} borderRadius="20px" bg={C.surface}>
        {steps.map((step, i) => (
          <HStack key={i} gap={3} align="center">
            <Text w="24px" flexShrink={0} fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px" lineHeight="1" color={C.gold}>{i + 1}</Text>
            <Text fontSize="16px" lineHeight="1.4">{step}</Text>
          </HStack>
        ))}
        <PrimaryButton
          onClick={() => shareMessage(`Send me my ${BRAND.name} link so I can claim my games: open People, tap Invite. It’s ${name}.`)}
        >
          <LuShare2 size={20} />
          Ask for my link
        </PrimaryButton>
      </VStack>
    </Section>
  );
}
