import { SetupPage } from "@/components/cup/pages";

export const dynamic = "force-dynamic";

export default function NewCupPage({
  searchParams,
}: {
  searchParams: Promise<{ again?: string }>;
}) {
  return <SetupPage kind="cup" searchParams={searchParams} />;
}
