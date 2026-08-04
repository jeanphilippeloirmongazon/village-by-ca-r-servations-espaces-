import { getFiscalYearContext } from "@/lib/budget/data";
import InvoiceForm from "@/components/budget/InvoiceForm";
import { createInvoiceAction } from "../actions";

export const metadata = { title: "Nouvelle facture — Suivi budgétaire" };

export default async function NouvelleFacturePage() {
  const { fiscalYear, categories } = await getFiscalYearContext(new Date().getFullYear());
  const action = createInvoiceAction.bind(null, fiscalYear.id);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nouvelle facture</h1>
      <InvoiceForm categories={categories} action={action} submitLabel="Créer la facture" />
    </div>
  );
}
