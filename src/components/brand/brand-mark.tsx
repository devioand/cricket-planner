import { chakra, Heading, HStack } from "@chakra-ui/react";
import { BRAND } from "@/lib/brand";

const LINE = "#FBF3DF";
const GOLD = "#DFB958";
const Svg = chakra("svg");

/**
 * Leap: a person in full stride. Same recipe as Fieldbook and Daybook (dark
 * tile, solid lines, one faint line, one coloured dot). Shapes match
 * scripts/build-brand.mjs. Below 24px it is drawn thicker and fully solid.
 */
export function BrandMark({
  size = 32,
  fixedTile,
}: {
  size?: number;
  /** Pin the tile colour, for surfaces that ignore light/dark mode. */
  fixedTile?: string;
}) {
  return (
    <Svg
      width={`${size}px`}
      height={`${size}px`}
      viewBox="0 0 64 64"
      flexShrink={0}
      aria-hidden="true"
      color={fixedTile ?? { base: "#2B0B13", _dark: "#6C1D30" }}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="56" height="56" rx="14" fill="currentColor" />
      {size < 24 ? (
        <>
          <path
            d="M13 27 L27 24 L36 30 L50 25 M31 28 L29 38 L41 42 L38 51 M29 38 L15 45"
            stroke={LINE}
            strokeWidth="6.5"
          />
          <circle cx="41" cy="15.5" r="6" fill={GOLD} />
        </>
      ) : (
        <LeapFigure />
      )}
    </Svg>
  );
}

/** The runner alone, on the mark's 64 × 64 grid. Expects round line caps. */
export function LeapFigure() {
  return (
    <>
      <path d="M29 38 L15 44" stroke={LINE} strokeOpacity="0.45" strokeWidth="4.8" />
      <path
        d="M14 26 L27 24 L36 29 L49 24 M31 27 L29 38 L40 41 L38 51"
        stroke={LINE}
        strokeWidth="4.8"
      />
      <circle cx="40" cy="16" r="5" fill={GOLD} />
    </>
  );
}

/** The mark with the name beside it. */
export function BrandLogo({ size = 32 }: { size?: number }) {
  const [first, second] = BRAND.wordmark;
  return (
    <HStack gap={2.5}>
      <BrandMark size={size} />
      <Heading as="span" size="lg" lineHeight="1" fontWeight="bold" letterSpacing="-0.02em" whiteSpace="nowrap">
        <chakra.span color="fg.default">{first}</chakra.span>
        <chakra.span color="brand.fg">{second}</chakra.span>
      </Heading>
    </HStack>
  );
}
