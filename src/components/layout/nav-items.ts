import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { IconType } from "react-icons";
import { LuGamepad2, LuUsers } from "react-icons/lu";
import { useSession } from "@/lib/auth-client";

export interface NavItem {
  label: string;
  href: string;
  icon: IconType;
}

/**
 * The primary navigation. Shared by the desktop top nav (header) and the
 * mobile bottom tab bar so the two never drift apart.
 */
// Two tabs: every game with its own history and records, and the people who play.
export const NAV_ITEMS: NavItem[] = [
  { label: "Games", href: "/", icon: LuGamepad2 },
  { label: "People", href: "/people", icon: LuUsers },
];

/**
 * Height of the mobile bottom tab bar, including the iPhone home-bar inset.
 * Anything else pinned to the bottom of the viewport (wizard footers) offsets
 * itself by this so it never sits underneath the tab bar.
 */
export const BOTTOM_NAV_HEIGHT = "calc(60px + env(safe-area-inset-bottom))";

/** Pages that take the whole screen, with their own bars or none. */
export const isFullScreen = (pathname: string) =>
  isGame(pathname) || pathname === "/login" || pathname.startsWith("/join/");

/** Every game is full screen, with its own bars. */
export const isGame = (pathname: string) => /^\/(cup|score|crease|belt)(\/|$)/.test(pathname);

/** A tab is active on its own route and any nested route beneath it. */
export function isNavItemActive(pathname: string, href: string) {
  // Your profile, saved names and clubs are part of People.
  if (href === "/people" && (pathname === "/club" || pathname === "/me")) return true;
  return pathname === href || pathname.startsWith(href + "/");
}

const noSubscription = () => () => {};

/**
 * The session, reported as pending until hydration is done. The server never
 * knows it, so using it on the first render would not match the server's HTML.
 */
export function useHydratedSession() {
  const session = useSession();
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  return hydrated ? session : { ...session, data: null, isPending: true };
}

/**
 * Whether the primary nav should show. Hidden inside a game and on the auth
 * pages, and only for a signed-in user.
 */
export function useNavVisible() {
  const pathname = usePathname();
  const { data: session, isPending } = useHydratedSession();

  if (isFullScreen(pathname)) return false;
  return !isPending && !!session;
}
