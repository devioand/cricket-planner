"use client";

// Who is who: the chosen name and photo of everyone who claimed their profile,
// so any screen that draws a player can show them without being told.

import { createContext, type ReactNode, useContext, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth-client";
import { playerKey } from "@/lib/hold-the-crease/records";
import type { Names } from "@/lib/names";

export interface ShownFace {
  key: string;
  name: string;
  photo: string | null;
}

const NONE: ShownFace[] = [];
const Faces = createContext<ShownFace[]>(NONE);

/** Faces for pages that already have them from the server. */
export function FacesProvider({ faces, children }: { faces: ShownFace[]; children: ReactNode }) {
  return <Faces.Provider value={faces}>{children}</Faces.Provider>;
}

/** The faces in your own games, for the whole app. */
export function MyFaces({ children }: { children: ReactNode }) {
  const userId = useSession().data?.user.id;
  const { data } = useQuery({
    queryKey: ["faces", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ShownFace[]> => {
      const res = await fetch("/api/faces");
      if (!res.ok) throw new Error("Couldn't load faces");
      return res.json();
    },
  });
  return <FacesProvider faces={data ?? NONE}>{children}</FacesProvider>;
}

export function usePhoto(name: string): string | null {
  const key = playerKey(name);
  return useContext(Faces).find((f) => f.key === key)?.photo ?? null;
}

export function useNames(): Names {
  const faces = useContext(Faces);
  return useMemo(() => new Map(faces.map((f) => [f.key, f.name])), [faces]);
}

/** After your own name or photo changed: show it everywhere at once. */
export function useRefreshFaces() {
  const queries = useQueryClient();
  const { refetch } = useSession();
  return () => {
    refetch();
    queries.invalidateQueries({ queryKey: ["faces"] });
  };
}
