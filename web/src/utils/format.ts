import type { DeltaUnit, KpiUnit } from "../types/dashboard";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2,
});

const brlZeroFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const intFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

export function formatNum(value: number, digits = 1): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatBRL(value: number): string {
  return brlFormatter.format(value);
}

export function formatBRLZero(value: number): string {
  return brlZeroFormatter.format(value);
}

export function formatBRLCompact(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}R$ ${formatNum(abs / 1_000_000, 1)} mi`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${formatNum(abs / 1_000, 1)} mil`;
  }
  return `${sign}R$ ${formatNum(abs, 0)}`;
}

export function formatBRLApprox(value: number): string {
  return `≈ ${formatBRLCompact(value)}`;
}

export function formatPct(value: number, digits = 1): string {
  return `${formatNum(value, digits)}%`;
}

export function formatLift(value: number): string {
  return `${formatNum(value, 2)}×`;
}

export function formatMin(value: number, digits = 1): string {
  return `${formatNum(value, digits)} min`;
}

export function formatDelta(value: number, unit: DeltaUnit): string {
  const sign = value > 0 ? "+" : "";
  if (unit === "pp") {
    return `${sign}${formatNum(value, 1)} p.p.`;
  }
  if (unit === "pts") {
    return `${sign}${formatNum(value, 2)} pts`;
  }
  return `${sign}${formatNum(value, 1)}%`;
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
      return formatMin(value, 1);
    case "rating":
      return `${formatNum(value, 2)} / 5`;
    case "count":
      return intFormatter.format(value);
  }
}

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year.slice(2)}`;
}

export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return `${day}/${month}`;
}