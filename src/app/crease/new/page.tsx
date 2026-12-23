import { requireUser } from "@/lib/session";
import { listRegulars } from "@/lib/repositories/regulars";
import { CreaseSetup } from "@/components/hold-the-crease/crease-setup";

export const dynamic = "force-dynamic";

export default async function NewCreasePage() {
  const user = await requireUser();
  return <CreaseSetup regulars={await listRegulars(user.id, "crease")} />;
}
