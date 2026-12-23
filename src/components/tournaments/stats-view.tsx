"use client";

import { Box, Grid, Text, VStack } from "@chakra-ui/react";
import { type ReactNode, useState } from "react";
import type { IconType } from "react-icons";
import { LuChartColumn, LuShare2, LuTrophy } from "react-icons/lu";
import { Quiet } from "@/components/cup/match-screen";
import { Section } from "@/components/quick-game/kit";
import { C, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import { STAT_ICONS } from "@/components/tournaments/stat-icons";
import { ShareStatsDialog } from "@/components/tournaments/share-stats-dialog";
import { computeTournamentInsights } from "@/contexts/tournament-context/algorithms/insights";
import { useLiveTournament } from "@/contexts/tournament-context/live-provider";
import { teamLabel } from "@/lib/teams";

/** Who is best at what, and the matches to remember. */
export function StatsView() {
  const { state, store } = useLiveTournament();
  const [sharing, setSharing] = useState(false);
  const insights = computeTournamentInsights(state);

  if (!insights.hasData)
    return (
      <VStack gap={2} py={10} textAlign="center" color={C.textMuted}>
        <LuChartColumn size={34} />
        <Text fontSize="16px" maxW="280px">
          Finish a match and the best batting, bowling and biggest wins show up here.
        </Text>
      </VStack>
    );

  return (
    <VStack align="stretch" gap={6}>
      <Section title="Best so far">
        <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
          {insights.awards.map((a) => (
            <Stat key={a.key} icon={STAT_ICONS[a.key]} label={a.title} main={teamLabel(a.team)} detail={a.metric} />
          ))}
        </Grid>
      </Section>
      {insights.highlights.length > 0 && (
        <Section title="Matches to remember">
          <Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={2.5}>
            {insights.highlights.map((h) => (
              <Stat key={h.key} icon={STAT_ICONS[h.key]} label={h.title} main={h.headline.replaceAll(" + ", " & ")} detail={h.detail?.replaceAll(" + ", " & ")} />
            ))}
          </Grid>
        </Section>
      )}
      <Quiet onClick={() => setSharing(true)}>
        <LuShare2 size={18} /> Share the stats
      </Quiet>
      {sharing && <ShareStatsDialog open onClose={() => setSharing(false)} name={store.name} />}
    </VStack>
  );
}

function Stat({ icon: Icon = LuTrophy, label, main, detail }: { icon?: IconType; label: string; main: ReactNode; detail?: string }) {
  return (
    <VStack align="start" gap={1} p={3.5} borderRadius="16px" bg={C.surface} minW={0}>
      <Box color={C.gold}><Icon size={18} /></Box>
      <Text fontSize="13px" color={C.textMuted}>{label}</Text>
      <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="19px" lineHeight="1.15" wordBreak="break-word">{main}</Text>
      {detail && <Text fontSize="13px" color={C.textSoft}>{detail}</Text>}
    </VStack>
  );
}
