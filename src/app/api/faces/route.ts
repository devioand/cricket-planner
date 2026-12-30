import { listFaces } from "@/lib/repositories/names";
import { getSession } from "@/lib/session";

/** Names and photos of the people in your games, for screens drawn on the phone. */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json([], { status: 401 });
  const faces = await listFaces(session.user.id);
  return Response.json(
    faces.map(({ key, name, photo }) => ({ key, name, photo })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
