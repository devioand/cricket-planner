import { getPhoto } from "@/lib/repositories/claim-repository";
import { getSession } from "@/lib/session";

/** A profile photo, for signed-in people. Its id changes whenever it does. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  if (!(await getSession())) return new Response(null, { status: 401 });
  const data = await getPhoto(id);
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
