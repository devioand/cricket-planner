import { SetupPage } from "@/components/cup/pages";

export const dynamic = "force-dynamic";

export default function NewScorePage({
  searchParams,
}: {
  searchParams: Promise<{ again?: string }>;
}) {
  return <SetupPage kind="score" searchParams={searchParams} />;
}
