"use client";

// The shape of a page while its games are on the way, so a tap always answers.

import { Box, VStack } from "@chakra-ui/react";
import { C, CreaseScreen } from "@/components/hold-the-crease/crease-theme";

const Block = ({ h, w = "full", r = "16px" }: { h: string; w?: string; r?: string }) => (
  <Box h={h} w={w} maxW="full" borderRadius={r} bg={C.surface} />
);

function Shape() {
  return (
    <VStack align="stretch" gap={7} role="status" aria-label="Loading" className="page-loading">
      <Block h="170px" r="24px" />
      {[0, 1].map((i) => (
        <VStack key={i} align="stretch" gap={2.5}>
          <Block h="20px" w="120px" r="8px" />
          <Block h="68px" />
          <Block h="68px" />
        </VStack>
      ))}
      <style>{`
        @keyframes pageLoading { from { opacity: 1 } to { opacity: .45 } }
        .page-loading { animation: pageLoading .8s ease-in-out infinite alternate }
        @media (prefers-reduced-motion: reduce) { .page-loading { animation: none } }
      `}</style>
    </VStack>
  );
}

/** Inside a game: full screen, without the app's bars. */
export function GameLoading() {
  return (
    <CreaseScreen>
      <Box pt="60px">
        <Shape />
      </Box>
    </CreaseScreen>
  );
}

/** Home, People and clubs, between the app's bars. */
export function PageLoading() {
  return (
    <Box px={5} pt={5} pb={8} maxW="600px" mx="auto" w="full">
      <Shape />
    </Box>
  );
}
