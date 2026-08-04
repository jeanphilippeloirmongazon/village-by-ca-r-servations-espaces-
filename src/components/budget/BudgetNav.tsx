"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/budget", label: "Dashboard" },
  { href: "/budget/import", label: "Import PDF" },
  { href: "/budget/factures", label: "Factures" },
  { href: "/budget/doublons", label: "Doublons" },
  { href: "/budget/exclus", label: "Exclus" },
  { href: "/budget/synthese", label: "Synthèse mensuelle" },
];

export default function BudgetNav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {LINKS.map((link) => {
        const isActive = link.href === "/budget" ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`border-b-2 px-3 py-2 text-sm font-medium ${
              isActive
                ? "border-zinc-900 text-zinc-900 dark:border-white dark:text-white"
                : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
