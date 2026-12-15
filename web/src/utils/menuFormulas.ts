import type {
  MenuItemMetric,
  MenuQuadrant,
  MenuSection,
} from "../types/dashboard";

export type MenuSortKey = "total_contribution" | "units_sold" | "per_prep_min";

export interface QuadrantMeta {
  id: MenuQuadrant;
  label: string;
  pluralLabel: string;
  shortDesc: string;
  hex: string;
  dotClass: string;
  badgeClass: string;
  activePillClass: string;
}

export const QUADRANT_ORDER: MenuQuadrant[] = [
  "star",
  "puzzle",
  "plowhorse",
  "dog",
];

export const QUADRANT_META: Record<MenuQuadrant, QuadrantMeta> = {
  star: {
    id: "star",
    label: "Estrela",
    pluralLabel: "Estrelas",
    shortDesc: "Alto giro e ótima sobra",
    hex: "#059669",
    dotClass: "bg-emerald-600",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    activePillClass: "bg-emerald-600 text-white border-emerald-600",
  },
  puzzle: {
    id: "puzzle",
    label: "Alto Lucro",
    pluralLabel: "Alto Lucro",
    shortDesc: "Ótima sobra, precisa divulgar",
    hex: "#004080",
    dotClass: "bg-lume-navy",
    badgeClass: "bg-blue-50 text-lume-navy border-blue-200",
    activePillClass: "bg-lume-navy text-white border-lume-navy",
  },
  plowhorse: {
    id: "plowhorse",
    label: "Alto Giro",
    pluralLabel: "Alto Giro",
    shortDesc: "Sai muito, revisar margem",
    hex: "#d97706",
    dotClass: "bg-amber-500",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    activePillClass: "bg-amber-500 text-white border-amber-500",
  },
  dog: {
    id: "dog",
    label: "Revisar",
    pluralLabel: "Revisar",
    shortDesc: "Baixa saída e baixa sobra",
    hex: "#e11d48",
    dotClass: "bg-rose-600",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    activePillClass: "bg-rose-600 text-white border-rose-600",
  },
};

export interface QuadrantSummary {
  quadrant: MenuQuadrant;
  count: number;
  totalContribution: number;
  contributionSharePct: number;
}

export interface MenuSummary {
  totalItems: number;
  totalUnits: number;
  totalRevenue: number;
  totalContribution: number;
  weightedMarginPct: number;
  bottleneckItemsCount: number;
  quadrants: QuadrantSummary[];
}

export function summarizeMenu(menu: MenuSection): MenuSummary {
  const totalRevenue = menu.items.reduce((sum, i) => sum + i.revenue, 0);
  const totalContribution = menu.items.reduce(
    (sum, i) => sum + i.total_contribution,
    0
  );
  const totalUnits = menu.items.reduce((sum, i) => sum + i.units_sold, 0);
  const bottleneckItemsCount = menu.items.filter(
    (i) => i.is_prep_bottleneck
  ).length;

  const quadrants: QuadrantSummary[] = QUADRANT_ORDER.map((q) => {
    const group = menu.items.filter((i) => i.quadrant === q);
    const qContrib = group.reduce((sum, i) => sum + i.total_contribution, 0);
    return {
      quadrant: q,
      count: group.length,
      totalContribution: qContrib,
      contributionSharePct:
        totalContribution > 0 ? (qContrib / totalContribution) * 100 : 0,
    };
  });

  return {
    totalItems: menu.items.length,
    totalUnits,
    totalRevenue,
    totalContribution,
    weightedMarginPct:
      totalRevenue > 0 ? (totalContribution / totalRevenue) * 100 : 0,
    bottleneckItemsCount,
    quadrants,
  };
}

export function filterAndSortMenuItems(
  items: MenuItemMetric[],
  quadrantFilter: MenuQuadrant | "all",
  sortBy: MenuSortKey
): MenuItemMetric[] {
  const filtered =
    quadrantFilter === "all"
      ? [...items]
      : items.filter((i) => i.quadrant === quadrantFilter);

  filtered.sort((a, b) => {
    if (sortBy === "units_sold") return b.units_sold - a.units_sold;
    if (sortBy === "per_prep_min") {
      return b.contribution_per_prep_min - a.contribution_per_prep_min;
    }
    return b.total_contribution - a.total_contribution;
  });

  return filtered;
}