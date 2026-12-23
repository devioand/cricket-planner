"use client";

// The 4:5 result card captured to PNG. Explicit hex styling (never theme tokens)
// so it looks identical for everyone, like the crease card.

import { forwardRef } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { CARD_HEIGHT } from "@/components/hold-the-crease/crease-share-card";
import { CARD_WIDTH } from "@/components/tournaments/share/card-style";
import { BRAND } from "@/lib/brand";
import type { BeltStanding } from "@/lib/hold-the-belt/types";

const HEAD = "var(--font-archivo), sans-serif";
const cut = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;

export const BeltShareCard = forwardRef<
  HTMLDivElement,
  {
    champion: string;
    how: string;
    standings: BeltStanding[];
    games: number;
    target: number;
    date: string;
  }
>(function BeltShareCard({ champion, how, standings, games, target, date }, ref) {
  // Eight players still have to fit under the name.
  const rows = standings.slice(0, 6);
  const rowHeight = rows.length > 4 ? 86 : 118;
  return (
    <div
      ref={ref}
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        boxSizing: "border-box",
        background: "#DFB958",
        color: "#2B0B13",
        fontFamily: "var(--font-rubik), system-ui, sans-serif",
        padding: 72,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, fontWeight: 500 }}>
        <span style={{ fontFamily: HEAD, fontWeight: 800 }}>Hold the Belt</span>
        <span style={{ color: "#5E4020" }}>{date}</span>
      </div>

      <div style={{ marginTop: 100, display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 500, color: "#5E4020" }}>
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#2B0B13" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
          <path d="M5 21h14" />
        </svg>
        Belt champion
      </div>
      <div style={{ ...cut, marginTop: 14, fontFamily: HEAD, fontWeight: 800, fontSize: champion.length > 9 ? 124 : 180, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
        {champion}
      </div>
      <div style={{ marginTop: 10, fontSize: 40, color: "#5E4020" }}>{how}</div>

      <div style={{ marginTop: "auto", borderRadius: 40, background: "#2B0B13", color: "#FBF3DF", padding: "20px 44px" }}>
        {rows.map((s, i) => (
          <div
            key={s.player}
            style={{ display: "flex", alignItems: "center", gap: 24, height: rowHeight, fontSize: 40, borderTop: i ? "2px solid #6C1D30" : "none" }}
          >
            <span style={{ ...cut, flex: 1, fontWeight: 500 }}>{s.player}</span>
            <span style={{ display: "flex", gap: 10 }}>
              {Array.from({ length: Math.max(target, s.longestReign) }, (_, n) => (
                <span
                  key={n}
                  style={{ width: 30, height: 30, borderRadius: 15, background: n < s.longestReign ? "#DFB958" : "#6C1D30" }}
                />
              ))}
            </span>
            <span style={{ width: 140, textAlign: "right", fontFamily: HEAD, fontWeight: 700 }}>
              {s.totalWins} win{s.totalWins === 1 ? "" : "s"}
            </span>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 44, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 34, color: "#5E4020" }}>
        <span>
          {games} game{games === 1 ? "" : "s"}, {standings.length} players
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: HEAD, fontWeight: 700, color: "#2B0B13" }}>
          <BrandMark size={56} fixedTile="#2B0B13" />
          {BRAND.name}
        </span>
      </div>
    </div>
  );
});
