import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-lg font-semibold">
          Village by CA — Réservation d&apos;espaces
        </Link>
        <nav className="flex gap-4 text-sm font-medium">
          <Link href="/" className="hover:underline">
            Calendrier
          </Link>
          <Link href="/plan" className="hover:underline">
            Plan
          </Link>
          <Link href="/reserver" className="hover:underline">
            Réserver un espace
          </Link>
          <Link href="/budget" className="hover:underline">
            Suivi budgétaire
          </Link>
        </nav>
      </div>
    </header>
  );
}
