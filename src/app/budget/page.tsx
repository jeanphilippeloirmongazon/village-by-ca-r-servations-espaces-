import { aggregateMonthlyTotals, buildCumulativeSeries } from "@/lib/budget/aggregate";
import { getBudgetDashboardData } from "@/lib/budget/data";
import { formatEUR, formatPercent } from "@/lib/budget/format";
import KpiCard from "@/components/budget/KpiCard";
import CategoryTable from "@/components/budget/CategoryTable";
import BudgetVsRealizedChart from "@/components/budget/BudgetVsRealizedChart";
import MonthlyConsumptionChart from "@/components/budget/MonthlyConsumptionChart";
import CumulativeChart from "@/components/budget/CumulativeChart";
import CategoryBreakdownPie from "@/components/budget/CategoryBreakdownPie";
import TopExpensesList from "@/components/budget/TopExpensesList";
import AlertsPanel from "@/components/budget/AlertsPanel";

export const metadata = {
  title: "Suivi budgétaire — Village by CA",
};

export default async function BudgetDashboardPage() {
  const { fiscalYear, rows, totals, monthlyRealized, topExpenses } = await getBudgetDashboardData();

  const monthlyTotals = aggregateMonthlyTotals(monthlyRealized);
  const cumulative = buildCumulativeSeries(monthlyTotals, totals.annualBudgetHT);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Suivi budgétaire {fiscalYear.year}</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Village by CA Alsace Vosges — exercice du {fiscalYear.startsOn} au {fiscalYear.endsOn}
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Budget annuel HT" value={formatEUR(totals.annualBudgetHT)} />
        <KpiCard label="Réalisé HT" value={formatEUR(totals.realizedHT)} />
        <KpiCard label="TVA totale" value={formatEUR(totals.vat)} />
        <KpiCard label="Réalisé TTC" value={formatEUR(totals.realizedTTC)} />
        <KpiCard label="Budget HT restant" value={formatEUR(totals.remainingHT)} />
        <KpiCard label="% global consommé" value={formatPercent(totals.percentConsumed)} />
        <KpiCard label="Lignes respectées" value={String(totals.countGreen)} sublabel="vert" />
        <KpiCard label="Lignes à risque" value={String(totals.countOrange)} sublabel="orange" />
        <KpiCard label="Lignes dépassées" value={String(totals.countRed)} sublabel="rouge" />
        <KpiCard
          label="Documents à vérifier"
          value={String(totals.countToReview)}
          sublabel="import PDF à venir"
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Synthèse par ligne budgétaire</h2>
        <CategoryTable rows={rows} />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Budget contre réalisé par catégorie</h2>
          <BudgetVsRealizedChart rows={rows} />
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Répartition des dépenses par catégorie</h2>
          <CategoryBreakdownPie rows={rows} />
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Consommation mensuelle</h2>
          <MonthlyConsumptionChart data={monthlyTotals} />
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Évolution cumulée du réalisé</h2>
          <CumulativeChart data={cumulative} />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Cinq plus grosses dépenses</h2>
          <TopExpensesList expenses={topExpenses} />
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="mb-3 text-sm font-semibold">Alertes et anomalies</h2>
          <AlertsPanel rows={rows} />
        </div>
      </section>
    </div>
  );
}
