"use client";

// Opened from an invite: tap your name, say what you go by, and every game you
// played is yours. Someone without an account logs in half way and comes back
// to the same player.

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import { type FormEvent, useEffect, useState } from "react";
import { LuArrowRight, LuGamepad2, LuTrophy } from "react-icons/lu";
import { claimAction, type ClaimResult } from "@/app/join/[token]/actions";
import { BrandMark } from "@/components/brand/brand-mark";
import { AVATAR_FILLS, C, CreaseFooter, CreaseScreen, Initials } from "@/components/hold-the-crease/crease-theme";
import { Message, TextField } from "@/components/quick-game/field";
import { BigTitle, plural, PrimaryButton, PrimaryLink, Tile, TopBar, useGo } from "@/components/quick-game/kit";
import { MAX_NAME } from "@/lib/names";
import { useRefreshFaces } from "./faces";
import { PhotoPicker } from "./photo-picker";

const Btn = chakra("button");

interface Player {
  ref: string;
  name: string;
  played: number;
  titles: number;
}

const PROBLEMS: Record<Exclude<ClaimResult, "ok" | "signed-out">, string> = {
  taken: "Someone just claimed this player. If that wasn’t you, tell whoever keeps score.",
  already: "You’re already someone else in these games. Open your profile to change that first.",
  "bad-link": "This link has stopped working. Ask for a new one.",
  "bad-name": "Type your name first.",
  failed: "That didn’t save. Try again in a moment.",
};

const record = (p: Player) =>
  p.played ? `${plural(p.played, "game")}, ${plural(p.titles, "title")}` : "No finished games yet";

export function JoinFlow({
  token,
  owner,
  isOwner,
  me,
  mine,
  invited,
  players,
}: {
  token: string;
  owner: string;
  isOwner: boolean;
  me: { name: string; photo: string | null } | null;
  /** The player they already are in these games. */
  mine: string | null;
  invited: string | null;
  players: Player[];
}) {
  const [picked, setPicked] = useState<Player | null>(() => players.find((p) => p.ref === invited) ?? null);
  const [claimed, setClaimed] = useState<{ player: Player; name: string } | null>(null);

  if (claimed) return <Claimed {...claimed} />;
  if (mine) return <AlreadyIn name={mine} />;
  if (picked)
    return (
      <Confirm
        key={picked.ref}
        token={token}
        player={picked}
        me={me}
        owner={isOwner ? null : owner}
        onBack={() => setPicked(null)}
        onClaimed={(name) => setClaimed({ player: picked, name })}
      />
    );

  return (
    <CreaseScreen>
      <VStack align="stretch" gap={6} pt={6} pb={10}>
        <BrandMark size={48} fixedTile={C.line} />
        <VStack align="stretch" gap={3}>
          <BigTitle size="42px">Which one is you?</BigTitle>
          <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
            {isOwner
              ? "Tap your name. Your photo and the name you choose then show in every game."
              : `${owner} has been keeping score. Tap your name to get every game you’ve played.`}
          </Text>
        </VStack>
        {players.length > 0 ? (
          <VStack align="stretch" gap={2.5}>
            {players.map((p, i) => (
              <Btn
                key={p.ref}
                type="button"
                onClick={() => {
                  setPicked(p);
                  window.scrollTo(0, 0);
                }}
                display="flex"
                alignItems="center"
                gap={3}
                w="full"
                minH="72px"
                px={4}
                borderRadius="20px"
                bg={C.surface}
                textAlign="left"
                cursor="pointer"
                _active={{ bg: C.raised }}
              >
                <Initials name={p.name} fill={AVATAR_FILLS[i % AVATAR_FILLS.length]} size={46} photo={null} />
                <Box flex="1" minW={0}>
                  <Text fontSize="18px" fontWeight="500" truncate>{p.name}</Text>
                  <Text fontSize="14px" color={C.textMuted}>{record(p)}</Text>
                </Box>
                <Box color={C.gold}><LuArrowRight size={20} /></Box>
              </Btn>
            ))}
          </VStack>
        ) : (
          <Text fontSize="16px" color={C.textSoft}>Every player here has already been claimed.</Text>
        )}
        <Text fontSize="14px" lineHeight="1.5" color={C.textMuted}>
          Can’t find yourself? Look for another spelling{isOwner ? "." : `, or ask ${owner} which name they used.`}
        </Text>
      </VStack>
    </CreaseScreen>
  );
}

function Stats({ player }: { player: Player }) {
  return (
    <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
      <Tile icon={<LuTrophy size={18} />} label="Titles" value={String(player.titles)} />
      <Tile icon={<LuGamepad2 size={18} />} label="Games played" value={String(player.played)} />
    </Grid>
  );
}

function Confirm({
  token,
  player,
  me,
  owner,
  onBack,
  onClaimed,
}: {
  token: string;
  player: Player;
  me: { name: string; photo: string | null } | null;
  owner: string | null;
  onBack: () => void;
  onClaimed: (name: string) => void;
}) {
  const [name, setName] = useState(me?.name || player.name);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [going, go] = useGo();
  const refreshFaces = useRefreshFaces();

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const login = () =>
    go(() => `/login?redirect=${encodeURIComponent(`/join/${token}?p=${player.ref}`)}`);

  const claim = async (e: FormEvent) => {
    e.preventDefault();
    if (!me) return login();
    if (!name.trim()) return setError(PROBLEMS["bad-name"]);
    setSaving(true);
    setError(null);
    const form = new FormData();
    form.set("token", token);
    form.set("ref", player.ref);
    form.set("name", name);
    if (photo) form.set("photo", photo.blob);
    const result = await claimAction(form).catch(() => null);
    if (result === "ok") {
      refreshFaces();
      return onClaimed(name.trim());
    }
    setSaving(false);
    if (result === "signed-out") return login();
    setError(result ? PROBLEMS[result] : "No signal. Check your connection and try again.");
  };

  return (
    <CreaseScreen>
      <TopBar onBack={onBack} label={owner ? `Games with ${owner}` : "Your games"} />
      <chakra.form noValidate onSubmit={claim} display="flex" flexDirection="column" gap={6} pt={4} pb={10}>
        <BigTitle size="42px">{me ? "Make it yours" : `Are you ${player.name}?`}</BigTitle>
        <Stats player={player} />
        {me ? (
          <>
            <HStack gap={4}>
              <PhotoPicker name={name} photo={photo?.url ?? me.photo} size={92} busy={saving} onPick={(blob) => setPhoto({ blob, url: URL.createObjectURL(blob) })} />
              <Text fontSize="15px" lineHeight="1.45" color={C.textSoft}>
                {photo || me.photo ? "Looking good. Tap to change it." : "Add a photo, so everyone sees you and not two letters."}
              </Text>
            </HStack>
            <TextField
              label="Your name"
              autoComplete="given-name"
              maxLength={MAX_NAME}
              value={name}
              readOnly={saving}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
            <Message error={error} note={
                name.trim() === player.name
                  ? "Change it if you like. It shows in every game, old and new."
                  : `It replaces “${player.name}” in every game, old and new.`
              } />
            <PrimaryButton type="submit" busy={saving && "Claiming"}>Claim my games</PrimaryButton>
          </>
        ) : (
          <>
            <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
              Log in with your email and these records are yours, under the name and photo you choose. There’s no password.
            </Text>
            <PrimaryButton type="submit" busy={going && "Opening"}>Yes, that’s me</PrimaryButton>
          </>
        )}
        <Btn type="button" onClick={onBack} disabled={saving || going} minH="44px" fontSize="15px" color={C.textSoft} cursor="pointer">
          I’m someone else
        </Btn>
      </chakra.form>
    </CreaseScreen>
  );
}

function Claimed({ player, name }: { player: Player; name: string }) {
  useEffect(() => {
    window.scrollTo(0, 0);
    import("canvas-confetti")
      .then((m) =>
        m.default({
          particleCount: 140,
          spread: 75,
          origin: { y: 0.35 },
          colors: ["#DFB958", "#F5E4B8", "#C55070", "#FBF3DF"],
          disableForReducedMotion: true,
        }),
      )
      .catch(() => {});
  }, []);
  return (
    <Notice
      title={player.played ? "They’re all yours" : "You’re in"}
      action={<PrimaryLink href="/me" icon={<LuArrowRight size={20} />}>See my profile</PrimaryLink>}
    >
      <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
        {player.played
          ? `Every game you’ve played is under your profile now, ${name}. New ones join by themselves.`
          : `From now on, every game you play lands in your profile, ${name}.`}
      </Text>
      {player.played > 0 && <Stats player={player} />}
    </Notice>
  );
}

function AlreadyIn({ name }: { name: string }) {
  return (
    <Notice title="You’re already in" action={<PrimaryLink href="/me" icon={<LuArrowRight size={20} />}>See my profile</PrimaryLink>}>
      <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
        You’re {name} in these games. If that’s the wrong player, you can leave it from your profile and pick again.
      </Text>
    </Notice>
  );
}

export function InviteGone() {
  return (
    <Notice title="This link has stopped working" action={<PrimaryLink href="/" icon={<LuArrowRight size={20} />}>Open the app</PrimaryLink>}>
      <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
        Ask whoever keeps score for a new one. They’ll find it under People.
      </Text>
    </Notice>
  );
}

function Notice({ title, action, children }: { title: string; action: React.ReactNode; children: React.ReactNode }) {
  return (
    <CreaseScreen>
      <VStack align="stretch" gap={5} pt={8} pb={8}>
        <BrandMark size={48} fixedTile={C.line} />
        <BigTitle size="42px">{title}</BigTitle>
        {children}
      </VStack>
      <CreaseFooter>{action}</CreaseFooter>
    </CreaseScreen>
  );
}
