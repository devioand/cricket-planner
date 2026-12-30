import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/**
 * Read the current Better Auth session in Server Components / Server Actions.
 * Returns `null` when there is no valid session. The name and photo in it can be
 * a few minutes old; `fresh` asks the database, for pages about those.
 */
export async function getSession({ fresh = false } = {}) {
  return auth.api.getSession({ headers: await headers(), query: { disableCookieCache: fresh } });
}

/**
 * Require an authenticated user. Redirects to /login when there is no session,
 * or when a new account still has no name (login asks for it).
 * Returns the authenticated user.
 */
export async function requireUser(options?: { fresh?: boolean }) {
  const session = await getSession(options);
  if (!session?.user.name) redirect("/login");
  return session.user;
}
