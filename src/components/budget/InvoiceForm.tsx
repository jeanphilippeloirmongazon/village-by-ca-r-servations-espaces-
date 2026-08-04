"use client";

import { useMemo, useState } from "react";
import { amountsAreConsistent, validateAllocationSum } from "@/lib/budget/calculations";
import { formatEUR } from "@/lib/budget/format";
import { DOCUMENT_TYPES, INVOICE_STATUSES } from "@/lib/budget/types";
import type { BudgetCategory, Invoice, InvoiceAllocationInput } from "@/lib/budget/types";

type Props = {
  categories: BudgetCategory[];
  invoice?: Invoice;
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
};

export default function InvoiceForm({ categories, invoice, action, submitLabel }: Props) {
  const [amountHT, setAmountHT] = useState(invoice?.amount_ht ?? 0);
  const [vatAmount, setVatAmount] = useState(invoice?.vat_amount ?? 0);
  const [amountTTC, setAmountTTC] = useState(invoice?.amount_ttc ?? 0);
  const [allocations, setAllocations] = useState<InvoiceAllocationInput[]>(
    invoice?.allocations.map((a) => ({ category_id: a.category_id, amount_ht: a.amount_ht, vat_amount: a.vat_amount })) ?? [
      { category_id: categories[0]?.id ?? "", amount_ht: invoice?.amount_ht ?? 0, vat_amount: invoice?.vat_amount ?? 0 },
    ]
  );

  const amountsConsistent = amountsAreConsistent(amountHT, vatAmount, amountTTC);
  const allocationSumValid = useMemo(() => validateAllocationSum(amountHT, allocations), [amountHT, allocations]);
  const allocationSum = allocations.reduce((acc, a) => acc + (Number(a.amount_ht) || 0), 0);

  function updateAllocation(index: number, patch: Partial<InvoiceAllocationInput>) {
    setAllocations((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  }

  function addAllocation() {
    setAllocations((prev) => [...prev, { category_id: categories[0]?.id ?? "", amount_ht: 0, vat_amount: 0 }]);
  }

  function removeAllocation(index: number) {
    setAllocations((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-5">
      <input type="hidden" name="allocations_json" value={JSON.stringify(allocations)} />

      <div className="grid grid-cols-2 gap-4">
        <Field label="Fournisseur" required>
          <input name="supplier_name" required defaultValue={invoice?.supplier_name} className={inputClass} />
        </Field>
        <Field label="Numéro de facture">
          <input name="invoice_number" defaultValue={invoice?.invoice_number ?? ""} className={inputClass} />
        </Field>
        <Field label="Date de facture">
          <input type="date" name="invoice_date" defaultValue={invoice?.invoice_date ?? ""} className={inputClass} />
        </Field>
        <Field label="Date du document">
          <input type="date" name="document_date" defaultValue={invoice?.document_date ?? ""} className={inputClass} />
        </Field>
        <Field label="Mois comptable" required>
          <input
            type="month"
            name="accounting_month_input"
            required
            defaultValue={invoice?.accounting_month?.slice(0, 7) ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Type de document">
          <select name="document_type" defaultValue={invoice?.document_type ?? "Facture"} className={inputClass}>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Libellé / description">
        <textarea name="description" defaultValue={invoice?.description ?? ""} className={inputClass} rows={2} />
      </Field>

      <div className="grid grid-cols-3 gap-4">
        <Field label="Montant HT" required>
          <input
            type="number"
            step="0.01"
            name="amount_ht"
            required
            value={amountHT}
            onChange={(e) => setAmountHT(Number(e.target.value))}
            className={inputClass}
          />
        </Field>
        <Field label="TVA">
          <input
            type="number"
            step="0.01"
            name="vat_amount"
            value={vatAmount}
            onChange={(e) => setVatAmount(Number(e.target.value))}
            className={inputClass}
          />
        </Field>
        <Field label="Montant TTC" required>
          <input
            type="number"
            step="0.01"
            name="amount_ttc"
            required
            value={amountTTC}
            onChange={(e) => setAmountTTC(Number(e.target.value))}
            className={inputClass}
          />
        </Field>
      </div>
      {!amountsConsistent && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          ⚠ HT + TVA ({formatEUR(amountHT + vatAmount)}) ne correspond pas au TTC saisi ({formatEUR(amountTTC)}). La
          facture sera enregistrée avec le statut « À vérifier ».
        </p>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">Ventilation par catégorie budgétaire</p>
        <div className="flex flex-col gap-2">
          {allocations.map((allocation, index) => (
            <div key={index} className="flex items-center gap-2">
              <select
                value={allocation.category_id}
                onChange={(e) => updateAllocation(index, { category_id: e.target.value })}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Montant HT"
                value={allocation.amount_ht}
                onChange={(e) => updateAllocation(index, { amount_ht: Number(e.target.value) })}
                className={inputClass}
              />
              <input
                type="number"
                step="0.01"
                placeholder="TVA"
                value={allocation.vat_amount}
                onChange={(e) => updateAllocation(index, { vat_amount: Number(e.target.value) })}
                className={inputClass}
              />
              {allocations.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeAllocation(index)}
                  className="shrink-0 rounded px-2 py-1 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Retirer
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addAllocation}
          className="mt-2 text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          + Ajouter une catégorie (ventiler)
        </button>
        <p className={`mt-2 text-sm ${allocationSumValid ? "text-zinc-500 dark:text-zinc-400" : "text-red-600 dark:text-red-400"}`}>
          Total ventilé : {formatEUR(allocationSum)} {allocationSumValid ? "" : `(doit être égal au HT : ${formatEUR(amountHT)})`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Statut">
          <select name="status" defaultValue={invoice?.status ?? "validated"} className={inputClass}>
            {INVOICE_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="N° de commande">
          <input name="purchase_order_number" defaultValue={invoice?.purchase_order_number ?? ""} className={inputClass} />
        </Field>
      </div>

      <Field label="Commentaire">
        <textarea name="comment" defaultValue={invoice?.comment ?? ""} className={inputClass} rows={2} />
      </Field>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!allocationSumValid}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-zinc-700 dark:text-zinc-300">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  );
}
