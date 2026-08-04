import { Suspense } from "react";
import LoginForm from "@/components/budget/LoginForm";

export const metadata = { title: "Connexion — Suivi budgétaire" };

export default function LoginPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-6 py-16">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Connexion</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Suivi budgétaire — Village by CA Alsace Vosges
        </p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="text-center text-xs text-zinc-400">
        Pas de compte ? Un administrateur doit en créer un depuis Administration → Utilisateurs.
      </p>
    </div>
  );
}
