import { Suspense } from "react";
import ReservationForm from "@/components/ReservationForm";
import { getSpaces } from "@/lib/data";

export default async function ReserverPage() {
  const spaces = await getSpaces();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Réserver un espace</h1>
      <Suspense>
        <ReservationForm spaces={spaces} />
      </Suspense>
    </div>
  );
}
