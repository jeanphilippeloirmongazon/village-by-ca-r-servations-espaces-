const eurFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
});

export function formatEUR(amount: number): string {
  return eurFormatter.format(amount);
}

export function formatPercent(value: number | null): string {
  if (value === null) return "—";
  return `${percentFormatter.format(value)} %`;
}

export function formatDateFR(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(iso)
  );
}
