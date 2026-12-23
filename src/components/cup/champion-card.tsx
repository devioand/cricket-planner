"use client";

// The 4:5 champion card captured to PNG. Explicit hex styling (never theme
// tokens) so it looks identical for everyone, like the other share cards.

import { forwardRef } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { CARD_WIDTH } from "@/components/tournaments/share/card-style";
import { getTournamentStandings } from "@/contexts/tournament-context/algorithms/cricket-stats";
import { getSeriesWins } from "@/contexts/tournament-context/algorithms/series";
import type { TournamentState } from "@/contexts/tournament-context/types";
import { BRAND } from "@/lib/brand";
import { GAMES, matchGameOf } from "@/lib/games";
import { joinNames, membersOf } from "@/lib/teams";

const ROWS = 6;
const HEAD = "var(--font-archivo), sans-serif";

export const ChampionCard = forwardRef<
  HTMLDivElement,
  { name: string; state: TournamentState; winner: string; how: string }
>(function ChampionCard({ name, state, winner, how }, ref) {
  const kind = matchGameOf(state.algorithm);
  const label = (team: string) => joinNames(membersOf(team, state.members));
  const names = label(winner);
  const wins = kind === "score" ? getSeriesWins(state.matches, state.teams as [string, string]) : null;
  const rows = wins
    ? [...state.teams].sort((a, b) => wins[b] - wins[a]).map((t) => ({ team: t, value: String(wins[t]) }))
    : getTournamentStandings(state.teamStats)
        .slice(0, ROWS)
        .map((t) => ({ team: t.teamName, value: String(t.points) }));
  return (
    <div
      ref={ref}
      style={{
        width: CARD_WIDTH,
        height: 1350,
        boxSizing: "border-box",
        background: "#6C1D30",
        color: "#FBF3DF",
        fontFamily: "var(--font-rubik), system-ui, sans-serif",
        padding: 72,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 40, fontSize: 32 }}>
        <span style={{ fontFamily: HEAD, fontWeight: 800, color: "#F5E4B8", whiteSpace: "nowrap" }}>{GAMES[kind].name}</span>
        <span style={{ color: "#F5D2DC", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
      </div>
      <div style={{ marginTop: 90, fontSize: 40, color: "#DFB958" }}>
        {membersOf(winner, state.members).length > 1 ? "Champions" : "Champion"}
      </div>
      <div
        style={{
          fontFamily: HEAD,
          fontWeight: 800,
          fontSize: names.length > 22 ? 88 : names.length > 10 ? 120 : 176,
          lineHeight: 0.98,
          letterSpacing: "-0.03em",
          textTransform: "uppercase",
          marginTop: 10,
        }}
      >
        {names}
      </div>
      <div style={{ marginTop: 28, fontSize: 42, color: "#F5D2DC" }}>{how}</div>

      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#E9A9BB", paddingBottom: 14 }}>
          <span>{wins ? "The series" : "The table"}</span>
          <span>{wins ? "Games won" : "Points"}</span>
        </div>
        {rows.map((r) => (
          <div key={r.team} style={{ display: "flex", gap: 24, padding: "16px 0", borderTop: "2px solid #85243A", fontSize: 38, color: r.team === winner ? "#DFB958" : "#FBF3DF" }}>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label(r.team)}</span>
            <span style={{ fontFamily: HEAD, fontWeight: 800 }}>{r.value}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 14, fontSize: 32, fontFamily: HEAD, fontWeight: 700, color: "#F5E4B8" }}>
        <BrandMark size={52} fixedTile="#2B0B13" />
        {BRAND.name}
      </div>
    </div>
  );
});
