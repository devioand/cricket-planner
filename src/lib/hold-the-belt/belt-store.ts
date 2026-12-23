// Local-first store for a Hold the Belt session. The whole session (config +
// result log) is JSON-blobbed to localStorage under its own key namespace, so
// it never touches the tournament store. Exposes subscribe/getSnapshot for
// React's useSyncExternalStore.

import type { BeltSession } from "./types";
import { applyResult, undoResult } from "./engine";
import { championOf } from "./records";

const STORAGE_VERSION = 1;
const PREFIX = "cricket-planner:belt:";
const keyFor = (id: string) => `${PREFIX}${id}`;
/** Ids of finished games whose latest version is saved to the account. */
const SYNCED_KEY = "cricket-planner:belt-synced";

function readSynced(): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(SYNCED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Generate a session id. `crypto.randomUUID()` is only available in secure
 * contexts — and this app is often opened at the ground over a plain-http LAN
 * IP, where it's undefined — so fall back to a timestamp + random string.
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

export const beltName = () =>
  `Hold the Belt · ${new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;

export interface CreateBeltInput {
  name: string;
  players: string[];
  targetStreak: number;
  gameCap: number;
}

export class BeltStore {
  private session: BeltSession;
  private listeners = new Set<() => void>();

  constructor(session: BeltSession) {
    this.session = session;
  }

  /** Create + persist a new session, returning it. */
  static create(input: CreateBeltInput): BeltSession {
    const session: BeltSession = {
      id: generateId(),
      name: input.name,
      players: input.players,
      targetStreak: input.targetStreak,
      gameCap: input.gameCap,
      results: [],
      createdAt: new Date().toISOString(),
    };
    BeltStore.persist(session);
    return session;
  }

  /** Load a persisted session, or null if missing/unreadable. */
  static load(id: string): BeltSession | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(keyFor(id));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { __v?: number; session?: BeltSession };
      if (parsed.__v !== STORAGE_VERSION || !parsed.session) return null;
      return parsed.session;
    } catch {
      return null;
    }
  }

  /** Every session on this device, finished or not. */
  static listLocal(): BeltSession[] {
    if (typeof window === "undefined") return [];
    const out: BeltSession[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key?.startsWith(PREFIX)) continue;
        const s = BeltStore.load(key.slice(PREFIX.length));
        if (s) out.push(s);
      }
    } catch {
      // storage blocked: behave as if the device holds nothing
    }
    return out;
  }

  static remove(id: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(keyFor(id));
  }

  static isSynced(id: string): boolean {
    return typeof window !== "undefined" && readSynced().includes(id);
  }

  static markSynced(id: string, synced = true): void {
    const ids = readSynced();
    if (ids.includes(id) === synced) return;
    window.localStorage.setItem(
      SYNCED_KEY,
      JSON.stringify(synced ? [...ids, id] : ids.filter((x) => x !== id)),
    );
  }

  private static persist(session: BeltSession): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      keyFor(session.id),
      JSON.stringify({ __v: STORAGE_VERSION, session }),
    );
  }

  // ── useSyncExternalStore wiring ────────────────────────────────────────────
  getSnapshot = (): BeltSession => this.session;
  subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  };

  private commit(next: BeltSession): void {
    if (next === this.session) return;
    this.session = next;
    BeltStore.persist(next);
    // Any saved copy is now out of date.
    BeltStore.markSynced(next.id, false);
    this.listeners.forEach((l) => l());
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  recordWinner(winner: string, now = Date.now()): void {
    this.commit(applyResult(this.session, winner, undefined, now));
  }
  undo(): void {
    this.commit(undoResult(this.session));
  }
  /**
   * Same crew as a NEW game, so this one stays in the history. The champion
   * starts with the belt and everyone else queues up in the same order.
   */
  rematch(): BeltSession {
    const { players, targetStreak, gameCap } = this.session;
    const champion = championOf(this.session);
    return BeltStore.create({
      name: beltName(),
      players: champion
        ? [champion, ...players.filter((p) => p !== champion)]
        : players,
      targetStreak,
      gameCap,
    });
  }
}
