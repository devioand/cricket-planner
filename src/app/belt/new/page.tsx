import { requireUser } from "@/lib/session";
import { listRegulars } from "@/lib/repositories/regulars";
import { BeltSetup } from "@/components/hold-the-belt/belt-setup";

export const dynamic = "force-dynamic";

export default async function NewBeltPage() {
  const user = await requireUser();
  return <BeltSetup regulars={await listRegulars(user.id, "belt")} />;
}
