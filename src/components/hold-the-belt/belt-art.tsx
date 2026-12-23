import { chakra } from "@chakra-ui/react";
import { C } from "@/components/hold-the-crease/crease-theme";

const Svg = chakra("svg");

/** The championship belt. `onGold` keeps it readable on a gold panel. */
export function BeltArt({ onGold, w = "230px" }: { onGold?: boolean; w?: string }) {
  const strap = onGold ? C.ground : C.lineStrong;
  const stitch = onGold ? C.lineStrong : C.rose;
  const plate = onGold ? "#F5E4B8" : C.gold;
  return (
    <Svg viewBox="0 0 230 96" w={w} maxW="100%" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 34 Q115 14 222 34 V62 Q115 82 8 62 Z" fill={strap} stroke={strap} strokeWidth="8" />
      <path d="M12 38 Q115 19 218 38 M12 58 Q115 77 218 58" stroke={stitch} strokeWidth="2" strokeDasharray="5 6" />
      <rect x="31" y="32" width="30" height="32" rx="9" fill={plate} />
      <rect x="169" y="32" width="30" height="32" rx="9" fill={plate} />
      <circle cx="46" cy="48" r="5" fill={strap} />
      <circle cx="184" cy="48" r="5" fill={strap} />
      <ellipse cx="115" cy="48" rx="46" ry="44" fill={strap} />
      <ellipse cx="115" cy="48" rx="40" ry="38" fill={plate} />
      <ellipse cx="115" cy="48" rx="33" ry="31" stroke={onGold ? C.goldDark : C.goldInk} strokeWidth="2" />
      <path d="M97 59 L93 37 L105 45 L115 31 L125 45 L137 37 L133 59 Z" fill={C.ground} stroke={C.ground} strokeWidth="3" />
      <path d="M99 67 H131" stroke={C.ground} strokeWidth="4" />
    </Svg>
  );
}
