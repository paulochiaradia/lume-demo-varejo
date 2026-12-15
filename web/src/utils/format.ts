import type { KpiUnit } from "../types/dashboard";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2,
});

const brlCompactFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

const intFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

export function formatBRL(value: number): string {
  return brlFormatter.format(value);
}

export function formatBRLCompact(value: number): string {
  return brlCompactFormatter.format(value);
}

export function formatPct(value: number, digits = 1): string {
  return `${value.toFixed(digits).replace(".", ",")}%`;
}

export function formatKpiValue(value: number, unit: KpiUnit): string {
  switch (unit) {
    case "BRL":
      return Math.abs(value) >= 10_000
        ? formatBRLCompact(value)
        : formatBRL(value);
    case "pct":
      return formatPct(value, 1);
    case "min":
      return `${value.toFixed(1).replace(".", ",")} min`;
    case "rating":
      return `${value.toFixed(2).replace(".", ",")} / 5`;
    case "count":
      return intFormatter.format(value);
  }
}

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year.slice(2)}`;
}