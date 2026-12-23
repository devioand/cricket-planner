import { RoomPage } from "@/components/cup/pages";

export const dynamic = "force-dynamic";

export default function ScoreGamePage({ params }: { params: Promise<{ id: string }> }) {
  return <RoomPage kind="score" params={params} />;
}
