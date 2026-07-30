import CalendarView from "@/components/CalendarView";
import { getSpaces } from "@/lib/data";

export default async function Home() {
  const spaces = await getSpaces();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Calendrier des espaces</h1>
      <CalendarView spaces={spaces} />
    </div>
  );
}
