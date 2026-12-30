"use server";

import { revalidatePath } from "next/cache";
import { cleanName } from "@/lib/names";
import { readPhoto, saveProfile, spreadName } from "@/lib/profile";
import { releasePlayer } from "@/lib/repositories/claim-repository";
import { getSession } from "@/lib/session";

/** Save a new name, a new photo, or both. */
export async function saveProfileAction(form: FormData): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };
  const wantsName = form.has("name");
  const wantsPhoto = form.has("photo");
  const name = cleanName(form.get("name"));
  const photo = await readPhoto(form.get("photo"));
  if ((wantsName && !name) || (wantsPhoto && !photo)) return { ok: false };
  try {
    await saveProfile(session.user.id, { name: name ?? undefined, photo });
    if (name) await spreadName(session.user.id, name);
  } catch (e) {
    console.error("Couldn't save a profile:", e);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "That's not me": give up a name claimed by mistake. */
export async function leaveAction(personId: string): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session || typeof personId !== "string") return { ok: false };
  const ok = await releasePlayer(session.user.id, { personId });
  revalidatePath("/", "layout");
  return { ok };
}

/** The owner of the games takes a name back from whoever claimed it. */
export async function takeBackAction(name: string): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session || typeof name !== "string") return { ok: false };
  const ok = await releasePlayer(session.user.id, { name });
  revalidatePath("/", "layout");
  return { ok };
}
