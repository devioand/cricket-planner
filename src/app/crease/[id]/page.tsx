import { CreasePlay } from "@/components/hold-the-crease/crease-play";

export default async function CreasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CreasePlay id={id} />;
}
