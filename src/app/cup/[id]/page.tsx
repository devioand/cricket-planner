import { RoomPage } from "@/components/cup/pages";

export const dynamic = "force-dynamic";

export default function CupGamePage({ params }: { params: Promise<{ id: string }> }) {
  return <RoomPage kind="cup" params={params} />;
}
