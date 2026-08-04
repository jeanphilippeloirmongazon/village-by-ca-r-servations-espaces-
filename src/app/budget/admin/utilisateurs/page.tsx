import { listUsers } from "@/lib/budget/users-data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import CreateUserForm from "@/components/budget/CreateUserForm";
import { updateUserRoleAction } from "./actions";

export const metadata = { title: "Utilisateurs — Administration" };

const ROLE_LABELS = { admin: "Administrateur", manager: "Gestionnaire", reader: "Lecteur" };

export default async function AdminUsersPage() {
  const users = await listUsers();

  return (
    <div className="flex flex-col gap-6">
      {!isSupabaseConfigured && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Mode démo (pas de Supabase configuré) : un seul utilisateur virtuel avec accès complet. La
          création de comptes réels nécessite un projet Supabase et la variable
          d&apos;environnement <code>SUPABASE_SERVICE_ROLE_KEY</code>.
        </p>
      )}

      <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-semibold">Créer un compte</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Pas d&apos;auto-inscription : seul un administrateur crée un compte, avec un mot de passe
          provisoire à communiquer à l&apos;utilisateur.
        </p>
        <div className="mt-3">
          <CreateUserForm />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[500px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <th className="px-3 py-2">Nom</th>
              <th className="px-3 py-2">Rôle</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                <td className="px-3 py-2">
                  <p className="font-medium">{user.fullName}</p>
                  {user.email && <p className="text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>}
                </td>
                <td className="px-3 py-2">
                  {isSupabaseConfigured ? (
                    <form action={updateUserRoleAction.bind(null, user.id)} className="flex items-center gap-2">
                      <select
                        name="role"
                        defaultValue={user.role}
                        className="rounded-md border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        <option value="reader">Lecteur</option>
                        <option value="manager">Gestionnaire</option>
                        <option value="admin">Administrateur</option>
                      </select>
                      <button type="submit" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                        Appliquer
                      </button>
                    </form>
                  ) : (
                    ROLE_LABELS[user.role]
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
