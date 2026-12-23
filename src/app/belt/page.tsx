import { requireUser } from "@/lib/session";
import { listBeltGames } from "@/lib/repositories/belt-repository";
import { BeltHub } from "@/components/hold-the-belt/belt-hub";

export const dynamic = "force-dynamic";

export default async function BeltHomePage() {
  const user = await requireUser();
  return <BeltHub saved={await listBeltGames(user.id)} />;
}
