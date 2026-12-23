import { requireUser } from "@/lib/session";
import { listCreaseGames } from "@/lib/repositories/crease-repository";
import { CreaseHub } from "@/components/hold-the-crease/crease-hub";

export const dynamic = "force-dynamic";

export default async function CreaseHomePage() {
  const user = await requireUser();
  return <CreaseHub saved={await listCreaseGames(user.id)} />;
}
