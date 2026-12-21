// Local-first store for a Hold the Crease session. The whole session (config +
// innings log) is JSON-blobbed to localStorage under its own key namespace, so
// it never touches the tournament store. Exposes subscribe/getSnapshot for
// React's useSyncExternalStore. Every action takes `now` from the caller's
// clock so the store stays deterministic under test.

import type { CreaseSession, HowOut } from "./types";
import {
  addShot,
  cancelInnings,
  endInnings,
  pauseClock,
  reopenInnings,
  rematch,
  resumeClock,
  setHowOut,
  startInnings,
  undoShot,
} from "./engine";

const STORAGE_VERSION = 1;
const keyFor = (id: string) => `cricket-planner:crease:${id}`;

/**
 * `crypto.randomUUID()` is only available in secure contexts — and this app is
 * often opened at the ground over a plain-http LAN IP — so fall back.
 */
function generateId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface CreateCreaseInput {
  name: string;
  players: string[];
  order: string[];
  rounds: number;
  capSeconds: number | null;
  runBonusSeconds: number;
  leaderBatsLast: boolean;
}

export class CreaseStore {
  private session: CreaseSession;
  private listeners = new Set<() => void>();

  constructor(session: CreaseSession) {
    this.session = session;
  }

  static create(input: CreateCreaseInput): CreaseSession {
    const session: CreaseSession = {
      id: generateId(),
      ...input,
      innings: [],
      createdAt: new Date().toISOString(),
    };
    CreaseStore.persist(session);
    return session;
  }

  static load(id: string): CreaseSession | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(keyFor(id));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { __v?: number; session?: CreaseSession };
      if (parsed.__v !== STORAGE_VERSION || !parsed.session) return null;
      return parsed.session;
    } catch {
      return null;
    }
  }

  private static persist(session: CreaseSession): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      keyFor(session.id),
      JSON.stringify({ __v: STORAGE_VERSION, session }),
    );
  }

  // ── useSyncExternalStore wiring ────────────────────────────────────────────
  getSnapshot = (): CreaseSession => this.session;
  subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  };

  private commit(next: CreaseSession): void {
    if (next === this.session) return;
    this.session = next;
    CreaseStore.persist(next);
    this.listeners.forEach((l) => l());
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  start(now = Date.now()): void {
    this.commit(startInnings(this.session, now));
  }
  cancelStart(): void {
    this.commit(cancelInnings(this.session));
  }
  pause(now = Date.now()): void {
    this.commit(pauseClock(this.session, now));
  }
  resume(now = Date.now()): void {
    this.commit(resumeClock(this.session, now));
  }
  shot(runs: number): void {
    this.commit(addShot(this.session, runs));
  }
  undoShot(): void {
    this.commit(undoShot(this.session));
  }
  out(now = Date.now(), howOut: HowOut | null = null): void {
    this.commit(endInnings(this.session, now, { howOut }));
  }
  carryBat(now = Date.now()): void {
    this.commit(endInnings(this.session, now, { carriedBat: true }));
  }
  setHowOut(howOut: HowOut): void {
    this.commit(setHowOut(this.session, howOut));
  }
  undoOut(now = Date.now()): void {
    this.commit(reopenInnings(this.session, now));
  }
  rematch(): void {
    this.commit(rematch(this.session));
  }
}
