import type { IconType } from "react-icons";
import { LuFlame, LuGauge, LuShield, LuTrendingUp, LuTrophy, LuZap } from "react-icons/lu";

/** One icon per award or highlight key from insights.ts. */
export const STAT_ICONS: Record<string, IconType> = {
  nrr: LuTrendingUp,
  batting: LuZap,
  bowling: LuShield,
  wins: LuTrophy,
  highest: LuFlame,
  biggest: LuTrophy,
  closest: LuGauge,
  statement: LuTrendingUp,
};
