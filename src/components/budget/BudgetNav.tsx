"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasRole, type Role } from "@/lib/budget/roles";

const LINKS = [
  { href: "/budget", label: "Dashboard" },
  { href: "/budget/import", label: "Import PDF", minimumRole: "manager" as Role },
  { href: "/budget/factures", label: "Factures" },
  { href: "/budget/doublons", label: "Doublons" },
  { href: "/budget/exclus", label: "Exclus" },
  { href: "/budget/synthese", label: "Synthèse mensuelle" },
  { href: "/budget/export", label: "Export" },
];

const ADMIN_LINK = { href: "/budget/admin", label: "Administration" };

export default function BudgetNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const links = LINKS.filter((link) => !link.minimumRole || hasRole(role, link.minimumRole));
  if (role === "admin") links.push(ADMIN_LINK);

  return (
    <nav className="flex flex-1 flex-wrap gap-1">
      {links.map((link) => {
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
