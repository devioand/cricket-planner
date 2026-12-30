"use client";

import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LuCrown, LuPlay, LuShare2, LuSwords, LuUndo2 } from "react-icons/lu";
import {
  deleteBeltGameAction,
  getBeltGameAction,
  saveBeltGameAction,
} from "@/app/belt/actions";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  fillFor,
  HEADING_FONT,
  Initials,
} from "@/components/hold-the-crease/crease-theme";
import {
  BigTitle,
  BusyLabel,
  DeleteGame,
  HomeButton,
  plural,
  PrimaryButton,
  PrimaryLink,
  QuietLink,
  Section,
  useGo,
} from "@/components/quick-game/kit";
import { GameLoading } from "@/components/quick-game/loading";
import {
  nextPaint,
  nodeToPng,
  shareOrDownloadImage,
  slugify,
} from "@/components/tournaments/share/capture";
import { toaster } from "@/components/ui/toaster";
import { BeltStore } from "@/lib/hold-the-belt/belt-store";
import { deriveView, projectChampion } from "@/lib/hold-the-belt/engine";
import {
  type BrokenRecord,
  championOf,
  deriveReigns,
  finishedAt,
} from "@/lib/hold-the-belt/records";
import { renameBelt } from "@/lib/names";
import { useNames } from "@/components/people/faces";
import type { BeltSession, BeltStanding } from "@/lib/hold-the-belt/types";
import { BeltArt } from "./belt-art";
import { BeltShareCard } from "./belt-share-card";

const Btn = chakra("button");
/** After this long a result is history: no undo, no playing on. */
const FRESH_MS = 10 * 60_000;
/** A second tap this soon is a double tap, not another game. */
const DOUBLE_TAP_MS = 450;

export function BeltPlay({ id }: { id: string }) {
  const [store, setStore] = useState<BeltStore | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const session = BeltStore.load(id);
    if (session) {
      setStore(new BeltStore(session));
      return;
    }
    // Not on this phone: it may be a finished game saved from another one.
    let cancelled = false;
    getBeltGameAction(id)
      .catch(() => null)
      .then((remote) => {
        if (cancelled) return;
        if (!remote) return setNotFound(true);
        BeltStore.markSynced(remote.id);
        setStore(new BeltStore(remote));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound) return <BeltMissing />;
  if (!store) return <GameLoading />;
  return <BeltPlayInner key={store.getSnapshot().id} store={store} />;
}

function BeltPlayInner({ store }: { store: BeltStore }) {
  const session = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  // This phone's copy has the names as they were typed. While a game is on they
  // stay put; once it's over, show what people call themselves now.
  const names = useNames();
  const result = useMemo(() => renameBelt(session, names), [session, names]);
  const [playingOn, setPlayingOn] = useState(false);
  const champion = championOf(session);
  const settled = deriveView(session).champion !== null;

  if (champion && (settled || !playingOn))
    return (
      <Champion
        // A changed log is a different result: save and celebrate it afresh.
        key={session.results.length}
        champion={championOf(result) as string}
        session={result}
        store={store}
        onPlayOn={settled ? undefined : () => setPlayingOn(true)}
      />
    );
  return <Arena session={session} store={store} />;
}

// ── Playing ──────────────────────────────────────────────────────────────────

function Arena({ session, store }: { session: BeltSession; store: BeltStore }) {
  const lastTap = useRef(0);
  const view = deriveView(session);
  const { holder, challenger, streak } = view;
  const target = session.targetStreak;
  const last = session.results[session.results.length - 1];
  if (!holder || !challenger) return <BeltMissing />;

  const won = (player: string) => {
    if (Date.now() - lastTap.current < DOUBLE_TAP_MS) return;
    lastTap.current = Date.now();
    try {
      navigator.vibrate?.(player === holder ? 40 : [60, 50, 120]);
    } catch {
      // unsupported
    }
    store.recordWinner(player);
  };
  const changedHands =
    !!last && session.results.length > 1 &&
    session.results[session.results.length - 2].winner !== last.winner;
  const news = !last
    ? `${holder} starts with the belt`
    : changedHands
      ? `${last.winner} took the belt from ${last.loser}`
      : `${last.winner} beat ${last.loser}`;

  // What a win would mean, spelled out only when it decides the whole game.
  const stakes = (player: string) => {
    const champ = projectChampion(session, player);
    if (!champ) return null;
    return champ === player ? "Win this and you’re champion" : `Win this and ${champ} is champion`;
  };

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href="/belt" label="Hold the Belt home" />
        <Eyebrow>
          Game {view.gamesPlayed + 1} of {session.gameCap}
        </Eyebrow>
      </HStack>

      <VStack gap={1} pt={3} pb={4} textAlign="center">
        <BigTitle size="32px">Who won?</BigTitle>
        <Text fontSize="15px" color={C.textMuted} role="status">
          {news}
        </Text>
      </VStack>

      <VStack align="stretch" gap={0} pb={6}>
        <Btn
          type="button"
          key={`${holder}-${session.results.length}`}
          onClick={() => won(holder)}
          aria-label={`${holder} won`}
          className="belt-in"
          display="flex"
          flexDirection="column"
          alignItems="center"
          gap={2}
          px={4}
          pt={5}
          pb={8}
          borderRadius="26px"
          bg={C.gold}
          color={C.ground}
          cursor="pointer"
          _active={{ transform: "scale(0.985)" }}
        >
          <HStack gap={2} fontSize="14px" fontWeight="600" color={C.goldInk}>
            <LuCrown size={18} />
            Has the belt
          </HStack>
          <PlayerName name={holder} />
          <Pips won={streak} target={target} />
          <Text fontSize="14px" fontWeight="500" color={C.goldInk}>
            {stakes(holder) ??
              (streak === 0
                ? `${target} in a row to be champion`
                : `${streak} in a row, ${target - streak} to go`)}
          </Text>
        </Btn>

        <Box h={0} position="relative" zIndex={1}>
          <Box
            position="absolute"
            left="50%"
            top={0}
            transform="translate(-50%, -50%)"
            w="52px"
            h="52px"
            borderRadius="full"
            bg={C.ground}
            color={C.text}
            display="grid"
            placeItems="center"
            aria-hidden="true"
          >
            <LuSwords size={24} />
          </Box>
        </Box>

        <Btn
          type="button"
          onClick={() => won(challenger)}
          aria-label={`${challenger} won`}
          display="flex"
          flexDirection="column"
          alignItems="center"
          gap={2}
          mt={1.5}
          px={4}
          pt={9}
          pb={5}
          borderRadius="26px"
          bg={C.lineStrong}
          color={C.text}
          cursor="pointer"
          _active={{ transform: "scale(0.985)" }}
        >
          <PlayerName name={challenger} />
          <Text fontSize="14px" fontWeight="500" color={C.textSoft}>
            {stakes(challenger) ?? "Win this to take the belt"}
          </Text>
        </Btn>
      </VStack>

      <VStack align="stretch" gap={6} pb={6}>
        <Section title="Next in line">
          <HStack gap={2} wrap="wrap">
            {view.queue.map((p, i) => (
              <HStack
                key={p}
                gap={2}
                h="44px"
                pl="6px"
                pr={4}
                borderRadius="full"
                bg={C.surface}
                borderWidth="1px"
                borderColor={i === 0 ? C.gold : C.line}
                fontSize="15px"
                minW={0}
              >
                <Initials name={p} fill={fillFor(session.players, p)} size={32} />
                <Text truncate>{p}</Text>
              </HStack>
            ))}
          </HStack>
        </Section>

        {view.gamesPlayed > 0 && (
          <Section title="Standings" aside="Best run">
            <Standings session={session} standings={view.standings} />
          </Section>
        )}
      </VStack>

      {view.gamesPlayed > 0 && (
        <CreaseFooter>
          <Btn
            type="button"
            onClick={() => store.undo()}
            w="full"
            h="52px"
            borderRadius="16px"
            borderWidth="1px"
            borderColor={C.lineStrong}
            bg={C.surface}
            color={C.text}
            fontSize="16px"
            fontWeight="500"
            display="flex"
            alignItems="center"
            justifyContent="center"
            gap={2}
            cursor="pointer"
          >
            <LuUndo2 size={18} />
            Undo last result
          </Btn>
        </CreaseFooter>
      )}
      <style>{`
        @keyframes beltIn { from { transform: translateY(14px) } to { transform: none } }
        .belt-in { animation: beltIn .35s cubic-bezier(.2,.9,.3,1) }
        @media (prefers-reduced-motion: reduce) { .belt-in { animation: none } }
      `}</style>
    </CreaseScreen>
  );
}

function PlayerName({ name }: { name: string }) {
  return (
    <Text
      as="span"
      fontFamily={HEADING_FONT}
      fontWeight="800"
      fontSize={name.length > 10 ? "34px" : "46px"}
      lineHeight="1"
      letterSpacing="-0.03em"
      lineClamp={2}
      wordBreak="break-word"
    >
      {name}
    </Text>
  );
}

/** One crown per win still needed for the belt; filled as they come. */
function Pips({ won, target }: { won: number; target: number }) {
  return (
    <HStack gap={2} py={1} aria-hidden="true">
      {Array.from({ length: target }, (_, i) => (
        <Box
          key={i}
          w="32px"
          h="32px"
          borderRadius="full"
          bg={i < won ? C.ground : "transparent"}
          color={C.gold}
          borderWidth="3px"
          borderColor={i < won ? C.ground : C.goldDark}
          display="grid"
          placeItems="center"
        >
          {i < won && <LuCrown size={15} />}
        </Box>
      ))}
    </HStack>
  );
}

function Standings({
  session,
  standings,
}: {
  session: BeltSession;
  standings: BeltStanding[];
}) {
  return (
    <VStack align="stretch" gap={0} borderRadius="18px" bg={C.surface} px={4}>
      {standings.map((s, i) => (
        <HStack key={s.player} gap={3} py={2.5} borderTopWidth={i ? "1px" : 0} borderColor={C.line}>
          <Initials name={s.player} fill={fillFor(session.players, s.player)} size={36} />
          <VStack align="start" gap={0} flex="1" minW={0}>
            <Text fontSize="16px" fontWeight="500" truncate maxW="full">
              {s.player}
            </Text>
            <Text fontSize="13px" color={C.textMuted}>
              {plural(s.totalWins, "win")}
              {s.isHolder ? ", has the belt" : ""}
            </Text>
          </VStack>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="20px" color={s.isLeader ? C.gold : C.text}>
            {s.longestReign}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

// ── Decided ──────────────────────────────────────────────────────────────────

const RECORD_LABEL: Record<BrokenRecord, string> = {
  "longest-reign": "longest run",
  "most-wins": "most wins in a game",
  "titles-in-a-row": "titles in a row",
};

function Champion({
  champion,
  session,
  store,
  onPlayOn,
}: {
  champion: string;
  session: BeltSession;
  store: BeltStore;
  /** Set when the title is certain but games are left. */
  onPlayOn?: () => void;
}) {
  const view = deriveView(session);
  const champ = view.standings.find((s) => s.player === champion);
  const best = champ?.longestReign ?? 0;
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [leaving, go] = useGo();
  const [saveState, setSaveState] = useState<"saving" | "saved" | "local">("saving");
  const [broken, setBroken] = useState<BrokenRecord[]>([]);
  const [fresh] = useState(
    () => BeltStore.load(session.id) !== null && Date.now() - finishedAt(session) < FRESH_MS,
  );

  // Decided, so keep it: save to the account (retried from the belt home if
  // there's no signal).
  useEffect(() => {
    if (BeltStore.isSynced(session.id)) {
      setSaveState("saved");
      return;
    }
    let cancelled = false;
    saveBeltGameAction(session)
      .catch(() => ({ ok: false, broken: [] as BrokenRecord[] }))
      .then((res) => {
        if (cancelled) return; // the result changed, or another run took over
        if (res.ok) BeltStore.markSynced(session.id);
        setSaveState(res.ok ? "saved" : "local");
        setBroken(res.broken);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    // Celebrate the finish, not every later look back at the result.
    if (Date.now() - finishedAt(session) > 60_000) return;
    let cancelled = false;
    import("canvas-confetti")
      .then((m) => {
        if (cancelled) return;
        m.default({
          particleCount: 140,
          spread: 75,
          origin: { y: 0.3 },
          colors: ["#DFB958", "#F5E4B8", "#C55070", "#FBF3DF"],
          disableForReducedMotion: true,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session]);

  const undo = () => {
    // The game is live again, so its saved copy must not count as a title.
    if (BeltStore.isSynced(session.id)) deleteBeltGameAction(session.id).catch(() => {});
    store.undo();
  };

  const share = async () => {
    const node = cardRef.current;
    if (!node || sharing) return;
    setSharing(true);
    try {
      await nextPaint();
      const url = await nodeToPng(node);
      const { shared } = await shareOrDownloadImage(url, `${slugify(session.name)}-champion.png`, {
        title: "Hold the Belt",
        text: `${champion} holds the belt with ${best} in a row`,
      });
      if (!shared) toaster.create({ type: "success", title: "Image saved" });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError"))
        toaster.create({ type: "error", title: "Couldn’t make the image. Try again." });
    } finally {
      setSharing(false);
    }
  };

  const how = onPlayOn
    ? `Can’t be caught, with ${plural(view.gamesLeft, "game")} to spare`
    : view.champReason === "streak"
      ? `Won ${session.targetStreak} in a row`
      : `Longest run after ${plural(view.gamesPlayed, "game")}: ${best} in a row`;
  const quiet = {
    type: "button",
    h: "44px",
    px: 4,
    fontSize: "14px",
    color: C.textSoft,
    cursor: "pointer",
  } as const;

  return (
    <CreaseScreen>
      <HStack justify="space-between" minH="44px" pb={1}>
        <HomeButton href="/belt" label="Hold the Belt home" />
        <Eyebrow>{plural(view.gamesPlayed, "game")} played</Eyebrow>
      </HStack>

      <VStack gap={2} pt={1} textAlign="center">
        <BeltArt />
        <Text fontSize="15px" fontWeight="500" color={C.gold}>
          Belt champion
        </Text>
        <BigTitle size={champion.length > 9 ? "38px" : "54px"}>{champion}</BigTitle>
        <Text fontSize="15px" color={C.textSoft}>
          {how}
        </Text>
      </VStack>

      {broken.length > 0 && (
        <HStack mt={4} gap={2.5} px={4} py={3} borderRadius="16px" bg={C.gold} color={C.ground} role="status">
          <LuCrown size={22} />
          <Text fontWeight="600" fontSize="15px">
            New record: {broken.map((b) => RECORD_LABEL[b]).join(", ")}
          </Text>
        </HStack>
      )}

      <VStack align="stretch" gap={6} pt={6}>
        <Section title="Standings" aside="Best run">
          <Standings session={session} standings={view.standings} />
        </Section>
        <Section title="How the belt moved" aside="Wins">
          <Reigns session={session} />
        </Section>
      </VStack>

      <VStack gap={0} pt={5} pb={5}>
        <Text fontSize="13px" color={C.textMuted} role="status">
          {saveState === "saved"
            ? "Saved to your account"
            : saveState === "saving"
              ? "Saving to your account"
              : "Saved on this phone. It uploads when you’re back online"}
        </Text>
        <HStack gap={0} wrap="wrap" justify="center">
          {fresh && (
            <Btn {...quiet} onClick={undo} disabled={saveState === "saving"}>
              Undo last result
            </Btn>
          )}
          {fresh && onPlayOn && (
            <Btn {...quiet} onClick={onPlayOn}>
              Play the last {view.gamesLeft === 1 ? "game" : `${view.gamesLeft} games`}
            </Btn>
          )}
        </HStack>
        <DeleteGame
          remove={() => deleteBeltGameAction(session.id)}
          onDeleted={() => BeltStore.remove(session.id)}
          homeHref="/belt"
        />
      </VStack>

      <CreaseFooter>
        <HStack gap={2.5}>
          <Btn
            type="button"
            disabled={leaving}
            aria-busy={leaving}
            onClick={() => go(() => `/belt/${store.rematch().id}`)}
            display="flex"
            alignItems="center"
            justifyContent="center"
            w="110px"
            h="58px"
            flexShrink={0}
            borderRadius="18px"
            borderWidth="1px"
            borderColor={C.lineStrong}
            bg={C.surface}
            color={C.text}
            fontFamily={HEADING_FONT}
            fontWeight="700"
            fontSize="16px"
            cursor="pointer"
          >
            {leaving ? <BusyLabel>{null}</BusyLabel> : "Rematch"}
          </Btn>
          <PrimaryButton onClick={share} busy={sharing && "Making image"}>
            <LuShare2 size={20} />
            Share result
          </PrimaryButton>
        </HStack>
        <QuietLink href="/belt/new">New game with different players</QuietLink>
      </CreaseFooter>

      {/* Off-screen card for the PNG capture. */}
      <Box position="fixed" top={0} left="-99999px" pointerEvents="none" aria-hidden>
        <BeltShareCard
          ref={cardRef}
          champion={champion}
          how={how}
          standings={view.standings}
          games={view.gamesPlayed}
          target={session.targetStreak}
          date={new Date(finishedAt(session)).toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          })}
        />
      </Box>
    </CreaseScreen>
  );
}

/** The game as a story: who held the belt, whom they beat, and for how long. */
function Reigns({ session }: { session: BeltSession }) {
  return (
    <VStack align="stretch" gap={0} borderRadius="18px" bg={C.surface} px={4}>
      {deriveReigns(session).map((r, i) => (
        <HStack key={i} gap={3} py={2.5} borderTopWidth={i ? "1px" : 0} borderColor={C.line}>
          <Initials name={r.player} fill={fillFor(session.players, r.player)} size={36} />
          <VStack align="start" gap={0} flex="1" minW={0}>
            <Text fontSize="16px" fontWeight="500" truncate maxW="full">
              {r.player}
            </Text>
            <Text fontSize="13px" color={C.textMuted}>
              beat {r.beat.join(", ")}
            </Text>
          </VStack>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="20px">
            {r.beat.length}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

function BeltMissing() {
  return (
    <CreaseScreen>
      <VStack gap={4} py={20} textAlign="center" flex="1" justify="center">
        <Box color={C.textMuted}>
          <LuSwords size={48} />
        </Box>
        <BigTitle size="26px">Game not found</BigTitle>
        <Text fontSize="15px" color={C.textMuted} maxW="320px">
          It may have been deleted, or it’s still being played on the phone that
          started it.
        </Text>
        <Box w="full" maxW="320px">
          <PrimaryLink href="/belt/new" icon={<LuPlay size={20} />}>Start a new game</PrimaryLink>
        </Box>
      </VStack>
    </CreaseScreen>
  );
}
