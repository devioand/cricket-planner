"use client";

import { Box, chakra, Grid, HStack, Text, VStack } from "@chakra-ui/react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  LuArrowUp,
  LuCrown,
  LuFlag,
  LuPause,
  LuPlay,
  LuShare2,
  LuShield,
  LuTimer,
  LuTrophy,
  LuUndo2,
  LuVolume2,
  LuVolumeX,
  LuZap,
} from "react-icons/lu";
import { toaster } from "@/components/ui/toaster";
import {
  nextPaint,
  nodeToPng,
  shareOrDownloadImage,
  slugify,
} from "@/components/tournaments/share/capture";
import {
  deleteCreaseGameAction,
  getCreaseGameAction,
  saveCreaseGameAction,
} from "@/app/crease/actions";
import { CreaseStore } from "@/lib/hold-the-crease/crease-store";
import { type BrokenRecord, finishedAt, isFinished } from "@/lib/hold-the-crease/records";
import { renameCrease } from "@/lib/names";
import { useNames } from "@/components/people/faces";
import {
  capReached,
  deriveAwards,
  deriveView,
  formatClock,
  inningsMs,
  runsOf,
} from "@/lib/hold-the-crease/engine";
import type { CreaseSession, CreaseView, HowOut } from "@/lib/hold-the-crease/types";
import { buzz, useWakeLock } from "@/components/quick-game/device";
import { CreaseShareCard } from "./crease-share-card";
import {
  BigTitle,
  BusyLabel,
  DeleteGame,
  HomeButton,
  PrimaryButton,
  PrimaryLink,
  QuietLink,
  useGo,
} from "@/components/quick-game/kit";
import { GameLoading } from "@/components/quick-game/loading";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  Eyebrow,
  HEADING_FONT,
  Initials,
  fillFor,
} from "./crease-theme";

const Btn = chakra("button");
const HOLD_MS = 900;
const MUTE_KEY = "cricket-planner:crease:muted";

export function CreasePlay({ id }: { id: string }) {
  const [store, setStore] = useState<CreaseStore | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const session = CreaseStore.load(id);
    if (session) {
      setStore(new CreaseStore(session));
      return;
    }
    // Not on this phone: it may be a finished game saved from another one.
    let cancelled = false;
    getCreaseGameAction(id)
      .catch(() => null)
      .then((remote) => {
        if (cancelled) return;
        if (!remote) return setNotFound(true);
        CreaseStore.markSynced(remote.id);
        setStore(new CreaseStore(remote));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound) return <CreaseMissing />;
  if (!store) return <GameLoading />;
  return <CreasePlayInner key={store.getSnapshot().id} store={store} />;
}

// ── Clock + device helpers ───────────────────────────────────────────────────

/** Re-render on a short interval while `active`; returns the current time. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

let audioCtx: AudioContext | null = null;
function tone(freqs: number[], dur = 0.18, gain = 0.18) {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    const ctx = audioCtx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = ctx.currentTime + i * dur;
      osc.type = "triangle";
      osc.frequency.value = f;
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur);
    });
  } catch {
    // sound is a nicety; never break the game for it
  }
}
function useMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    setMuted(window.localStorage.getItem(MUTE_KEY) === "1");
  }, []);
  const toggle = useCallback(() => {
    setMuted((m) => {
      window.localStorage.setItem(MUTE_KEY, m ? "0" : "1");
      return !m;
    });
  }, []);
  return [muted, toggle];
}

// ── Router between screens ───────────────────────────────────────────────────

function CreasePlayInner({ store }: { store: CreaseStore }) {
  const played = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  // This phone's copy has the names as they were typed. While a game is on they
  // stay put; once it's over, show what people call themselves now.
  const names = useNames();
  const session = useMemo(
    () => (isFinished(played) ? renameCrease(played, names) : played),
    [played, names],
  );
  const last = session.innings[session.innings.length - 1];
  const live = !!last && last.endedAt === null;
  const running = live && !last.pauses.some((p) => p.to === null);
  const now = useNow(running);
  const view = deriveView(session, now);
  const [muted, toggleMute] = useMuted();
  // Index of an innings that just ended, while its summary is on screen.
  const [summaryOf, setSummaryOf] = useState<number | null>(null);

  useWakeLock(live);

  // Reaching the cap ends the innings: "carried the bat".
  useEffect(() => {
    if (live && capReached(session, now)) {
      store.carryBat(now);
      setSummaryOf(session.innings.length - 1);
      if (!muted) tone([660, 880, 1100], 0.16);
      buzz([120, 60, 120, 60, 240]);
    }
  }, [live, now, session, store, muted]);

  if (summaryOf !== null && session.innings[summaryOf]?.endedAt != null) {
    return (
      <OutSummary
        session={session}
        index={summaryOf}
        store={store}
        onNext={() => setSummaryOf(null)}
        onUndo={() => {
          store.undoOut();
          setSummaryOf(null);
        }}
      />
    );
  }
  if (view.phase === "done") return <Champion session={session} view={view} store={store} />;
  if (view.phase === "batting")
    return (
      <Live
        session={session}
        view={view}
        store={store}
        muted={muted}
        onToggleMute={toggleMute}
        onOut={() => {
          store.out();
          setSummaryOf(session.innings.length - 1);
          buzz(200);
        }}
      />
    );
  return (
    <Between
      session={session}
      view={view}
      onStart={() => {
        if (!muted) tone([523], 0.12, 0.12); // also unlocks audio on iOS
        store.start();
      }}
    />
  );
}

// ── Shared pieces ────────────────────────────────────────────────────────────

function GameTopBar({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <HStack justify="space-between" gap={3} minH="44px" pb={1}>
      {left}
      {right}
    </HStack>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <VStack align="start" gap={0.5} p={3} borderRadius="14px" bg={C.surface}>
      <Text fontSize="12px" color={C.textMuted}>
        {label}
      </Text>
      <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="24px" lineHeight="1.1">
        {value}
      </Text>
    </VStack>
  );
}

function ordinal(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

const plusSec = (ms: number) => ms + 1000; // one clear second to take the lead

// ── Live clock ───────────────────────────────────────────────────────────────

function Live({
  session,
  view,
  store,
  muted,
  onToggleMute,
  onOut,
}: {
  session: CreaseSession;
  view: CreaseView;
  store: CreaseStore;
  muted: boolean;
  onToggleMute: () => void;
  onOut: () => void;
}) {
  const inn = view.current!;
  const batter = inn.player;
  const score = view.currentScoreMs;
  const target = view.targetMs;
  const ahead = target !== null && score > target;
  const runs = runsOf(inn);
  const n = session.players.length;

  // New-leader moment: fire once when the batter goes past the target.
  const wasAhead = useRef(ahead);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (ahead && !wasAhead.current && view.chasing) {
      setCelebrate(true);
      if (!muted) tone([392, 523, 659, 784], 0.14, 0.22);
      buzz([180, 80, 180, 80, 400]);
    }
    wasAhead.current = ahead;
  }, [ahead, muted, view.chasing]);
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(false), 3200);
    return () => clearTimeout(t);
  }, [celebrate]);

  // A soft chime on each completed minute.
  const minute = Math.floor(view.currentMs / 60000);
  const lastMinute = useRef(minute);
  useEffect(() => {
    if (minute > lastMinute.current && !muted) tone([880], 0.12, 0.1);
    lastMinute.current = minute;
  }, [minute, muted]);

  // Ring: toward the target if chasing, else toward the cap, else a per-minute sweep.
  const ringGoal = target ?? (session.capSeconds ? session.capSeconds * 1000 : 60000);
  const pct = target !== null || session.capSeconds
    ? Math.min(score / Math.max(ringGoal, 1), 1)
    : (view.currentMs % 60000) / 60000;
  const circumference = 2 * Math.PI * 130;

  // Has anyone else banked a time yet? If not, this batter sets the mark.
  const othersScored = view.standings.some(
    (r) => r.player !== batter && r.totalMs > 0,
  );

  let pill: string;
  if (target !== null && view.chasing) {
    pill = ahead
      ? `+${formatClock(score - target)} ahead of ${view.chasing}`
      : `−${formatClock(plusSec(target) - score)} to beat ${view.chasing}`;
  } else if (othersScored) {
    pill = "Building the lead";
  } else {
    pill = "Setting the time";
  }

  const bannerText = ahead
    ? `New leader · ${batter}`
    : !othersScored
      ? "First in · set the time to beat"
      : view.leader && view.leader.player !== batter
        ? `Leader · ${view.leader.player} ${formatClock(view.leader.totalMs)}`
        : `${batter} leads`;

  const ground = ahead ? C.groundGold : C.ground;
  const capLeft = session.capSeconds
    ? formatClock(session.capSeconds * 1000 - view.currentMs)
    : null;

  return (
    <CreaseScreen bg={ground}>
      <GameTopBar
        left={
          <HStack
            gap={2}
            h="32px"
            px={3}
            borderRadius="full"
            bg={C.surface}
            fontSize="13px"
            color={C.textSoft}
          >
            <Box w="8px" h="8px" borderRadius="full" bg={view.paused ? C.gold : C.live} />
            {view.paused ? "Paused · clock stopped" : "Live"}
          </HStack>
        }
        right={
          <HStack gap={2}>
            <Text fontSize="13px" color={C.textMuted}>
              {session.rounds > 1 ? `R${view.round} · ` : ""}
              {view.batterIndex + 1} of {n}
            </Text>
            <Btn
              type="button"
              aria-label={muted ? "Turn sound on" : "Turn sound off"}
              onClick={onToggleMute}
              w="44px"
              h="44px"
              borderRadius="full"
              color={C.textMuted}
              display="flex"
              alignItems="center"
              justifyContent="center"
              cursor="pointer"
            >
              {muted ? <LuVolumeX size={18} /> : <LuVolume2 size={18} />}
            </Btn>
          </HStack>
        }
      />

      <VStack gap={0} pt={2}>
        <Eyebrow>At the crease</Eyebrow>
        <Text
          fontFamily={HEADING_FONT}
          fontWeight="800"
          fontSize="40px"
          lineHeight="1.05"
          textTransform="uppercase"
          textAlign="center"
          maxW="full"
          truncate
        >
          {batter}
        </Text>
      </VStack>

      {/* The ring + stopwatch */}
      <Box position="relative" w="full" maxW="300px" mx="auto" mt={2} aspectRatio="1">
        <svg viewBox="0 0 300 300" width="100%" height="100%" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <circle cx="150" cy="150" r="130" fill="none" stroke={C.surface} strokeWidth="18" />
          <circle
            cx="150"
            cy="150"
            r="130"
            fill="none"
            stroke={ahead ? C.gold : C.rose}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - pct)}
            transform="rotate(-90 150 150)"
            style={{ transition: "stroke-dashoffset .25s linear, stroke .4s" }}
          />
          {target !== null && <circle cx="150" cy="20" r="7" fill={C.ground} stroke={C.gold} strokeWidth="3" />}
        </svg>
        <VStack position="absolute" inset={0} justify="center" gap={1}>
          <Text fontSize="12px" letterSpacing="0.1em" textTransform="uppercase" color={C.textMuted}>
            {ahead ? "New best" : view.paused ? "Paused" : "Time at crease"}
          </Text>
          <Text
            role="timer"
            aria-live="off"
            fontFamily={HEADING_FONT}
            fontWeight="800"
            fontSize={{ base: "clamp(56px, 19vw, 76px)", md: "76px" }}
            lineHeight="1"
            letterSpacing="-0.03em"
            fontVariantNumeric="tabular-nums"
            color={ahead ? C.gold : view.paused ? C.goldDeep : C.text}
          >
            {formatClock(view.currentMs)}
          </Text>
          <Box
            h="30px"
            px={3}
            borderRadius="full"
            bg={ahead ? C.gold : C.surface}
            color={ahead ? C.ground : C.textSoft}
            display="flex"
            alignItems="center"
            fontFamily={HEADING_FONT}
            fontWeight="700"
            fontSize="15px"
            fontVariantNumeric="tabular-nums"
            maxW="230px"
          >
            <Text truncate>{pill}</Text>
          </Box>
        </VStack>
      </Box>

      <HStack
        mt={3}
        h="44px"
        borderRadius="14px"
        justify="center"
        gap={2}
        bg={ahead ? C.gold : C.surface}
        color={ahead ? C.ground : "#F5E4B8"}
        fontFamily={HEADING_FONT}
        fontWeight="800"
        fontSize="15px"
        letterSpacing="0.04em"
        textTransform="uppercase"
        transition="background .4s"
        px={3}
      >
        <LuCrown size={18} />
        <Text truncate>{bannerText}</Text>
      </HStack>

      {/* Runs / balls */}
      <VStack align="stretch" gap={2} mt={3.5}>
        <HStack justify="space-between" fontSize="13px" color={C.textMuted}>
          <Text>
            Runs <Box as="b" fontFamily={HEADING_FONT} fontSize="16px" color={C.text}>{runs}</Box>
            {session.runBonusSeconds > 0 && runs > 0 && (
              <Box as="span" color={C.gold}> +{runs * session.runBonusSeconds}s</Box>
            )}
          </Text>
          <Text>
            Balls <Box as="b" fontFamily={HEADING_FONT} fontSize="16px" color={C.text}>{inn.shots.length}</Box>
          </Text>
          {capLeft && (
            <Text>
              Cap in <Box as="b" fontFamily={HEADING_FONT} fontSize="16px" color={C.text}>{capLeft}</Box>
            </Text>
          )}
        </HStack>
        <Grid templateColumns="repeat(5, minmax(0, 1fr))" gap={1.5}>
          {[
            { label: "Dot", runs: 0 },
            { label: "+1", runs: 1 },
            { label: "+2", runs: 2 },
            { label: "4", runs: 4 },
            { label: "6", runs: 6 },
          ].map((b) => (
            <Btn
              key={b.label}
              type="button"
              aria-label={b.runs === 0 ? "Dot ball" : `${b.runs} run${b.runs === 1 ? "" : "s"}`}
              onClick={() => store.shot(b.runs)}
              h="44px"
              borderRadius="12px"
              borderWidth="1px"
              borderColor={b.runs >= 4 ? C.lineStrong : C.line}
              bg={b.runs >= 4 ? C.raised : C.surface}
              color={b.runs === 6 ? C.gold : b.runs === 0 ? C.textSoft : C.text}
              fontFamily={HEADING_FONT}
              fontWeight={b.runs >= 4 ? "800" : "700"}
              fontSize="15px"
              cursor="pointer"
              _active={{ transform: "scale(0.96)" }}
              style={{ touchAction: "manipulation" }}
            >
              {b.label}
            </Btn>
          ))}
        </Grid>
        <HStack justify="space-between" minH="32px">
          {inn.shots.length > 0 ? (
            <Btn type="button" onClick={() => store.undoShot()} color={C.textMuted} fontSize="13px" h="32px" cursor="pointer" display="flex" alignItems="center" gap={1}>
              <LuUndo2 size={14} /> Undo last ball
            </Btn>
          ) : view.currentMs < 20000 ? (
            <Btn type="button" onClick={() => store.cancelStart()} color={C.textMuted} fontSize="13px" h="32px" cursor="pointer">
              Wrong batter? Cancel start
            </Btn>
          ) : (
            <span />
          )}
          <Text fontSize="12px" color={C.textMuted}>
            Pauses never count
          </Text>
        </HStack>
      </VStack>

      <CreaseFooter bg={ground}>
        <HStack gap={2.5}>
          <Btn
            type="button"
            onClick={() => (view.paused ? store.resume() : store.pause())}
            w="88px"
            h="72px"
            flexShrink={0}
            borderRadius="20px"
            borderWidth="1px"
            borderColor={C.lineStrong}
            bg={view.paused ? C.gold : C.surface}
            color={view.paused ? C.ground : "#F5E4B8"}
            display="flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            gap={1}
            fontSize="12px"
            fontWeight="500"
            cursor="pointer"
          >
            {view.paused ? <LuPlay size={22} /> : <LuPause size={22} />}
            {view.paused ? "Resume" : "Pause"}
          </Btn>
          <HoldToOut onOut={onOut} />
        </HStack>
      </CreaseFooter>

      {celebrate && (
        <NewLeaderOverlay
          batter={batter}
          passed={view.chasing}
          passedMs={target ?? 0}
          clock={formatClock(view.currentMs)}
          lead={formatClock(Math.max(0, score - (target ?? 0)))}
          onClose={() => setCelebrate(false)}
        />
      )}
    </CreaseScreen>
  );
}

/** Press-and-hold so a pocket tap never ends an innings. Keyboard: Enter/Space. */
function HoldToOut({ onOut }: { onOut: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(() => cancel, []);
  return (
    <Btn
      type="button"
      onPointerDown={(e) => {
        try {
          // Keep the hold if the thumb slides a little off the button.
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // capture is a nicety; never block an out on it
        }
        setHolding(true);
        timer.current = setTimeout(() => {
          timer.current = null;
          setHolding(false);
          onOut();
        }, HOLD_MS);
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // Keyboard activation (no pointer) confirms straight away.
        if (e.detail === 0) onOut();
      }}
      flex="1"
      position="relative"
      overflow="hidden"
      h="72px"
      borderRadius="20px"
      bg={C.lineStrong}
      color={C.text}
      cursor="pointer"
      userSelect="none"
      style={{ touchAction: "none", WebkitTouchCallout: "none" }}
    >
      <Box
        position="absolute"
        left={0}
        top={0}
        bottom={0}
        bg={C.rose}
        style={{
          width: holding ? "100%" : "0%",
          transition: holding ? `width ${HOLD_MS}ms linear` : "width .15s",
        }}
      />
      <VStack position="relative" gap={0}>
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px" letterSpacing="0.04em" textTransform="uppercase">
          {holding ? "Keep holding" : "Out"}
        </Text>
        <Text fontSize="12px" color={C.textSoft}>
          Press and hold
        </Text>
      </VStack>
    </Btn>
  );
}

function NewLeaderOverlay({
  batter,
  passed,
  passedMs,
  clock,
  lead,
  onClose,
}: {
  batter: string;
  passed: string | null;
  passedMs: number;
  clock: string;
  lead: string;
  onClose: () => void;
}) {
  return (
    <Btn
      type="button"
      onClick={onClose}
      aria-label="New leader. Tap to go back to the clock"
      position="fixed"
      inset={0}
      zIndex={30}
      bg={C.gold}
      color={C.ground}
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap={2}
      px={6}
      cursor="pointer"
      className="crease-pop-in"
    >
      <Box
        w="150px"
        h="150px"
        borderRadius="full"
        bg={C.ground}
        color={C.gold}
        display="flex"
        alignItems="center"
        justifyContent="center"
        className="crease-pop"
      >
        <LuCrown size={78} strokeWidth={1.8} />
      </Box>
      <Text mt={6} fontFamily={HEADING_FONT} fontWeight="800" fontSize="58px" lineHeight="0.92" letterSpacing="-0.03em" textTransform="uppercase" textAlign="center">
        New
        <br />
        leader
      </Text>
      <Text mt={2} fontFamily={HEADING_FONT} fontWeight="800" fontSize="26px" maxW="full" truncate>
        {batter}
      </Text>
      {passed && (
        <Text fontSize="15px" color="#4A331B">
          just passed {passed}’s {formatClock(passedMs)}
        </Text>
      )}
      <HStack mt={5} w="full" maxW="350px" justify="space-between" p={4} borderRadius="20px" bg={C.ground} color={C.text}>
        <VStack align="start" gap={0}>
          <Text fontSize="12px" letterSpacing="0.1em" textTransform="uppercase" color={C.textMuted}>
            Still going
          </Text>
          <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="40px" lineHeight="1" color={C.gold}>
            {clock}
          </Text>
        </VStack>
        <Box h="34px" px={3} borderRadius="full" bg={C.gold} color={C.ground} display="flex" alignItems="center" fontFamily={HEADING_FONT} fontWeight="800" fontSize="15px">
          +{lead} ahead
        </Box>
      </HStack>
      <style>{`
        @keyframes creasePop { from { transform: scale(.6); opacity: 0 } to { transform: none; opacity: 1 } }
        .crease-pop { animation: creasePop .5s cubic-bezier(.2,1.4,.4,1) both }
        @media (prefers-reduced-motion: reduce) { .crease-pop { animation: none } }
      `}</style>
    </Btn>
  );
}

// ── Out summary ──────────────────────────────────────────────────────────────

const HOW_OUT: { id: HowOut; label: string }[] = [
  { id: "bowled", label: "Bowled" },
  { id: "caught", label: "Caught" },
  { id: "run-out", label: "Run out" },
  { id: "lbw", label: "LBW" },
  { id: "hit-wicket", label: "Hit wicket" },
  { id: "other", label: "Other" },
];

function OutSummary({
  session,
  index,
  store,
  onNext,
  onUndo,
}: {
  session: CreaseSession;
  index: number;
  store: CreaseStore;
  onNext: () => void;
  onUndo: () => void;
}) {
  const inn = session.innings[index];
  // Nothing is live while the summary shows, so the clock time is irrelevant.
  const view = deriveView(session, 0);
  const ms = inningsMs(session, inn, 0);
  const pausedMs = inn.pauses.reduce(
    (sum, p) => sum + Math.max(0, (p.to ?? inn.endedAt ?? 0) - p.from),
    0,
  );
  const pos = view.standings.findIndex((r) => r.player === inn.player) + 1;
  const me = view.standings[pos - 1];
  const top = view.standings[0];
  const second = view.standings.find((r) => r.player !== inn.player);
  const waiting = view.phase === "done"
    ? []
    : view.roundOrder.slice(view.batterIndex).filter((p) => p !== inn.player);

  let rankLine: string;
  if (pos === 1 && second) {
    rankLine = `+${formatClock(me.totalMs - second.totalMs)} clear of ${second.player}.`;
  } else if (top && me) {
    rankLine = `${formatClock(top.totalMs - me.totalMs)} behind ${top.player}.`;
  } else rankLine = "";
  if (waiting.length > 0) {
    rankLine += ` ${waiting.length === 1 ? `${waiting[0]} still to bat.` : `${waiting.length} still to bat this round.`}`;
  }

  const next = view.phase === "done" ? null : view.batter;
  const nextLine =
    next && view.targetMs !== null
      ? `${next} needs ${formatClock(plusSec(view.targetMs))} to lead`
      : next
        ? `${next} to the crease`
        : "Every innings is in";

  return (
    <CreaseScreen>
      <GameTopBar
        left={
          <HStack gap={2} h="32px" px={3} borderRadius="full" bg={C.surface} fontSize="13px" color={C.textSoft}>
            <Box w="8px" h="8px" borderRadius="full" bg={inn.carriedBat ? C.gold : C.rose} />
            {inn.carriedBat ? "Carried the bat" : "Innings over"}
          </HStack>
        }
        right={
          <Text fontSize="13px" color={C.textMuted}>
            {session.rounds > 1 ? `Round ${inn.round} of ${session.rounds}` : "One round"}
          </Text>
        }
      />

      <VStack gap={0} pt={5} textAlign="center">
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="22px" textTransform="uppercase" letterSpacing="0.02em" maxW="full" truncate>
          {inn.player}
        </Text>
        <Text
          fontFamily={HEADING_FONT}
          fontWeight="800"
          fontSize={{ base: "clamp(72px, 26vw, 104px)", md: "104px" }}
          lineHeight="0.95"
          letterSpacing="-0.04em"
          color={C.gold}
          fontVariantNumeric="tabular-nums"
        >
          {formatClock(ms)}
        </Text>
        <Text fontSize="14px" color={C.textMuted} mt={1}>
          {inn.carriedBat ? "Hit the cap. Unbeaten." : "at the crease"}
        </Text>
      </VStack>

      {!inn.carriedBat && (
        <VStack align="stretch" gap={2.5} pt={5}>
          <Text fontFamily={HEADING_FONT} fontWeight="700" fontSize="13px" letterSpacing="0.08em" textTransform="uppercase" color={C.textSoft}>
            How out
          </Text>
          <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap={1.5} role="radiogroup" aria-label="How out">
            {HOW_OUT.map((h) => {
              const on = inn.howOut === h.id;
              return (
                <Btn
                  key={h.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => store.setHowOut(h.id)}
                  h="44px"
                  borderRadius="12px"
                  borderWidth="1px"
                  borderColor={on ? C.gold : C.line}
                  bg={on ? C.gold : C.surface}
                  color={on ? C.ground : C.textSoft}
                  fontWeight={on ? "600" : "400"}
                  fontSize="14px"
                  cursor="pointer"
                >
                  {h.label}
                </Btn>
              );
            })}
          </Grid>
        </VStack>
      )}

      <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap={2} mt={4}>
        <StatTile label="Runs" value={String(runsOf(inn))} />
        <StatTile label="Balls" value={String(inn.shots.length)} />
        <StatTile label="Paused" value={formatClock(pausedMs)} />
      </Grid>

      {me && (
        <HStack
          mt={3}
          p={4}
          gap={3.5}
          borderRadius="16px"
          borderWidth="1px"
          borderColor={pos === 1 ? C.gold : C.line}
          bg={pos === 1 ? "transparent" : C.surface}
        >
          <Box
            w="48px"
            h="48px"
            flexShrink={0}
            borderRadius="full"
            bg={pos === 1 ? C.gold : C.raised}
            color={pos === 1 ? C.ground : C.text}
            display="flex"
            alignItems="center"
            justifyContent="center"
            fontFamily={HEADING_FONT}
            fontWeight="800"
            fontSize="18px"
          >
            {ordinal(pos)}
          </Box>
          <VStack align="start" gap={0.5} minW={0}>
            <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="17px">
              {pos === 1 ? "Top of the table" : `${ordinal(pos)} on the table`}
            </Text>
            <Text fontSize="14px" color={C.textSoft}>
              {rankLine.trim()}
            </Text>
          </VStack>
        </HStack>
      )}

      <CreaseFooter>
        <VStack align="stretch" gap={1.5}>
          <PrimaryButton onClick={onNext}>
            <VStack gap={0}>
              <span>{view.phase === "done" ? "See the champion" : "Next batter"}</span>
              <Text as="span" fontFamily="body" fontSize="12px" fontWeight="500" textTransform="none" letterSpacing="0">
                {nextLine}
              </Text>
            </VStack>
          </PrimaryButton>
          <Btn
            type="button"
            onClick={onUndo}
            h="44px"
            color={C.textMuted}
            fontSize="14px"
            display="flex"
            alignItems="center"
            justifyContent="center"
            gap={2}
            cursor="pointer"
          >
            <LuUndo2 size={16} />
            {inn.carriedBat ? "Undo, back to the clock" : "Undo out, back to the clock"}
          </Btn>
        </VStack>
      </CreaseFooter>
    </CreaseScreen>
  );
}

// ── Between batters ──────────────────────────────────────────────────────────

function Between({
  session,
  view,
  onStart,
}: {
  session: CreaseSession;
  view: CreaseView;
  onStart: () => void;
}) {
  const batter = view.batter!;
  const batted = new Set(session.innings.map((i) => i.player));
  const anyScore = view.standings.some((r) => r.totalMs > 0);
  const topMs = Math.max(1, ...view.standings.map((r) => r.totalMs));
  const roundDone = session.innings.filter((i) => i.round === view.round).length;
  const mine = view.standings.find((r) => r.player === batter);
  const firstBall = session.innings.length === 0;

  return (
    <CreaseScreen>
      <GameTopBar
        left={<HomeButton href="/crease" label="Hold the Crease home" />}
        right={
          <HStack gap={3}>
            <Text fontSize="13px" color={C.textMuted} letterSpacing="0.06em" textTransform="uppercase">
              {session.rounds > 1 ? `Round ${view.round} · ` : ""}
              {roundDone} of {session.players.length} batted
            </Text>
            {session.rounds > 1 && (
              <HStack gap={1.5} aria-hidden="true">
                {Array.from({ length: session.rounds }, (_, i) => (
                  <Box key={i} w="22px" h="6px" borderRadius="3px" bg={i < view.round ? C.gold : C.raised} />
                ))}
              </HStack>
            )}
          </HStack>
        }
      />

      <Box pt={3}>
        <BigTitle>{firstBall ? "Ready to go" : "Time race"}</BigTitle>
        {firstBall && (
          <Text mt={1} fontSize="15px" color={C.textMuted}>
            {session.capSeconds
              ? `Cap ${formatClock(session.capSeconds * 1000)} a turn. `
              : ""}
            {session.rounds > 1 ? `${session.rounds} rounds. ` : ""}
            Most time at the crease wins.
          </Text>
        )}
      </Box>

      {anyScore && (
        <VStack align="stretch" gap={3.5} mt={5}>
          {view.standings.map((r, i) => {
            const hasBatted = batted.has(r.player);
            const isNext = r.player === batter;
            return (
              <VStack key={r.player} align="stretch" gap={1.5}>
                <HStack justify="space-between" align="baseline">
                  <HStack gap={2} minW={0}>
                    <Box w="16px" color={C.gold} flexShrink={0}>
                      {r.isLeader && <LuCrown size={16} />}
                    </Box>
                    <Text fontSize="16px" fontWeight="500" truncate color={hasBatted ? C.text : C.textSoft}>
                      {r.player}
                    </Text>
                  </HStack>
                  {r.totalMs > 0 ? (
                    <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="18px" color={i === 0 ? C.gold : C.text} fontVariantNumeric="tabular-nums">
                      {formatClock(r.totalMs)}
                    </Text>
                  ) : (
                    <Text fontSize="14px" color={isNext ? C.gold : C.textMuted}>
                      {isNext ? "Up next" : "Waiting"}
                    </Text>
                  )}
                </HStack>
                {r.totalMs > 0 ? (
                  <Box h="18px" borderRadius="9px" bg={C.surface}>
                    <Box
                      h="18px"
                      borderRadius="9px"
                      bg={i === 0 ? C.gold : C.rose}
                      style={{ width: `${Math.max(4, (r.totalMs / topMs) * 100)}%`, transition: "width .8s cubic-bezier(.2,.9,.3,1)" }}
                    />
                  </Box>
                ) : (
                  <Box h="18px" borderRadius="9px" borderWidth="1px" borderStyle="dashed" borderColor={isNext ? C.lineStrong : C.line} />
                )}
              </VStack>
            );
          })}
        </VStack>
      )}

      <VStack
        align="stretch"
        gap={3.5}
        mt={6}
        p={4.5}
        borderRadius="22px"
        bg={C.surface}
        borderWidth="1px"
        borderColor={C.line}
      >
        <HStack gap={3.5}>
          <Initials name={batter} fill={fillFor(session.players, batter)} size={56} />
          <VStack align="start" gap={0} minW={0}>
            <Eyebrow>Up next</Eyebrow>
            <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="28px" lineHeight="1" textTransform="uppercase" truncate maxW="full">
              {batter}
            </Text>
          </VStack>
        </HStack>
        <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2}>
          <VStack align="start" gap={0.5} p={3} borderRadius="14px" bg={C.ground}>
            <Text fontSize="12px" color={C.textMuted}>
              {view.targetMs !== null ? "To take the lead" : "Target"}
            </Text>
            <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="26px" color={C.gold}>
              {view.targetMs !== null ? formatClock(plusSec(view.targetMs)) : "Set it"}
            </Text>
          </VStack>
          <VStack align="start" gap={0.5} p={3} borderRadius="14px" bg={C.ground}>
            <Text fontSize="12px" color={C.textMuted}>
              {mine && mine.totalMs > 0 ? "Banked so far" : "Batting"}
            </Text>
            <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="26px">
              {mine && mine.totalMs > 0
                ? formatClock(mine.totalMs)
                : `${ordinal(view.batterIndex + 1)} of ${session.players.length}`}
            </Text>
          </VStack>
        </Grid>
      </VStack>

      <CreaseFooter>
        <PrimaryButton onClick={onStart}>
          <LuPlay size={20} />
          Start {batter.length > 10 ? "the" : `${batter}’s`} clock
        </PrimaryButton>
      </CreaseFooter>
    </CreaseScreen>
  );
}

// ── Champion ─────────────────────────────────────────────────────────────────

function Champion({
  session,
  view,
  store,
}: {
  session: CreaseSession;
  view: CreaseView;
  store: CreaseStore;
}) {
  const awards = deriveAwards(session);
  const champ = view.standings[0];
  const second = view.standings[1];
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "local">("saving");
  const [broken, setBroken] = useState<BrokenRecord[]>([]);
  const [leaving, go] = useGo();

  // The game is over, so keep it: save to the account (retried from the crease
  // home if there's no signal).
  useEffect(() => {
    if (CreaseStore.isSynced(session.id)) {
      setSaveState("saved");
      return;
    }
    let cancelled = false;
    saveCreaseGameAction(session)
      .catch(() => ({ ok: false, broken: [] as BrokenRecord[] }))
      .then((res) => {
        if (res.ok) CreaseStore.markSynced(session.id);
        if (cancelled) return;
        setSaveState(res.ok ? "saved" : "local");
        setBroken(res.broken);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  const date = new Date(session.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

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

  const share = async () => {
    const node = cardRef.current;
    if (!node || sharing) return;
    setSharing(true);
    try {
      await nextPaint();
      const url = await nodeToPng(node);
      const { shared } = await shareOrDownloadImage(
        url,
        `${slugify(session.name)}-champion.png`,
        {
          title: "Hold the Crease",
          text: `${view.champion} held the crease for ${formatClock(champ.totalMs)}`,
        },
      );
      if (!shared) toaster.create({ type: "success", title: "Image saved" });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        toaster.create({ type: "error", title: "Couldn’t make the image. Try again." });
      }
    } finally {
      setSharing(false);
    }
  };

  // Two players: no empty third step, so the pair stays centred.
  const podium = [view.standings[1], view.standings[0], view.standings[2]].slice(
    0,
    Math.max(2, Math.min(3, view.standings.length)),
  );
  const heights = ["96px", "128px", "72px"];
  const fills = [C.goldDeep, C.gold, C.goldDark];
  const places = [2, 1, 3];

  const awardTiles: { icon: ReactNode; label: string; value: string }[] = [];
  if (awards.mostRuns) awardTiles.push({ icon: <LuArrowUp size={18} />, label: "Most runs", value: `${awards.mostRuns.player} · ${awards.mostRuns.runs}` });
  if (awards.carriedBat.length) awardTiles.push({ icon: <LuFlag size={18} />, label: "Carried the bat", value: awards.carriedBat.join(", ") });
  else if (awards.longestStay) awardTiles.push({ icon: <LuTimer size={18} />, label: "Longest single stay", value: `${awards.longestStay.player} · ${formatClock(awards.longestStay.ms)}` });
  if (awards.mostBalls) awardTiles.push({ icon: <LuShield size={18} />, label: "Most balls survived", value: `${awards.mostBalls.player} · ${awards.mostBalls.balls}` });
  if (awards.quickestOut) awardTiles.push({ icon: <LuZap size={18} />, label: "Quickest out", value: `${awards.quickestOut.player} · ${formatClock(awards.quickestOut.ms)}` });

  const title = view.coChampions.length
    ? [view.champion, ...view.coChampions].join(" & ")
    : view.champion;

  return (
    <CreaseScreen>
      <GameTopBar
        left={<HomeButton href="/crease" label="Hold the Crease home" />}
        right={
          <Text fontSize="13px" color={C.textMuted} letterSpacing="0.06em" textTransform="uppercase">
            Full time · {session.rounds} round{session.rounds === 1 ? "" : "s"}
          </Text>
        }
      />

      <VStack gap={1} pt={2} textAlign="center">
        <HStack gap={1.5} color={C.gold} fontSize="13px" letterSpacing="0.12em" textTransform="uppercase">
          <LuTrophy size={16} />
          <Text>{view.coChampions.length ? "Shared title" : "Crease champion"}</Text>
        </HStack>
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize={title && title.length > 9 ? "36px" : "52px"} lineHeight="1" letterSpacing="-0.02em" textTransform="uppercase">
          {title}
        </Text>
        <Text fontSize="15px" color={C.textSoft}>
          {formatClock(champ.totalMs)} at the crease
          {second && !view.coChampions.length ? ` · won by ${formatClock(champ.totalMs - second.totalMs)}` : ""}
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

      <HStack mt={5} align="end" justify="center" gap={2} h="200px">
        {podium.map((r, i) =>
          r ? (
            <VStack key={r.player} flex={i === 1 ? 1.15 : 1} gap={1.5} minW={0}>
              <Initials name={r.player} fill={fillFor(session.players, r.player)} size={i === 1 ? 52 : 44} ring={i === 1} />
              <VStack
                w="full"
                h={heights[i]}
                borderTopRadius="14px"
                bg={fills[i]}
                color={i === 2 ? C.text : C.ground}
                gap={0}
                pt={2.5}
                className="crease-rise"
                style={{ animationDelay: `${[0.15, 0, 0.3][i]}s` }}
              >
                <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize={i === 1 ? "34px" : "24px"} lineHeight="1">
                  {places[i]}
                </Text>
                <Text fontSize="13px" fontWeight="500" truncate maxW="full" px={1}>
                  {r.player} {formatClock(r.totalMs)}
                </Text>
              </VStack>
            </VStack>
          ) : (
            <Box key={i} flex={1} />
          ),
        )}
      </HStack>
      <Box h="2px" bg={C.line} />

      {awardTiles.length > 0 && (
        <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2} mt={4}>
          {awardTiles.slice(0, 4).map((a) => (
            <VStack key={a.label} align="start" gap={1} p={3} borderRadius="14px" bg={C.surface} minW={0}>
              <Box color={C.gold}>{a.icon}</Box>
              <Text fontSize="12px" color={C.textMuted}>
                {a.label}
              </Text>
              <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="16px" truncate maxW="full">
                {a.value}
              </Text>
            </VStack>
          ))}
        </Grid>
      )}

      {view.standings.length > 3 && (
        <VStack align="stretch" gap={1} mt={4}>
          {view.standings.slice(3).map((r, i) => (
            <HStack key={r.player} justify="space-between" py={2} borderTopWidth="1px" borderColor={C.surface} fontSize="14px">
              <Text color={C.textSoft}>
                {ordinal(i + 4)} · {r.player}
              </Text>
              <Text fontFamily={HEADING_FONT} fontWeight="700">
                {formatClock(r.totalMs)}
              </Text>
            </HStack>
          ))}
        </VStack>
      )}

      <Scorecard session={session} />

      <VStack gap={0} pt={3} pb={5}>
        <Text fontSize="13px" color={C.textMuted} role="status">
          {saveState === "saved"
            ? "Saved to your account"
            : saveState === "saving"
              ? "Saving to your account"
              : "Saved on this phone. It uploads when you’re back online"}
        </Text>
        <DeleteGame
          remove={() => deleteCreaseGameAction(session.id)}
          onDeleted={() => CreaseStore.remove(session.id)}
          homeHref="/crease"
        />
      </VStack>

      <CreaseFooter>
        <HStack gap={2.5}>
          <Btn
            type="button"
            disabled={leaving}
            aria-busy={leaving}
            onClick={() => go(() => `/crease/${store.rematch().id}`)}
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
        <QuietLink href="/crease/new">New game with different players</QuietLink>
      </CreaseFooter>

      {/* Off-screen card for the PNG capture. */}
      <Box position="fixed" top={0} left="-99999px" pointerEvents="none" aria-hidden>
        <CreaseShareCard
          ref={cardRef}
          champion={view.champion ?? champ.player}
          standings={view.standings}
          rounds={session.rounds}
          date={date}
        />
      </Box>
      <style>{`
        @keyframes creaseRise { from { transform: scaleY(.2) } to { transform: none } }
        .crease-rise { transform-origin: bottom; animation: creaseRise .7s cubic-bezier(.2,.9,.3,1) both }
        @media (prefers-reduced-motion: reduce) { .crease-rise { animation: none } }
      `}</style>
    </CreaseScreen>
  );
}

const RECORD_LABEL: Record<BrokenRecord, string> = {
  "longest-stay": "longest stay",
  "biggest-total": "best game total",
  "most-runs": "most runs",
};

const HOW_OUT_LABEL: Record<HowOut, string> = {
  bowled: "Bowled",
  caught: "Caught",
  "run-out": "Run out",
  lbw: "LBW",
  "hit-wicket": "Hit wicket",
  other: "Out",
};

/** Every innings, round by round, in the order they were batted. */
function Scorecard({ session }: { session: CreaseSession }) {
  return (
    <VStack as="section" align="stretch" gap={4} mt={6}>
      {Array.from({ length: session.rounds }, (_, r) => (
        <VStack key={r} align="stretch" gap={0}>
          <Text as="h2" fontFamily={HEADING_FONT} fontWeight="700" fontSize="16px" pb={1}>
            {session.rounds > 1 ? `Round ${r + 1}` : "Scorecard"}
          </Text>
          {session.innings
            .filter((i) => i.round === r + 1)
            .map((i) => (
              <HStack key={i.player} justify="space-between" gap={3} py={2.5} borderTopWidth="1px" borderColor={C.surface}>
                <VStack align="start" gap={0} minW={0}>
                  <Text fontSize="15px" truncate maxW="full">
                    {i.player}
                  </Text>
                  <Text fontSize="13px" color={C.textMuted}>
                    {i.carriedBat ? "Carried the bat" : i.howOut ? HOW_OUT_LABEL[i.howOut] : "Out"}, {runsOf(i)} off {i.shots.length}
                  </Text>
                </VStack>
                <Text fontFamily={HEADING_FONT} fontWeight="700" fontSize="17px">
                  {formatClock(inningsMs(session, i, 0))}
                </Text>
              </HStack>
            ))}
        </VStack>
      ))}
    </VStack>
  );
}

// ── Missing ──────────────────────────────────────────────────────────────────

function CreaseMissing() {
  return (
    <CreaseScreen>
      <VStack gap={4} py={20} textAlign="center" flex="1" justify="center">
        <Box color={C.textMuted}>
          <LuTimer size={48} />
        </Box>
        <BigTitle size="26px">Game not found</BigTitle>
        <Text fontSize="15px" color={C.textMuted} maxW="320px">
          It may have been deleted, or it’s still being played on the phone that
          started it.
        </Text>
        <Box w="full" maxW="320px">
          <PrimaryLink href="/crease/new" icon={<LuPlay size={20} />}>Start a new game</PrimaryLink>
        </Box>
      </VStack>
    </CreaseScreen>
  );
}

