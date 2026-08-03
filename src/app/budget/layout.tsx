import BudgetNav from "@/components/budget/BudgetNav";

export default function BudgetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <BudgetNav />
      {children}
    </div>
  );
}
