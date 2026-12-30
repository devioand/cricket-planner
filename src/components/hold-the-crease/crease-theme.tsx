"use client";

// Hold the Crease is a floodlit, full-screen game mode: a fixed deep-maroon
// ground with earned gold, regardless of the app's light/dark mode, so the clock
// reads the same for everyone at the ground. Hexes mirror components/theme.ts
// (brand.* and gold.*) and the share-card palette.

import { Box, type BoxProps, Image, Text } from "@chakra-ui/react";
import { type ReactNode, useState } from "react";
import { usePhoto } from "@/components/people/faces";

export const C = {
  ground: "#2B0B13", // brand.950
  groundGold: "#3A1A0E", // warm ground once the batter leads
  surface: "#47141F", // brand.900
  raised: "#571825", // brand.800
  line: "#6C1D30", // brand.700
  lineStrong: "#85243A", // brand.600
  rose: "#C55070", // brand.400
  roseSoft: "#DA7B94", // brand.300
  text: "#FBF3DF", // gold.50
  textSoft: "#F5D2DC", // brand.100
  textMuted: "#E9A9BB", // brand.200
  gold: "#DFB958", // gold.300
  goldDeep: "#CFA24A", // gold.400
  goldDark: "#996C2E", // gold.600
  goldInk: "#5E4020", // gold.800
  live: "#5FD38D",
} as const;

/** Avatar fills, picked by a player's position in the drawn order. */
export const AVATAR_FILLS = ["#DFB958", "#E9A9BB", "#F5E4B8", "#DA7B94", "#EBCF82"];

export const HEADING_FONT = "heading";

/** The full-viewport floodlit frame every crease screen sits in. */
export function CreaseScreen({
  children,
  bg = C.ground,
  ...rest
}: { children: ReactNode; bg?: string } & BoxProps) {
  return (
    <Box
      minH="100dvh"
      bg={bg}
      color={C.text}
      transition="background 0.5s"
      {...rest}
    >
      <Box
        maxW="600px"
        mx="auto"
        minH="100dvh"
        display="flex"
        flexDirection="column"
        px={{ base: 5, md: 8 }}
        pt="calc(16px + env(safe-area-inset-top))"
      >
        {children}
      </Box>
    </Box>
  );
}

/** Bottom action bar: sticky, thumb-reachable, clears the home-bar inset. */
export function CreaseFooter({
  children,
  bg = C.ground,
}: {
  children: ReactNode;
  bg?: string;
}) {
  return (
    <Box
      position="sticky"
      bottom={0}
      mt="auto"
      mx={{ base: -5, md: -8 }}
      px={{ base: 5, md: 8 }}
      pt={3}
      pb="calc(20px + env(safe-area-inset-bottom))"
      bg={bg}
      transition="background 0.5s"
      borderTopWidth="1px"
      borderColor={C.surface}
      zIndex={5}
    >
      {children}
    </Box>
  );
}

/** A player: their photo if they have one, otherwise two letters. */
export function Initials({
  name,
  fill,
  size = 44,
  ring,
  photo,
}: {
  name: string;
  fill: string;
  size?: number;
  ring?: boolean;
  /** Overrides the photo known for this name. */
  photo?: string | null;
}) {
  const known = usePhoto(name);
  const src = photo === undefined ? known : photo;
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <Box
      position="relative"
      overflow="hidden"
      w={`${size}px`}
      h={`${size}px`}
      flexShrink={0}
      borderRadius="full"
      bg={fill}
      color={C.ground}
      fontWeight="600"
      fontSize={`${Math.round(size * 0.34)}px`}
      display="flex"
      alignItems="center"
      justifyContent="center"
      borderWidth={ring ? "3px" : 0}
      borderColor={C.text}
      aria-hidden="true"
    >
      {name.slice(0, 2).toUpperCase()}
      {src && src !== broken && (
        <Image src={src} alt="" position="absolute" inset={0} w="full" h="full" objectFit="cover" onError={() => setBroken(src)} />
      )}
    </Box>
  );
}

export function Eyebrow({ children, color = C.textMuted }: { children: ReactNode; color?: string }) {
  return (
    <Text
      fontSize="13px"
      letterSpacing="0.1em"
      textTransform="uppercase"
      color={color}
    >
      {children}
    </Text>
  );
}

export const fillFor = (order: string[], player: string) =>
  AVATAR_FILLS[Math.max(0, order.indexOf(player)) % AVATAR_FILLS.length];
