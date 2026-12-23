// Who is in a team. A team is a name everywhere in the engine; its players are
// kept beside it so wins and records can be credited to each of them.

/** How the setup screen joins players into a team name. */
export const TEAM_JOIN = " + ";

/** The players in `team`: as saved, or split from the name on older games. */
export function membersOf(team: string, members?: Record<string, string[]>): string[] {
  const saved = members?.[team];
  if (saved?.length) return saved;
  const split = team.split(TEAM_JOIN).map((p) => p.trim()).filter(Boolean);
  return split.length ? split : [team];
}

/** "Asad", "Asad & Usman", "Asad, Usman & Ali". */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** A team name as people say it: "Asad & Usman". */
export const teamLabel = (team: string) => joinNames(membersOf(team));
