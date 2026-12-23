"use client";

import { useCallback, useRef, useState } from "react";
import { finishGameAction, saveGameAction } from "@/app/cup/actions";
import { useTournamentStore } from "@/contexts/tournament-context/live-provider";

/**
 * Saves the game to the account. Calls run one after another, so an older save
 * can never land after a newer one. No signal is fine: the phone keeps the game
 * and the next save carries everything.
 */
export function useSaveGame() {
  const store = useTournamentStore();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [saving, setSaving] = useState(false);

  const run = useCallback(<T,>(job: () => Promise<T>, failed: T): Promise<T> => {
    const next = queue.current.then(async () => {
      setSaving(true);
      try {
        return await job();
      } catch {
        return failed;
      } finally {
        setSaving(false);
      }
    });
    queue.current = next;
    return next;
  }, []);

  const save = useCallback(
    () =>
      run(async () => {
        const { state, readOnly } = store.getSnapshot();
        if (readOnly) return true;
        const { savedAt } = await saveGameAction(store.id, state);
        // Something may have been scored while this was on its way.
        if (savedAt && store.getSnapshot().state === state) store.markSynced(savedAt);
        return savedAt !== null;
      }, false),
    [run, store],
  );

  /** Save the decided game for good and let go of this phone's copy. */
  const finish = useCallback(
    () =>
      run(async () => {
        const { ok } = await finishGameAction(store.id, store.getSnapshot().state);
        if (ok) store.clear();
        return ok;
      }, false),
    [run, store],
  );

  return { save, finish, saving };
}
