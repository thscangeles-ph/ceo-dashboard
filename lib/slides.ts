// Slide decks (.pptx) made in the browser. The slide library loads on the first click, like the PDF one.
import type PptxGenJS from "pptxgenjs";
import { COMMENT_TYPES, dayText, monthText, pctText } from "./feedback";
import type { FeedbackSummary } from "./feedback";
import { logoData } from "./pdf";
import type { MonthlySummaryInput } from "./reports";

// The dashboard's colours, without "#" as the slide library wants them.
const INK = "1B1915", SOFT = "6B6252", GOLD = "A87B10", LINE = "E6DED0", UP = "2E7D32", DOWN = "C62828";
const POINT_COLOR: Record<number, string> = { 5: "2E7D32", 4: "9CCC65", 3: "F4C430", 2: "D32F2F", 1: "7F1D1D" };
const HEAD = "Georgia", BODY = "Arial", FIG = "Consolas";
const W = 13.333, M = 0.55;
const count = (n: number) => n.toLocaleString("en-PH");

type Service = FeedbackSummary["services"][number];
const sumCounts = (list: Service[]) => {
  const out: Record<number, number> = {};
  list.forEach((x) => x.questions.forEach((q) => Object.entries(q.counts).forEach(([k, n]) => { out[Number(k)] = (out[Number(k)] || 0) + n; })));
  return out;
};

/** Patient Feedback → Monthly Summary as a slide deck: the rating cards, the By service charts and the comments, as on the page. */
export async function feedbackMonthlySummarySlides(o: MonthlySummaryInput) {
  const [{ default: Pptx }, logo] = await Promise.all([import("pptxgenjs"), logoData()]);
  const pptx: PptxGenJS = new Pptx();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "THSC Summary Dashboard";
  // The library writes these file properties without escaping, so they must not contain "&" or "<".
  const plain = (text: string) => text.replace(/&/g, "and").replace(/[<>]/g, "");
  pptx.company = plain("The Heart Specialists Clinic and Diagnostic");
  pptx.title = plain(`Patient Feedback Monthly Summary: ${o.survey}, ${monthText(o.month, true)}`);

  const curName = monthText(o.month, true), prevName = monthText(o.prevMonth, true);
  const m = curName.split(" ")[0], pm = prevName.split(" ")[0];
  const t = o.cur.totals, p = o.prev?.totals;
  const confidential = o.comments.length > 0;

  pptx.defineSlideMaster({
    title: "THSC",
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: W, h: 0.09, fill: { color: GOLD } } },
      { line: { x: M, y: 7.0, w: W - 2 * M, h: 0, line: { color: LINE, width: 0.75 } } },
      { text: { text: `THE HEART SPECIALISTS CLINIC & DIAGNOSTIC · Patient Feedback Monthly Summary · ${o.survey}${confidential ? " · CONFIDENTIAL: contains patient comments" : ""}`, options: { x: M, y: 7.05, w: W - 2 * M - 1, h: 0.3, fontFace: BODY, fontSize: 8, color: SOFT } } },
      ...(logo ? [{ image: { data: logo, x: W - M - 0.36, y: 0.32, w: 0.36, h: 0.48 } }] : []),
    ],
    slideNumber: { x: W - M - 0.6, y: 7.05, w: 0.6, h: 0.3, fontFace: BODY, fontSize: 8, color: SOFT, align: "right" },
  });
  const slide = (title: string, note?: string) => {
    const s = pptx.addSlide({ masterName: "THSC" });
    s.addText(title, { x: M, y: 0.3, w: W - 2 * M - 0.6, h: 0.6, fontFace: HEAD, fontSize: 26, bold: true, color: INK, margin: 0 });
    if (note) s.addText(note, { x: M, y: 0.9, w: W - 2 * M - 0.6, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
    return s;
  };

  // Only what the page shows: the three rating cards, the two By service charts and the comments board.

  // 1. Satisfied, Very satisfied and Recommendation rate, each with the change from the month before.
  const change = (cur: number | null, prev: number | null | undefined) => {
    if (cur === null || prev === null || prev === undefined) return { text: `No ${pm} figures to compare`, color: SOFT };
    const d = (cur - prev) * 100;
    if (Math.abs(d) < 0.05) return { text: `Same as ${pm}`, color: SOFT };
    return { text: `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pts vs ${pm} (${pctText(prev, 1)})`, color: d > 0 ? UP : DOWN };
  };
  const glance = slide("Patient Feedback: Monthly Summary", `${o.survey} · ${curName} compared with ${prevName}`);
  const cards = [
    { label: "SATISFIED", value: pctText(t.csat, 1), change: change(t.csat, p?.csat), edge: GOLD },
    { label: "VERY SATISFIED", value: pctText(t.verySatisfied, 1), change: change(t.verySatisfied, p?.verySatisfied), edge: INK },
    { label: "RECOMMENDATION RATE", value: pctText(t.recommend, 1), change: change(t.recommend, p?.recommend), edge: GOLD },
  ];
  const gap = 0.3, cw = (W - 2 * M - gap * 2) / 3;
  cards.forEach((c, i) => {
    const x = M + i * (cw + gap), y = 2.2, h = 2.6;
    glance.addShape(pptx.ShapeType.rect, { x, y, w: cw, h, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
    glance.addShape(pptx.ShapeType.rect, { x, y, w: 0.09, h, fill: { color: c.edge }, line: { color: c.edge } });
    glance.addText(c.label, { x: x + 0.35, y: y + 0.35, w: cw - 0.5, h: 0.4, fontFace: BODY, fontSize: 14, color: SOFT, charSpacing: 1, margin: 0 });
    glance.addText(c.value, { x: x + 0.35, y: y + 0.85, w: cw - 0.5, h: 0.9, fontFace: FIG, fontSize: 48, bold: true, color: INK, margin: 0 });
    glance.addText(c.change.text, { x: x + 0.35, y: y + 1.85, w: cw - 0.5, h: 0.45, fontFace: BODY, fontSize: 14, bold: c.change.color !== SOFT, color: c.change.color, margin: 0 });
  });

  // 2. By service: each service's ratings as 100% columns, as on the page. Real charts, so they can be edited in PowerPoint.
  const chartRows = (a: FeedbackSummary) => [
    ...(o.services.length > 1 ? [{ name: "All services", counts: sumCounts(a.services), sub: `${pctText(a.totals.csat)} · ${count(a.totals.responses)}` }] : []),
    ...o.services.map((name) => a.services.find((x) => x.section.name === name)).filter((x): x is Service => Boolean(x))
      .map((x) => ({ name: x.section.name, counts: sumCounts([x]), sub: `${pctText(x.csat)} · ${count(x.responses)}` })),
  ];
  const byTitle = `By service: ${pm} vs ${m}`;
  const byNote = "Each service's ratings from Very Satisfied (bottom) to Very Dissatisfied (top), N/A left out. Under each column: % satisfied and responses.";
  const legend = (s: PptxGenJS.Slide, y: number) => {
    let lx = M;
    [5, 4, 3, 2, 1].forEach((pt) => {
      const label = o.labels[pt] ?? String(pt);
      s.addShape(pptx.ShapeType.rect, { x: lx, y: y + 0.08, w: 0.14, h: 0.14, fill: { color: POINT_COLOR[pt] }, line: { color: POINT_COLOR[pt] } });
      s.addText(label, { x: lx + 0.2, y, w: label.length * 0.09 + 0.2, h: 0.3, fontFace: BODY, fontSize: 11, color: SOFT, margin: 0 });
      lx += label.length * 0.09 + 0.6;
    });
  };
  const panel = (s: PptxGenJS.Slide, key: string, a: FeedbackSummary | null, current: boolean, x: number, y: number, w: number, h: number) => {
    s.addShape(pptx.ShapeType.rect, { x, y, w, h, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
    if (current) s.addShape(pptx.ShapeType.rect, { x, y, w, h: 0.05, fill: { color: GOLD }, line: { color: GOLD } });
    s.addText(`${monthText(key, true).toUpperCase()}${a ? ` = ${count(a.totals.responses)} RESPONSES` : ""}`, { x: x + 0.25, y: y + 0.18, w: w - 0.5, h: 0.4, fontFace: BODY, fontSize: 13, bold: true, color: INK, charSpacing: 1, margin: 0 });
    const rows = a ? chartRows(a) : [];
    if (!rows.length) { s.addText(`No responses in ${monthText(key, true).split(" ")[0]}.`, { x: x + 0.25, y: y + 0.75, w: w - 0.5, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 }); return; }
    s.addChart(pptx.ChartType.bar, [5, 4, 3, 2, 1].map((pt) => ({ name: o.labels[pt] ?? String(pt), labels: rows.map((r) => `${r.name}\n${r.sub}`), values: rows.map((r) => r.counts[pt] || 0) })), {
      x: x + 0.1, y: y + 0.6, w: w - 0.2, h: h - 0.7,
      barDir: "col", barGrouping: "percentStacked", barGapWidthPct: 45,
      chartColors: [5, 4, 3, 2, 1].map((pt) => POINT_COLOR[pt]),
      showLegend: false,
      catAxisLabelFontFace: BODY, catAxisLabelFontSize: rows.length > 8 ? 7 : 8, catAxisLabelColor: INK, catAxisLineShow: true, catAxisLineColor: LINE,
      valAxisLabelFontFace: FIG, valAxisLabelFontSize: 8, valAxisLabelColor: SOFT, valAxisLineShow: false, valAxisLabelFormatCode: "0%", valAxisMaxVal: 1, valAxisMajorUnit: 0.25,
      valGridLine: { color: "EEE8DC", size: 0.5 },
    });
  };
  const columnsShown = Math.max(o.prev ? chartRows(o.prev).length : 0, chartRows(o.cur).length);
  if (columnsShown <= 7) {
    // Few services: the two months side by side, as on the page.
    const by = slide(byTitle, byNote);
    legend(by, 1.4);
    const pw = (W - 2 * M - 0.3) / 2;
    panel(by, o.prevMonth, o.prev, false, M, 1.85, pw, 5.0);
    panel(by, o.month, o.cur, true, M + pw + 0.3, 1.85, pw, 5.0);
  } else {
    // Many services: one month per slide, full width, so every column and its label stays readable.
    [{ key: o.prevMonth, a: o.prev, current: false }, { key: o.month, a: o.cur as FeedbackSummary | null, current: true }].forEach(({ key, a, current }) => {
      const by = slide(byTitle, byNote);
      legend(by, 1.4);
      panel(by, key, a, current, M, 1.85, W - 2 * M, 5.0);
    });
  }

  // 3. Comments: every comment of both months side by side as coloured cards, continued on as many slides as they need.
  const colW = (W - 2 * M - 0.3) / 2, top = 2.25, bottom = 6.85;
  const perLine = Math.floor(colW * 13.5); // about how many characters fit on one line at 11 pt
  const cardH = (text: string) => 0.5 + 0.2 * text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const columns = [o.prevMonth, o.month].map((key) => {
    const list = o.comments.filter((c) => c.month === key);
    const pages: (typeof list)[] = [[]];
    let used = 0;
    list.forEach((c) => {
      const h = Math.min(cardH(c.text), bottom - top);
      if (used + h > bottom - top && pages.at(-1)!.length) { pages.push([]); used = 0; }
      pages.at(-1)!.push(c); used += h + 0.08;
    });
    return { key, list, pages };
  });
  const slides = Math.max(...columns.map((c) => c.pages.length));
  for (let n = 0; n < slides; n++) {
    const cs = slide(`Comments: ${pm} vs ${m}${n ? " (continued)" : ""}`, "Everything patients wrote in each month (N/A left out), grouped by type.");
    let lx = M;
    COMMENT_TYPES.forEach((ct) => {
      const w = 0.3 + ct.label.length * 0.11;
      cs.addText(ct.label.toUpperCase(), { x: lx, y: 1.38, w, h: 0.32, fontFace: BODY, fontSize: 10, bold: true, color: INK, align: "center", fill: { color: ct.color.slice(1) }, line: { color: "C9BFA8", width: 0.5 }, charSpacing: 1, margin: 0 });
      lx += w + 0.12;
    });
    columns.forEach((col, i) => {
      const x = M + i * (colW + 0.3);
      cs.addText(monthText(col.key, true).split(" ")[0].toUpperCase(), { x, y: 1.82, w: colW / 2, h: 0.32, fontFace: BODY, fontSize: 14, bold: true, color: INK, margin: 0 });
      cs.addText(`${monthText(col.key, true).split(" ")[1]} · ${col.list.length} comment${col.list.length === 1 ? "" : "s"}`, { x: x + colW / 2, y: 1.82, w: colW / 2, h: 0.32, fontFace: FIG, fontSize: 10, color: SOFT, align: "right", margin: 0 });
      cs.addShape(pptx.ShapeType.line, { x, y: 2.16, w: colW, h: 0, line: { color: i ? GOLD : INK, width: 1.5 } });
      const page = col.pages[n] ?? [];
      if (!col.list.length && n === 0) cs.addText(`No comments in ${monthText(col.key, true).split(" ")[0]}.`, { x, y: top, w: colW, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
      let y = top;
      page.forEach((c) => {
        const type = COMMENT_TYPES.find((ct) => ct.id === c.type)!;
        const h = Math.min(cardH(c.text), bottom - top);
        cs.addShape(pptx.ShapeType.rect, { x, y, w: colW, h, fill: { color: type.color.slice(1) }, line: { color: "C9BFA8", width: 0.5 } });
        cs.addText(c.text, { x: x + 0.12, y: y + 0.06, w: colW - 0.24, h: h - 0.36, fontFace: BODY, fontSize: 11, color: INK, valign: "top", margin: 0, fit: "shrink" });
        cs.addText(`${c.service} · ${dayText(c.visit, { month: "short", day: "numeric" })}`, { x: x + 0.12, y: y + h - 0.3, w: colW * 0.75, h: 0.24, fontFace: BODY, fontSize: 8.5, color: "4A4436", margin: 0 });
        cs.addText(type.label, { x: x + colW * 0.75, y: y + h - 0.3, w: colW * 0.25 - 0.12, h: 0.24, fontFace: BODY, fontSize: 8.5, color: "4A4436", align: "right", margin: 0 });
        y += h + 0.08;
      });
    });
  }

  await pptx.writeFile({ fileName: `THSC Patient Feedback Monthly Summary ${o.survey} ${o.month}.pptx` });
}
