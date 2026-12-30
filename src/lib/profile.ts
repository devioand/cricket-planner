// Changing who you are: your name and photo, everywhere you've played.

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { loadGroup } from "@/lib/group";
import { playerKey } from "@/lib/hold-the-crease/records";
import { listMemberships, renameMember, savePhoto } from "@/lib/repositories/claim-repository";

const MAX_PHOTO_BYTES = 300_000;

/** A photo our own pages made: a small JPEG. Anything else is refused. */
export async function readPhoto(file: FormDataEntryValue | null): Promise<Buffer | null> {
  if (!(file instanceof Blob) || file.size === 0 || file.size > MAX_PHOTO_BYTES) return null;
  const data = Buffer.from(await file.arrayBuffer());
  return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff ? data : null;
}

export async function saveProfile(userId: string, change: { name?: string; photo?: Buffer | null }) {
  const image = change.photo ? await savePhoto(userId, change.photo) : undefined;
  if (!change.name && !image) return;
  // Also renews the session cookie, so the next page already knows the change.
  await auth.api.updateUser({
    headers: await headers(),
    body: { ...(change.name && { name: change.name }), ...(image && { image }) },
  });
}

/** Show the name in every game they've claimed, old ones included. */
export async function spreadName(userId: string, name: string) {
  const memberships = await listMemberships(userId);
  await Promise.all(
    memberships
      .filter((m) => m.name !== name)
      .map(async (m) => {
        const others = (await loadGroup(m.ownerId))
          .map((p) => p.name)
          .filter((n) => playerKey(n) !== playerKey(m.name));
        await renameMember(m, name, others);
      }),
  );
}
