"use client";

import { Box, chakra, HStack, Text } from "@chakra-ui/react";
import { C, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import {
  formatNRR,
  getQualifiedTeams,
  getTournamentStandings,
} from "@/contexts/tournament-context/algorithms/cricket-stats";
import type { TournamentState } from "@/contexts/tournament-context/types";
import { teamLabel } from "@/lib/teams";

const T = chakra("table");
const Th = chakra("th");
const Td = chakra("td");

/** The points table. Fits a phone; ties and skipped matches only show if there are any. */
export function PointsTable({ state, limit }: { state: TournamentState; limit?: number }) {
  const all = getTournamentStandings(state.teamStats);
  const rows = all.slice(0, limit);
  const through = getQualifiedTeams(state);
  const places = state.playoffConfig?.qualifiers ?? 0;
  const ties = all.some((t) => t.draws > 0);
  const skipped = all.some((t) => t.noResults > 0);
  const head = [
    ["P", "Played"], ["W", "Won"], ["L", "Lost"],
    ...(ties ? [["T", "Tied"]] : []),
    ...(skipped ? [["NP", "Not played"]] : []),
    ["NRR", "Net run rate"], ["Pts", "Points"],
  ];
  return (
    <Box>
      <Box overflowX="auto" borderRadius="18px" bg={C.surface}>
        <T w="full" fontSize="15px" fontVariantNumeric="tabular-nums" css={{ borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <Th textAlign="left" pl={4} py={3} fontWeight="400" fontSize="13px" color={C.textMuted}>
                {Object.values(state.members ?? {}).some((m) => m.length > 1) ? "Team" : "Player"}
              </Th>
              {head.map(([short, full]) => (
                <Th key={short} title={full} px={1.5} pr={short === "Pts" ? 4 : 1.5} textAlign="right" fontWeight="400" fontSize="13px" color={C.textMuted}>
                  {short}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const cells = [
                t.matchesPlayed, t.wins, t.losses,
                ...(ties ? [t.draws] : []),
                ...(skipped ? [t.noResults] : []),
                formatNRR(t.netRunRate),
              ];
              // The line that separates who goes through from who doesn't.
              const cut = places > 0 && i === places;
              return (
                <tr key={t.teamName}>
                  <Td pl={4} py={3} borderTopWidth={cut ? "2px" : "1px"} borderColor={cut ? C.gold : C.line}>
                    <HStack gap={2.5} align="start">
                      <Text as="span" minW="14px" fontFamily={HEADING_FONT} fontWeight="800" color={through.has(t.teamName) || (!places && i === 0 && t.matchesPlayed > 0) ? C.gold : C.roseSoft}>
                        {i + 1}
                      </Text>
                      <Text as="span" fontWeight="500" lineClamp={2} wordBreak="break-word">
                        {teamLabel(t.teamName)}
                      </Text>
                    </HStack>
                  </Td>
                  {cells.map((v, j) => (
                    <Td key={j} px={1.5} textAlign="right" color={C.textSoft} borderTopWidth={cut ? "2px" : "1px"} borderColor={cut ? C.gold : C.line}>
                      {v}
                    </Td>
                  ))}
                  <Td pl={1.5} pr={4} textAlign="right" fontFamily={HEADING_FONT} fontWeight="800" fontSize="18px" borderTopWidth={cut ? "2px" : "1px"} borderColor={cut ? C.gold : C.line}>
                    {t.points}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </T>
      </Box>
      {!limit && (
        <Text mt={2.5} fontSize="13px" color={C.textMuted}>
          {places > 0
            ? `The top ${places} go through to the playoffs. A gold number is through already.`
            : "Whoever is top when every match is played wins the cup."}{" "}
          Level on points goes to net run rate.
        </Text>
      )}
    </Box>
  );
}
