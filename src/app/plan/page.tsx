import FloorPlan from "@/components/FloorPlan";
import { getSpaces } from "@/lib/data";

export default async function PlanPage() {
  const spaces = await getSpaces();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Plan de l&apos;étage</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Cliquez sur une salle de réunion pour la réserver directement.
        </p>
      </div>
      <FloorPlan spaces={spaces} />
    </div>
  );
}
