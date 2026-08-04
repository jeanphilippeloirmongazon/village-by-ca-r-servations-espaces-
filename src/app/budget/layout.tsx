import BudgetNav from "@/components/budget/BudgetNav";
import SignOutButton from "@/components/budget/SignOutButton";
import { getCurrentUser } from "@/lib/budget/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const ROLE_LABELS = { admin: "Administrateur", manager: "Gestionnaire", reader: "Lecteur" };

export default async function BudgetLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800">
        <BudgetNav role={user?.role ?? "reader"} />
        {user && (
          <div className="flex items-center gap-3 pb-2 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">
              {user.fullName} · {ROLE_LABELS[user.role]}
            </span>
            {isSupabaseConfigured && <SignOutButton />}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
