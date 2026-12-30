"use server";

import { revalidatePath } from "next/cache";
import { loadGroup } from "@/lib/group";
import { cleanName } from "@/lib/names";
import { readPhoto, saveProfile, spreadName } from "@/lib/profile";
import { claimPlayer, findInvite } from "@/lib/repositories/claim-repository";
import { getSession } from "@/lib/session";

export type ClaimResult = "ok" | "taken" | "already" | "bad-link" | "bad-name" | "signed-out" | "failed";

export async function claimAction(form: FormData): Promise<ClaimResult> {
  const session = await getSession();
  if (!session) return "signed-out";
  const name = cleanName(form.get("name"));
  if (!name) return "bad-name";
  const me = session.user.id;
  try {
    const invite = await findInvite(String(form.get("token")));
    if (!invite) return "bad-link";
    const group = await loadGroup(invite.ownerId);
    const player = group.find((p) => p.ref === form.get("ref"));
    if (!player) return "bad-link";
    if (player.claimedBy && player.claimedBy !== me) return "taken";

    const outcome = await claimPlayer({
      ownerId: invite.ownerId,
      claimantId: me,
      player: player.name,
      wanted: name,
      others: group.filter((p) => p !== player).map((p) => p.name),
    });
    if (outcome !== "ok") return outcome;
    await saveProfile(me, { name, photo: await readPhoto(form.get("photo")) });
    if (name !== session.user.name) await spreadName(me, name);
  } catch (e) {
    console.error("Couldn't claim a player:", e);
    return "failed";
  }
  revalidatePath("/", "layout");
  return "ok";
}
