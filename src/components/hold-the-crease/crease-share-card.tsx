"use client";

// The 4:5 result card captured to PNG for WhatsApp / Instagram. Explicit hex
// styling (never theme tokens) so it looks identical for everyone — same rule
// as the fixture and stats cards in components/tournaments/share.

import { BrandMark } from "@/components/brand/brand-mark";
import { BRAND } from "@/lib/brand";
import { forwardRef } from "react";
import { CARD_WIDTH } from "@/components/tournaments/share/card-style";
import { formatClock } from "@/lib/hold-the-crease/engine";
import type { CreaseStanding } from "@/lib/hold-the-crease/types";

export const CARD_HEIGHT = 1350;

const BAR_FILLS = ["#DFB958", "#E9A9BB", "#DA7B94", "#C55070", "#9E2B44"];

export const CreaseShareCard = forwardRef<
  HTMLDivElement,
  {
    champion: string;
    standings: CreaseStanding[];
    rounds: number;
    date: string;
  }
>(function CreaseShareCard({ champion, standings, rounds, date }, ref) {
  const top = standings[0]?.totalMs || 1;
  const champ = standings.find((s) => s.player === champion);
  return (
    <div
      ref={ref}
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        boxSizing: "border-box",
        background: "#6C1D30",
        color: "#FBF3DF",
        fontFamily: "var(--font-rubik), system-ui, sans-serif",
        padding: 72,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <svg
        aria-hidden="true"
        width="760"
        height="760"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#85243A"
        strokeWidth="1.2"
        strokeLinecap="round"
        style={{ position: "absolute", right: -200, top: -120 }}
      >
        <line x1="10" x2="14" y1="2" y2="2" />
        <line x1="12" x2="15" y1="14" y2="11" />
        <circle cx="12" cy="14" r="8" />
      </svg>

      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", fontSize: 32 }}>
        <span style={{ fontFamily: "var(--font-archivo), sans-serif", fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "#F5E4B8" }}>
          Hold the Crease
        </span>
        <span style={{ color: "#F5D2DC" }}>{date}</span>
      </div>

      <div style={{ position: "relative", marginTop: 90, fontSize: 36, letterSpacing: "0.14em", textTransform: "uppercase", color: "#DFB958" }}>
        Crease champion
      </div>
      <div style={{ position: "relative", fontFamily: "var(--font-archivo), sans-serif", fontWeight: 800, fontSize: 180, lineHeight: 0.95, letterSpacing: "-0.03em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {champion}
      </div>
      <div style={{ position: "relative", display: "flex", alignItems: "baseline", gap: 20, marginTop: 12 }}>
        <span style={{ fontFamily: "var(--font-archivo), sans-serif", fontWeight: 800, fontSize: 120, color: "#DFB958", letterSpacing: "-0.02em" }}>
          {formatClock(champ?.totalMs ?? 0)}
        </span>
        <span style={{ fontSize: 38, color: "#F5D2DC" }}>at the crease</span>
      </div>

      <div style={{ position: "relative", marginTop: "auto", display: "flex", flexDirection: "column", gap: 26 }}>
        {standings.map((s, i) => (
          <div key={s.player} style={{ display: "flex", alignItems: "center", gap: 28, fontSize: 36 }}>
            <span style={{ width: 190, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.player}</span>
            <div style={{ flex: 1, height: 34, borderRadius: 17, background: "#47141F" }}>
              <div
                style={{
                  width: `${Math.max(3, (s.totalMs / top) * 100)}%`,
                  height: 34,
                  borderRadius: 17,
                  background: BAR_FILLS[i % BAR_FILLS.length],
                }}
              />
            </div>
            <span style={{ width: 130, textAlign: "right", fontFamily: "var(--font-archivo), sans-serif", fontWeight: 700 }}>
              {formatClock(s.totalMs)}
            </span>
          </div>
        ))}
      </div>

      <div style={{ position: "relative", marginTop: 48, paddingTop: 32, borderTop: "2px solid #85243A", display: "flex", justifyContent: "space-between", fontSize: 32, color: "#F5D2DC" }}>
        <span>
          {rounds} round{rounds === 1 ? "" : "s"} · {standings.length} players
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "var(--font-archivo), sans-serif", fontWeight: 700, color: "#F5E4B8" }}>
          <BrandMark size={52} fixedTile="#2B0B13" />
          {BRAND.name}
        </span>
      </div>
    </div>
  );
});
