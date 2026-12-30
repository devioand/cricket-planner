/** Where to go after login. Only pages of this app, never another website. */
export function safePath(path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/")) return "/";
  try {
    const url = new URL(path, "http://app.invalid");
    const inside = url.host === "app.invalid" && !url.pathname.startsWith("//");
    return inside && !/^\/(login|signup)(\/|$)/.test(url.pathname) ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

/** An invite to claim a player, which works before someone has a name. */
export const isInvite = (path: string) => path.startsWith("/join/");
