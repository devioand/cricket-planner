import type { IconType } from "react-icons";
import { LuFlag, LuSwords, LuTimer, LuTrophy } from "react-icons/lu";
import type { GameId } from "@/lib/games";

export const GAME_ICONS: Record<GameId, IconType> = {
  cup: LuTrophy,
  score: LuFlag,
  crease: LuTimer,
  belt: LuSwords,
};
