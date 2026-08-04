import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentRole } from "@/lib/budget/auth";

const ADMIN_LINKS = [
  { href: "/budget/admin/categories", label: "Catégories & budgets" },
  { href: "/budget/admin/utilisateurs", label: "Utilisateurs" },
  { href: "/budget/admin/journal", label: "Journal d'audit" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const role = await getCurrentRole();
  if (role !== "admin") notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Administration</h1>
        <nav className="mt-3 flex gap-4 text-sm">
          {ADMIN_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="font-medium text-zinc-500 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-white">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
