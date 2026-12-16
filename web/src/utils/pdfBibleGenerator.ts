import { jsPDF } from "jspdf";
import type { DashboardPayload } from "../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "./format";

export type PdfAudienceScope = "complete" | "owner" | "influencer";

type RGB = [number, number, number];

const NAVY: RGB = [0, 64, 128];
const NAVY_DARK: RGB = [0, 40, 85];
const SLATE_900: RGB = [15, 23, 42];
const SLATE_700: RGB = [51, 65, 85];
const SLATE_500: RGB = [100, 116, 139];
const EMERALD: RGB = [5, 150, 105];
const ROSE: RGB = [225, 29, 72];
const AMBER: RGB = [217, 119, 6];
const SKY: RGB = [2, 132, 199];

function pdfText(input: string): string {
  return input
    .replaceAll("≤", "<=")
    .replaceAll("≥", ">=")
    .replaceAll("→", "->")
    .replaceAll("•", "-")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("’", "'")
    .normalize("NFC");
}

interface PdfContext {
  doc: jsPDF;
  y: number;
  pageWidth: number;
  pageHeight: number;
  marginX: number;
  contentWidth: number;
  pageNumber: number;
  storeName: string;
  cityState: string;
}

function drawPageHeaderAndFooter(ctx: PdfContext, isFirstPage: boolean) {
  const { doc, pageWidth, pageHeight, marginX, pageNumber, storeName, cityState } =
    ctx;

  if (!isFirstPage) {
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, pageWidth, 12, "F");
    doc.setDrawColor(226, 232, 240);
    doc.line(0, 12, pageWidth, 12);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    const leftTop = doc.splitTextToSize(
      pdfText(`LUME - ${storeName}`),
      pageWidth * 0.48
    );
    doc.text(leftTop[0] ?? "", marginX, 7.8);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...SLATE_500);
    doc.text(
      pdfText(`${cityState} - Diagnóstico & Plano de Ação`),
      pageWidth - marginX,
      7.8,
      { align: "right" }
    );
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_500);
  doc.text(
    pdfText("LUME Inteligência Comercial"),
    marginX,
    pageHeight - 7
  );
  doc.text(
    pdfText(`Página ${pageNumber}`),
    pageWidth - marginX,
    pageHeight - 7,
    { align: "right" }
  );
}

function addNewPage(ctx: PdfContext) {
  drawPageHeaderAndFooter(ctx, ctx.pageNumber === 1);
  ctx.doc.addPage();
  ctx.pageNumber += 1;
  ctx.y = 19;
}

function ensureSpace(ctx: PdfContext, neededMm: number) {
  if (ctx.y + neededMm > ctx.pageHeight - 16) {
    addNewPage(ctx);
  }
}

function addSectionTitle(
  ctx: PdfContext,
  codeLabel: string,
  title: string,
  description: string
) {
  ctx.y += 4;
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(12.5);
  const titleLines = ctx.doc.splitTextToSize(pdfText(title), ctx.contentWidth);

  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(9);
  const descLines = ctx.doc.splitTextToSize(
    pdfText(description),
    ctx.contentWidth
  );

  const totalBlockHeight =
    5 + titleLines.length * 5.4 + descLines.length * 4.2 + 8;
  ensureSpace(ctx, totalBlockHeight);

  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(8);
  ctx.doc.setTextColor(...SKY);
  ctx.doc.text(pdfText(codeLabel.toUpperCase()), ctx.marginX, ctx.y);
  ctx.y += 4.5;

  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(12.5);
  ctx.doc.setTextColor(...NAVY);
  ctx.doc.text(titleLines, ctx.marginX, ctx.y);
  ctx.y += titleLines.length * 5.4 + 1.5;

  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(9);
  ctx.doc.setTextColor(...SLATE_500);
  ctx.doc.text(descLines, ctx.marginX, ctx.y);
  ctx.y += descLines.length * 4.2 + 2.5;

  ctx.doc.setDrawColor(203, 213, 225);
  ctx.doc.line(ctx.marginX, ctx.y, ctx.marginX + ctx.contentWidth, ctx.y);
  ctx.y += 6;
}

function addSubHeading(ctx: PdfContext, label: string) {
  ctx.y += 2;
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(10);
  const lines = ctx.doc.splitTextToSize(pdfText(label), ctx.contentWidth);
  ensureSpace(ctx, lines.length * 4.8 + 4);

  ctx.doc.setTextColor(...SLATE_900);
  ctx.doc.text(lines, ctx.marginX, ctx.y);
  ctx.y += lines.length * 4.8 + 3;
}

function addParagraph(
  ctx: PdfContext,
  text: string,
  opts?: { bold?: boolean; color?: RGB; size?: number; indent?: number }
) {
  const size = opts?.size ?? 9;
  const color = opts?.color ?? SLATE_700;
  const indent = opts?.indent ?? 0;
  const availWidth = Math.max(40, ctx.contentWidth - indent);

  ctx.doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
  ctx.doc.setFontSize(size);
  const lines = ctx.doc.splitTextToSize(pdfText(text), availWidth);
  const heightNeeded = lines.length * (size * 0.46) + 4;
  ensureSpace(ctx, heightNeeded);

  ctx.doc.setTextColor(...color);
  ctx.doc.text(lines, ctx.marginX + indent, ctx.y);
  ctx.y += heightNeeded;
}

function addCalloutBox(
  ctx: PdfContext,
  title: string,
  body: string,
  accentColor: RGB = NAVY
) {
  const innerWidth = ctx.contentWidth - 11;
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(9.2);
  const titleLines = ctx.doc.splitTextToSize(pdfText(title), innerWidth);

  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(8.8);
  const bodyLines = ctx.doc.splitTextToSize(pdfText(body), innerWidth);

  const titleH = titleLines.length * 4.3;
  const bodyH = bodyLines.length * 4.1;
  const boxHeight = 4.5 + titleH + 2 + bodyH + 4.5;

  ensureSpace(ctx, boxHeight + 5);

  ctx.doc.setFillColor(248, 250, 252);
  ctx.doc.setDrawColor(226, 232, 240);
  ctx.doc.roundedRect(ctx.marginX, ctx.y, ctx.contentWidth, boxHeight, 2, 2, "FD");

  ctx.doc.setFillColor(...accentColor);
  ctx.doc.rect(ctx.marginX, ctx.y, 2.5, boxHeight, "F");

  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(9.2);
  ctx.doc.setTextColor(...accentColor);
  ctx.doc.text(titleLines, ctx.marginX + 6, ctx.y + 5.2);

  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(8.8);
  ctx.doc.setTextColor(...SLATE_700);
  ctx.doc.text(bodyLines, ctx.marginX + 6, ctx.y + 5.5 + titleH + 1.5);

  ctx.y += boxHeight + 5;
}

interface TableColumn {
  header: string;
  widthRatio: number;
  align?: "left" | "right";
}

function drawTable(
  ctx: PdfContext,
  columns: TableColumn[],
  rows: string[][],
  highlightRowIndex?: number
) {
  const colWidths = columns.map((c) => c.widthRatio * ctx.contentWidth);
  const headerH = 8;

  const renderHeader = () => {
    ctx.doc.setFillColor(...NAVY);
    ctx.doc.rect(ctx.marginX, ctx.y, ctx.contentWidth, headerH, "F");

    ctx.doc.setFont("helvetica", "bold");
    ctx.doc.setFontSize(7.8);
    ctx.doc.setTextColor(255, 255, 255);

    let xCursor = ctx.marginX;
    columns.forEach((col, i) => {
      const w = colWidths[i];
      const align = col.align ?? "left";
      const tx = align === "right" ? xCursor + w - 2.5 : xCursor + 2.5;
      const hLines = ctx.doc.splitTextToSize(pdfText(col.header), Math.max(8, w - 4));
      ctx.doc.text(hLines[0] ?? "", tx, ctx.y + 5.2, { align });
      xCursor += w;
    });
    ctx.y += headerH;
  };

  ensureSpace(ctx, headerH + 12);
  renderHeader();

  rows.forEach((row, rIdx) => {
    ctx.doc.setFont("helvetica", rIdx === 0 ? "bold" : "normal");
    ctx.doc.setFontSize(7.9);

    const wrappedCells = row.map((cell, cIdx) =>
      ctx.doc.splitTextToSize(
        pdfText(cell),
        Math.max(10, colWidths[cIdx] - 4.5)
      )
    );
    const maxLines = Math.max(...wrappedCells.map((lines) => lines.length), 1);
    const rowH = Math.max(7.2, maxLines * 4.1 + 3.2);

    if (ctx.y + rowH > ctx.pageHeight - 16) {
      addNewPage(ctx);
      renderHeader();
    }

    if (highlightRowIndex === rIdx) {
      ctx.doc.setFillColor(239, 246, 255);
      ctx.doc.rect(ctx.marginX, ctx.y, ctx.contentWidth, rowH, "F");
    } else if (rIdx % 2 === 1) {
      ctx.doc.setFillColor(248, 250, 252);
      ctx.doc.rect(ctx.marginX, ctx.y, ctx.contentWidth, rowH, "F");
    }

    ctx.doc.setDrawColor(226, 232, 240);
    ctx.doc.line(
      ctx.marginX,
      ctx.y + rowH,
      ctx.marginX + ctx.contentWidth,
      ctx.y + rowH
    );

    ctx.doc.setTextColor(...SLATE_900);

    let xCursor = ctx.marginX;
    wrappedCells.forEach((lines, cIdx) => {
      const w = colWidths[cIdx];
      const align = columns[cIdx].align ?? "left";
      const tx = align === "right" ? xCursor + w - 2.5 : xCursor + 2.5;
      ctx.doc.text(lines, tx, ctx.y + 4.6, { align });
      xCursor += w;
    });

    ctx.y += rowH;
  });

  ctx.y += 6;
}

interface BarItem {
  label: string;
  value: number;
  valueText: string;
  color: RGB;
}

function drawHorizontalBarChart(
  ctx: PdfContext,
  title: string,
  items: BarItem[]
) {
  if (items.length === 0) return;
  const maxVal = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  const rowH = 8.2;
  const chartH = items.length * rowH + 13;

  ensureSpace(ctx, chartH + 6);

  ctx.doc.setFillColor(250, 251, 252);
  ctx.doc.setDrawColor(226, 232, 240);
  ctx.doc.roundedRect(ctx.marginX, ctx.y, ctx.contentWidth, chartH, 2, 2, "FD");

  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(8.8);
  ctx.doc.setTextColor(...SLATE_900);
  const titleLines = ctx.doc.splitTextToSize(
    pdfText(title),
    ctx.contentWidth - 8
  );
  ctx.doc.text(titleLines[0] ?? "", ctx.marginX + 4, ctx.y + 5.5);

  const labelW = 54;
  const valW = 28;
  const barAreaW = Math.max(25, ctx.contentWidth - labelW - valW - 10);
  const barStartX = ctx.marginX + 4 + labelW;

  let curY = ctx.y + 10.5;
  items.forEach((item) => {
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.setFontSize(7.6);
    ctx.doc.setTextColor(...SLATE_700);
    const lblLines = ctx.doc.splitTextToSize(pdfText(item.label), labelW - 2);
    ctx.doc.text(lblLines[0] ?? "", ctx.marginX + 4, curY + 3.2);

    ctx.doc.setFillColor(226, 232, 240);
    ctx.doc.roundedRect(barStartX, curY, barAreaW, 4.2, 1, 1, "F");

    const ratio = Math.min(1, Math.max(0.03, Math.abs(item.value) / maxVal));
    ctx.doc.setFillColor(...item.color);
    ctx.doc.roundedRect(
      barStartX,
      curY,
      barAreaW * ratio,
      4.2,
      1,
      1,
      "F"
    );

    ctx.doc.setFont("helvetica", "bold");
    ctx.doc.setFontSize(7.6);
    ctx.doc.setTextColor(...SLATE_900);
    ctx.doc.text(
      pdfText(item.valueText),
      ctx.marginX + ctx.contentWidth - 4,
      curY + 3.2,
      { align: "right" }
    );

    curY += rowH;
  });

  ctx.y += chartH + 6;
}

export function generateDiagnosticPdf(
  payload: DashboardPayload,
  scope: PdfAudienceScope = "complete"
): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const storeName = payload.geomarketing.store.name || "Brava Artesanal";
  const cityState = `${payload.geomarketing.store.city}/${payload.geomarketing.store.state}`;
  const totalCompletedOrders = payload.finance.channels.reduce(
    (sum, c) => sum + c.orders,
    0
  );

  // --- CAPA EXECUTIVA ---
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 40, "F");
  doc.setFillColor(...NAVY_DARK);
  doc.rect(0, 36.5, pageWidth, 3.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  const heroTitleLines = doc.splitTextToSize(
    pdfText(`Diagnóstico & Plano de Ação - ${storeName}`),
    contentWidth
  );
  doc.text(heroTitleLines.slice(0, 2), marginX, 13);

  const metaStartY = heroTitleLines.length > 1 ? 24.5 : 21;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(219, 234, 254);
  doc.text(
    pdfText(
      `${cityState} - Janela de 90 dias (${totalCompletedOrders.toLocaleString("pt-BR")} pedidos concluídos)`
    ),
    marginX,
    metaStartY
  );
  doc.text(
    pdfText(
      `${
        scope === "complete"
          ? "Bíblia Completa (Operação + Dono + Influenciador)"
          : scope === "owner"
            ? "Recorte Dono do Restaurante"
            : "Recorte Influenciador / Parceiro"
      } - ${new Date().toLocaleDateString("pt-BR")}`
    ),
    marginX,
    metaStartY + 5.2
  );

  const ctx: PdfContext = {
    doc,
    y: 47,
    pageWidth,
    pageHeight,
    marginX,
    contentWidth,
    pageNumber: 1,
    storeName,
    cityState,
  };

  const monthlyGross = payload.finance.monthly_gross_revenue_brl;
  const monthlyContrib = payload.finance.monthly_contribution_margin_brl;
  const defaultFixed = payload.finance.default_fixed_costs_monthly_brl;
  const estNetProfit = monthlyContrib - defaultFixed;
  const contribRatio = monthlyGross > 0 ? monthlyContrib / monthlyGross : 0;
  const breakEvenMonthly = contribRatio > 0 ? defaultFixed / contribRatio : 0;

  const includeFull = scope === "complete";
  const includeOwner = scope === "complete" || scope === "owner";
  const includeInfluencer = scope === "complete" || scope === "influencer";

  // --- 1. SUMÁRIO EXECUTIVO ---
  addSectionTitle(
    ctx,
    "Sumário Executivo",
    "Caixa, margem, ponto de equilíbrio e recorrência",
    "Leitura consolidada dos 90 dias para orientar as decisões."
  );

  drawTable(
    ctx,
    [
      { header: "Indicador-Chave", widthRatio: 0.44 },
      { header: "Valor", widthRatio: 0.22, align: "right" },
      { header: "Leitura Executiva", widthRatio: 0.34 },
    ],
    [
      [
        "Faturamento bruto médio mensal",
        `${formatBRLCompact(monthlyGross)}/mês`,
        "Média dos 90 dias concluídos",
      ],
      [
        "Margem de contribuição média",
        `${formatBRLCompact(monthlyContrib)}/mês`,
        `${formatPct(contribRatio * 100)} da receita bruta`,
      ],
      [
        "Lucro líquido estimado",
        `${estNetProfit >= 0 ? "" : "-"}${formatBRLCompact(Math.abs(estNetProfit))}/mês`,
        `Fixos base: ${formatBRLCompact(defaultFixed)}/mês`,
      ],
      [
        "Ponto de equilíbrio estimado",
        `${formatBRLCompact(breakEvenMonthly)}/mês`,
        `${formatBRLCompact(breakEvenMonthly / 30)}/dia para cobrir fixos`,
      ],
      [
        "Base de clientes (90d)",
        `${payload.executive.customer_summary.unique_customers} clientes`,
        `${formatPct(payload.executive.customer_summary.repeat_rate_pct)} recompraram >= 2x`,
      ],
    ],
    1
  );

  // --- 2. ONDE ATACAR PRIMEIRO ---
  if (includeFull || includeOwner) {
    addSectionTitle(
      ctx,
      "Priorização",
      "Onde atacar primeiro",
      "Frentes ordenadas separando impacto comprovado de estimativa/hipótese."
    );

    drawTable(
      ctx,
      [
        { header: "#", widthRatio: 0.06 },
        { header: "Frente de Ataque", widthRatio: 0.37 },
        { header: "Tipo", widthRatio: 0.18 },
        { header: "Comprovado", widthRatio: 0.13, align: "right" },
        { header: "Hipótese", widthRatio: 0.12, align: "right" },
        { header: "Total/Mês", widthRatio: 0.14, align: "right" },
      ],
      payload.temporal.attack_priorities.map((p) => [
        `${p.rank}o`,
        p.title,
        p.category_type,
        formatBRLCompact(p.proven_monthly_brl),
        formatBRLCompact(p.hypothesis_monthly_brl),
        formatBRLCompact(p.total_monthly_impact_brl),
      ]),
      0
    );

    for (const prio of payload.temporal.attack_priorities) {
      addCalloutBox(
        ctx,
        `${prio.rank}o - ${prio.title} (${formatBRLCompact(prio.total_monthly_impact_brl)}/mês)`,
        `${prio.headline_fact} Ações: ${prio.action_steps.join(" ")}`,
        prio.category_type === "Estancar perdas" ? ROSE : EMERALD
      );
    }
  }

  // --- 3. ANÁLISES TEMPORAIS E COMPARAÇÕES ---
  if (includeFull) {
    addSectionTitle(
      ctx,
      "Análises Temporais",
      "Evolução temporal e comparações",
      "Blocos de 30 dias, últimos 30d vs. 30d anteriores e grupos de dias."
    );

    drawHorizontalBarChart(
      ctx,
      "Faturamento bruto por bloco de 30 dias (R$)",
      payload.temporal.monthly_series.map((b, idx) => ({
        label: b.label,
        value: b.gross_revenue_brl,
        valueText: formatBRLCompact(b.gross_revenue_brl),
        color: idx === payload.temporal.monthly_series.length - 1 ? NAVY : SKY,
      }))
    );

    drawTable(
      ctx,
      [
        { header: "Bloco", widthRatio: 0.26 },
        { header: "Pedidos", widthRatio: 0.1, align: "right" },
        { header: "Receita", widthRatio: 0.14, align: "right" },
        { header: "Margem", widthRatio: 0.17, align: "right" },
        { header: "Ticket", widthRatio: 0.11, align: "right" },
        { header: "Cancel.", widthRatio: 0.11, align: "right" },
        { header: "Preparo", widthRatio: 0.11, align: "right" },
      ],
      payload.temporal.monthly_series.map((b) => [
        b.label,
        String(b.completed_orders),
        formatBRLCompact(b.gross_revenue_brl),
        `${formatBRLCompact(b.contribution_margin_brl)} (${formatPct(b.contribution_margin_pct, 0)})`,
        formatBRL(b.avg_ticket_brl),
        formatPct(b.cancel_rate_pct),
        formatMin(b.avg_prep_min),
      ])
    );

    addSubHeading(ctx, "Comparação direta: Últimos 30 dias vs. 30 dias anteriores");
    drawTable(
      ctx,
      [
        { header: "Métrica", widthRatio: 0.36 },
        { header: "Últimos 30d", widthRatio: 0.22, align: "right" },
        { header: "30d Anteriores", widthRatio: 0.22, align: "right" },
        { header: "Variação", widthRatio: 0.2, align: "right" },
      ],
      payload.temporal.recent_vs_previous.map((c) => [
        c.metric_label,
        formatNum(c.recent_value, 1),
        formatNum(c.previous_value, 1),
        c.delta_label,
      ])
    );

    addSubHeading(ctx, "Ritmo por perfil de dias da semana");
    drawHorizontalBarChart(
      ctx,
      "Receita média diária por grupo de dias (R$/dia)",
      payload.temporal.weekday_groups.map((g) => ({
        label: g.label,
        value: g.avg_daily_revenue_brl,
        valueText: `${formatBRLCompact(g.avg_daily_revenue_brl)}/dia`,
        color:
          g.group_id === "mon_wed"
            ? EMERALD
            : g.group_id === "thu"
              ? SKY
              : NAVY,
      }))
    );

    drawTable(
      ctx,
      [
        { header: "Grupo de Dias", widthRatio: 0.38 },
        { header: "Receita/Dia", widthRatio: 0.18, align: "right" },
        { header: "Pedidos/Dia", widthRatio: 0.15, align: "right" },
        { header: "Preparo", widthRatio: 0.14, align: "right" },
        { header: "Cancel.", widthRatio: 0.15, align: "right" },
      ],
      payload.temporal.weekday_groups.map((g) => [
        g.label,
        formatBRLCompact(g.avg_daily_revenue_brl),
        formatNum(g.avg_daily_orders, 1),
        formatMin(g.avg_prep_min),
        formatPct(g.cancel_rate_pct),
      ])
    );
  }

  // --- 4. CAIXA, MARGEM E CANAIS ---
  if (includeFull) {
    addSectionTitle(
      ctx,
      "Caixa & Canais",
      "Desempenho por canal de venda",
      "Receita, margem de contribuição, sobra por pedido e pedidos no prejuízo."
    );

    drawHorizontalBarChart(
      ctx,
      "Receita bruta por canal (90 dias)",
      payload.finance.channels.map((ch) => ({
        label: ch.label,
        value: ch.gross_revenue,
        valueText: `${formatBRLCompact(ch.gross_revenue)} (${formatPct(ch.revenue_share_pct, 0)})`,
        color: ch.channel_id === "ifood" ? AMBER : EMERALD,
      }))
    );

    drawTable(
      ctx,
      [
        { header: "Canal", widthRatio: 0.25 },
        { header: "Part. Receita", widthRatio: 0.13, align: "right" },
        { header: "Margem %", widthRatio: 0.12, align: "right" },
        { header: "Ticket", widthRatio: 0.12, align: "right" },
        { header: "Sobra/Ped.", widthRatio: 0.14, align: "right" },
        { header: "Ped. Prejuízo", widthRatio: 0.24, align: "right" },
      ],
      payload.finance.channels.map((ch) => [
        ch.label,
        formatPct(ch.revenue_share_pct),
        formatPct(ch.contribution_margin_pct),
        formatBRL(ch.avg_ticket),
        formatBRL(ch.contribution_per_order),
        `${ch.loss_making_orders_count} (${formatPct(ch.loss_making_orders_pct)})`,
      ])
    );

    addParagraph(
      ctx,
      `Migração iFood -> WhatsApp: ganho médio de +${formatBRL(Math.max(0, payload.finance.simulator.whatsapp_avg_contribution_per_order - payload.finance.simulator.ifood_avg_contribution_per_order))} por pedido migrado; vazamento em pedidos negativos do iFood de ${formatBRL(payload.finance.simulator.ifood_loss_orders_monthly_leak_brl)}/mês.`
    );
  }

  // --- 5. ENGENHARIA DE CARDÁPIO E CROSS-SELL ---
  if (includeFull) {
    addSectionTitle(
      ctx,
      "Cardápio & Cross-Sell",
      "Itens de maior contribuição e adicionais",
      "Sobra unitária, margem, preparo e regras de venda adicional no WhatsApp."
    );

    const topMenuItems = payload.menu.items.slice(0, 8);
    drawTable(
      ctx,
      [
        { header: "Item do Cardápio", widthRatio: 0.34 },
        { header: "Unidades", widthRatio: 0.12, align: "right" },
        { header: "Sobra/Un.", widthRatio: 0.14, align: "right" },
        { header: "Margem %", widthRatio: 0.12, align: "right" },
        { header: "Contrib. Total", widthRatio: 0.15, align: "right" },
        { header: "Preparo", widthRatio: 0.13, align: "right" },
      ],
      topMenuItems.map((m) => [
        m.name,
        String(m.units_sold),
        formatBRL(m.unit_contribution_margin),
        formatPct(m.margin_pct),
        formatBRLCompact(m.total_contribution),
        formatMin(m.prep_time_min),
      ])
    );

    if (payload.menu.cross_sell_rules.length > 0) {
      addSubHeading(ctx, "Regras de cross-sell com maior potencial mensal");
      drawTable(
        ctx,
        [
          { header: "Principal -> Adicional", widthRatio: 0.44 },
          { header: "Lift", widthRatio: 0.1, align: "right" },
          { header: "Adesão WPP", widthRatio: 0.14, align: "right" },
          { header: "Receita/Mês", widthRatio: 0.16, align: "right" },
          { header: "Contrib./Mês", widthRatio: 0.16, align: "right" },
        ],
        payload.menu.cross_sell_rules.slice(0, 5).map((r) => [
          `${r.antecedent_name} -> ${r.consequent_name}`,
          `${formatNum(r.lift, 2)}x`,
          formatPct(r.whatsapp_attachment_pct),
          formatBRLCompact(r.incremental_monthly_revenue_brl),
          formatBRLCompact(r.incremental_monthly_contribution_brl),
        ])
      );
    }
  }

  // --- 6. OPERAÇÃO DE COZINHA E TERRITÓRIO ---
  if (includeFull) {
    addSectionTitle(
      ctx,
      "Cozinha, Pico & Bairros",
      "Espera, gargalos e potencial por bairro",
      "Impacto do tempo total na operação e ranking territorial."
    );

    drawTable(
      ctx,
      [
        { header: "Faixa de Tempo Total", widthRatio: 0.28 },
        { header: "Pedidos", widthRatio: 0.14, align: "right" },
        { header: "Cancelamento", widthRatio: 0.18, align: "right" },
        { header: "Nota Média", widthRatio: 0.15, align: "right" },
        { header: "Receita Perdida", widthRatio: 0.25, align: "right" },
      ],
      payload.operations.delay_impact.map((d) => [
        d.bucket_label,
        String(d.orders),
        formatPct(d.cancel_rate_pct),
        formatNum(d.avg_rating, 2),
        formatBRLCompact(d.lost_revenue_brl),
      ])
    );

    const topNeighborhoods = [...payload.geomarketing.neighborhoods]
      .sort((a, b) => b.blue_ocean_score - a.blue_ocean_score)
      .slice(0, 7);

    addSubHeading(ctx, "Principais bairros por potencial");
    drawTable(
      ctx,
      [
        { header: "Bairro", widthRatio: 0.3 },
        { header: "Distância", widthRatio: 0.13, align: "right" },
        { header: "Já Pedem", widthRatio: 0.13, align: "right" },
        { header: "Entrega", widthRatio: 0.14, align: "right" },
        { header: "Saldo Frete", widthRatio: 0.15, align: "right" },
        { header: "Potencial", widthRatio: 0.15, align: "right" },
      ],
      topNeighborhoods.map((nb) => [
        nb.name,
        `${formatNum(nb.distance_km, 1)} km`,
        formatPct(nb.current_penetration * 100, 0),
        formatMin(nb.avg_delivery_min),
        `${nb.net_delivery_margin_per_order >= 0 ? "+" : ""}${formatBRL(nb.net_delivery_margin_per_order)}`,
        formatNum(nb.blue_ocean_score, 1),
      ])
    );
  }

  // --- APÊNDICE A: RECORTE PARA O DONO ---
  if (includeOwner) {
    addSectionTitle(
      ctx,
      "Apêndice A - Dono",
      "Recorte para o Dono do Restaurante",
      "Decisões de caixa, estancamento de perdas, margens e pico."
    );
    addCalloutBox(
      ctx,
      "1. Estancar vazamentos antes de acelerar vendas",
      `Bloquear cupons cumulativos em itens com margem negativa no iFood (vazamento de ${formatBRL(payload.finance.simulator.ifood_loss_orders_monthly_leak_brl)}/mês) e ajustar taxa/pedido mínimo em bairros com saldo de frete negativo.`,
      ROSE
    );
    addCalloutBox(
      ctx,
      "2. Proteger cozinha no pico de sexta e sábado",
      `Preparo médio salta de ${formatMin(payload.operations.avg_prep_min)} para ${formatMin(payload.operations.peak_avg_prep_min)} no pico e cancelamentos chegam a ${formatPct(payload.operations.peak_cancel_rate_pct)}. Antecipar mise en place antes das 19h30 e proibir promoções de aquisição no pico.`,
      NAVY
    );
    addCalloutBox(
      ctx,
      "3. Migrar recorrência para o WhatsApp próprio",
      `Canal próprio opera com margem de contribuição de ${formatPct(payload.finance.channels.find((c) => c.channel_id === "whatsapp_proprio")?.contribution_margin_pct ?? 0)} e zero pedidos no prejuízo. Usar encarte QR e cupom de recompra para construir base própria.`,
      EMERALD
    );
  }

  // --- APÊNDICE B: RECORTE PARA O INFLUENCIADOR / PARCEIRO ---
  if (includeInfluencer) {
    addSectionTitle(
      ctx,
      "Apêndice B - Influenciador",
      "Recorte para o Influenciador / Parceiro",
      "Janelas liberadas, itens recomendados, regras de cupom e acompanhamento."
    );
    addCalloutBox(
      ctx,
      "Janela permitida e teto seguro de pedidos",
      `${payload.campaign.capacity_ceiling.eligible_hours_label}. Teto seguro de até +${payload.campaign.capacity_ceiling.max_extra_orders_per_hour} pedidos/hora (+${payload.campaign.capacity_ceiling.max_extra_orders_per_night}/noite) com preparo <= ${formatNum(payload.campaign.capacity_ceiling.safe_prep_threshold_min, 0)} min. ${payload.campaign.capacity_ceiling.coupon_validity_rule}`,
      NAVY
    );

    const heroItems = payload.campaign.puzzle_hero_items.slice(0, 4);
    if (heroItems.length > 0) {
      drawTable(
        ctx,
        [
          { header: "Item Sugerido p/ Divulgação", widthRatio: 0.44 },
          { header: "Sobra/Un.", widthRatio: 0.18, align: "right" },
          { header: "Margem", widthRatio: 0.18, align: "right" },
          { header: "Unid. (90d)", widthRatio: 0.2, align: "right" },
        ],
        heroItems.map((i) => [
          i.name,
          formatBRL(i.unit_contribution_margin),
          formatPct(i.margin_pct),
          String(i.units_sold),
        ])
      );
    }

    drawTable(
      ctx,
      [
        { header: "Campanha Seg-Qua", widthRatio: 0.34 },
        { header: "Dias", widthRatio: 0.16 },
        { header: "Cupom", widthRatio: 0.2 },
        { header: "Canal", widthRatio: 0.16 },
        { header: "Meta/Mês", widthRatio: 0.14, align: "right" },
      ],
      payload.campaign.recommended_campaigns.map((c) => [
        c.title,
        c.target_days,
        c.coupon_code,
        c.target_channel,
        `${c.target_monthly_orders} ped.`,
      ])
    );

    addCalloutBox(
      ctx,
      "Aviso sobre histórico ilustrativo no painel",
      `Os dados de histórico de campanhas exibidos no aplicativo são ilustrativos/simulados para demonstração (${payload.campaign.attribution_summary.total_actions} ações exemplo). Na operação real, a apuração considera pedidos validados com cupom/UTM e recompra em 30 dias.`,
      AMBER
    );
  }

  drawPageHeaderAndFooter(ctx, ctx.pageNumber === 1);

  const fileName =
    scope === "complete"
      ? "relatorio-completo-lume.pdf"
      : scope === "owner"
        ? "relatorio-dono-lume.pdf"
        : "relatorio-influenciador-lume.pdf";
  doc.save(fileName);
}