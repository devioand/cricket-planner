import { redirect } from "next/navigation";
import { LoginFlow } from "@/components/auth/login-flow";
import { isInvite, safePath } from "@/lib/auth-flow/safe-path";
import { getSession } from "@/lib/session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  const next = safePath(params.redirect);
  if (session && (session.user.name || isInvite(next))) redirect(next);
  return <LoginFlow next={next} needsName={!!session} />;
}
