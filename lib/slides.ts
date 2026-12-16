// Slide decks (.pptx) made in the browser. The slide library loads on the first click, like the PDF one.
import type PptxGenJS from "pptxgenjs";
import { COMMENT_TYPES, dayText, monthText, pctText } from "./feedback";
import type { FeedbackSummary } from "./feedback";
import { logoData } from "./pdf";
import type { MonthlySummaryInput } from "./reports";

// The dashboard's colours, without "#" as the slide library wants them.
const INK = "1B1915", SOFT = "6B6252", GOLD = "A87B10", LINE = "E6DED0", TINT = "F8F5EF", UP = "2E7D32", DOWN = "C62828";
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

/** Patient Feedback → Monthly Summary as a slide deck: one month next to the month before, as on the page. */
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

  // 1. Title.
  const cover = pptx.addSlide();
  cover.background = { color: "FFFFFF" };
  cover.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: GOLD }, line: { color: GOLD } });
  if (logo) cover.addImage({ data: logo, x: 1.1, y: 1.45, w: 0.9, h: 1.2 });
  cover.addText("THE HEART SPECIALISTS CLINIC & DIAGNOSTIC", { x: 1.1, y: 2.85, w: 11, h: 0.4, fontFace: BODY, fontSize: 13, bold: true, color: GOLD, charSpacing: 2, margin: 0 });
  cover.addText("Patient Feedback Monthly Summary", { x: 1.1, y: 3.3, w: 11.8, h: 0.85, fontFace: HEAD, fontSize: 38, bold: true, color: INK, margin: 0 });
  cover.addText(`${o.survey} · ${curName} compared with ${prevName}`, { x: 1.1, y: 4.3, w: 11.5, h: 0.5, fontFace: BODY, fontSize: 20, color: INK, margin: 0 });
  cover.addShape(pptx.ShapeType.line, { x: 1.1, y: 5.1, w: 3, h: 0, line: { color: INK, width: 1.5 } });
  cover.addText(`Prepared ${new Date().toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" })} from the THSC Summary Dashboard`, { x: 1.1, y: 5.25, w: 11, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
  if (confidential) cover.addText("CONFIDENTIAL: contains patient comments (Data Privacy Act of 2012)", { x: 1.1, y: 6.6, w: 11, h: 0.35, fontFace: BODY, fontSize: 10, color: SOFT, margin: 0 });

  // 2. The main figures, each with the change from the month before.
  const change = (cur: number | null, prev: number | null | undefined, percent: boolean) => {
    if (cur === null || prev === null || prev === undefined) return { text: `No ${pm} figures to compare`, color: SOFT };
    const d = percent ? (cur - prev) * 100 : cur - prev;
    if (Math.abs(d) < (percent ? 0.05 : 0.5)) return { text: `Same as ${pm}`, color: SOFT };
    return { text: `${d > 0 ? "▲" : "▼"} ${percent ? `${Math.abs(d).toFixed(1)} pts` : count(Math.abs(d))} vs ${pm} (${percent ? pctText(prev, 1) : count(prev)})`, color: d > 0 ? UP : DOWN };
  };
  const glance = slide(`${curName} at a glance`, `${o.survey}, compared with ${prevName}`);
  const cards = [
    { label: "RESPONSES", value: count(t.responses), change: change(t.responses, p?.responses, false), edge: INK },
    { label: "SATISFIED", value: pctText(t.csat, 1), change: change(t.csat, p?.csat, true), edge: GOLD },
    { label: "VERY SATISFIED", value: pctText(t.verySatisfied, 1), change: change(t.verySatisfied, p?.verySatisfied, true), edge: INK },
    { label: "RECOMMENDATION RATE", value: pctText(t.recommend, 1), change: change(t.recommend, p?.recommend, true), edge: GOLD },
    { label: "COMMENTS", value: count(o.cur.comments.length), change: { text: `${pm}: ${count(o.prev?.comments.length ?? 0)}`, color: SOFT }, edge: "E8C872" },
  ];
  const gap = 0.2, cw = (W - 2 * M - gap * 4) / 5;
  cards.forEach((c, i) => {
    const x = M + i * (cw + gap), y = 1.55;
    glance.addShape(pptx.ShapeType.rect, { x, y, w: cw, h: 1.75, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
    glance.addShape(pptx.ShapeType.rect, { x, y, w: 0.07, h: 1.75, fill: { color: c.edge }, line: { color: c.edge } });
    glance.addText(c.label, { x: x + 0.22, y: y + 0.18, w: cw - 0.3, h: 0.3, fontFace: BODY, fontSize: 10, color: SOFT, charSpacing: 1, margin: 0 });
    glance.addText(c.value, { x: x + 0.22, y: y + 0.5, w: cw - 0.3, h: 0.6, fontFace: FIG, fontSize: 30, bold: true, color: INK, margin: 0 });
    glance.addText(c.change.text, { x: x + 0.22, y: y + 1.15, w: cw - 0.3, h: 0.45, fontFace: BODY, fontSize: 10, bold: c.change.color !== SOFT, color: c.change.color, margin: 0, valign: "top" });
  });
  // Plain statements read straight from the figures: which services rose and fell the most.
  const moves = o.services.map((name) => {
    const c = o.cur.services.find((x) => x.section.name === name), pv = o.prev?.services.find((x) => x.section.name === name);
    return { name, c, pv, d: c?.csat != null && pv?.csat != null ? (c.csat - pv.csat) * 100 : null };
  });
  const known = moves.filter((x) => x.d !== null).sort((a, b) => b.d! - a.d!);
  const points: string[] = [];
  if (t.csat !== null) points.push(`${pctText(t.csat, 1)} of ratings were Very Satisfied or Satisfied across ${count(t.responses)} response${t.responses === 1 ? "" : "s"}.`);
  const best = known[0], worst = known.at(-1);
  if (best && best.d! >= 0.5) points.push(`Biggest rise: ${best.name}, up ${best.d!.toFixed(0)} pts to ${pctText(best.c!.csat)} (${count(best.c!.responses)} responses).`);
  if (worst && worst.d! <= -0.5) points.push(`Biggest drop: ${worst.name}, down ${Math.abs(worst.d!).toFixed(0)} pts to ${pctText(worst.c!.csat)} (${count(worst.c!.responses)} responses).`);
  const fresh = moves.filter((x) => x.c && !x.pv).map((x) => x.name);
  if (fresh.length && o.prev) points.push(`New this month (no ${pm} responses): ${fresh.join(", ")}.`);
  const small = moves.filter((x) => x.c && x.c.responses < 5).map((x) => x.name);
  if (small.length) points.push(`Few responses (under 5) for ${small.join(", ")}: one answer can swing the percentage a lot.`);
  const typed = (month: string) => COMMENT_TYPES.map((ct) => ({ ct, n: o.comments.filter((c) => c.month === month && c.type === ct.id).length })).filter((x) => x.n);
  const curTypes = typed(o.month);
  if (curTypes.length) points.push(`Comments in ${m}: ${curTypes.map((x) => `${x.n} ${x.ct.label.toLowerCase()}`).join(", ")}.`);
  glance.addText("KEY POINTS", { x: M, y: 3.65, w: 6, h: 0.35, fontFace: BODY, fontSize: 11, bold: true, color: GOLD, charSpacing: 1, margin: 0 });
  glance.addText(points.map((text) => ({ text, options: { bullet: { indent: 18 }, paraSpaceAfter: 8 } })), { x: M, y: 4.05, w: W - 2 * M, h: 2.8, fontFace: BODY, fontSize: 15, color: INK, valign: "top", margin: 0 });
  glance.addNotes(points.join("\n"));

  // 3. Each service's ratings in both months, as the page's two charts. Real charts, so they can be edited in PowerPoint.
  const chartRows = (a: FeedbackSummary) => [
    ...(o.services.length > 1 ? [{ name: "All services", counts: sumCounts(a.services), sub: `${pctText(a.totals.csat)} · ${count(a.totals.responses)}` }] : []),
    ...o.services.map((name) => a.services.find((x) => x.section.name === name)).filter((x): x is Service => Boolean(x))
      .map((x) => ({ name: x.section.name, counts: sumCounts([x]), sub: `${pctText(x.csat)} · ${count(x.responses)}` })),
  ];
  const by = slide(`By service: ${pm} vs ${m}`, "Ratings from Very Satisfied (bottom) to Very Dissatisfied (top), N/A left out. Under each column: % satisfied and responses.");
  const panelW = (W - 2 * M - 0.3) / 2;
  [{ key: o.prevMonth, a: o.prev }, { key: o.month, a: o.cur as FeedbackSummary | null }].forEach(({ key, a }, i) => {
    const x = M + i * (panelW + 0.3), y = 1.45, h = 5.4;
    by.addShape(pptx.ShapeType.rect, { x, y, w: panelW, h, fill: { color: i ? "FFFDF7" : "FFFFFF" }, line: { color: i ? GOLD : LINE, width: i ? 1.5 : 0.75 } });
    by.addText(`${monthText(key, true).toUpperCase()}${a ? ` = ${count(a.totals.responses)} RESPONSES` : ""}`, { x: x + 0.2, y: y + 0.12, w: panelW - 0.4, h: 0.4, fontFace: BODY, fontSize: 13, bold: true, color: INK, margin: 0 });
    const rows = a ? chartRows(a) : [];
    if (!rows.length) { by.addText(`No ratings in ${monthText(key, true)}.`, { x: x + 0.2, y: y + 0.7, w: panelW - 0.4, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 }); return; }
    by.addChart(pptx.ChartType.bar, [5, 4, 3, 2, 1].map((pt) => ({ name: o.labels[pt] ?? String(pt), labels: rows.map((r) => `${r.name}\n${r.sub}`), values: rows.map((r) => r.counts[pt] || 0) })), {
      x: x + 0.1, y: y + 0.55, w: panelW - 0.2, h: h - 0.65,
      barDir: "col", barGrouping: "stacked", barGapWidthPct: 55,
      chartColors: [5, 4, 3, 2, 1].map((pt) => POINT_COLOR[pt]),
      showLegend: true, legendPos: "b", legendFontFace: BODY, legendFontSize: 9, legendColor: SOFT,
      catAxisLabelFontFace: BODY, catAxisLabelFontSize: 8, catAxisLabelColor: INK, catAxisLineShow: true, catAxisLineColor: LINE,
      valAxisLabelFontFace: BODY, valAxisLabelFontSize: 8, valAxisLabelColor: SOFT, valAxisLineShow: false,
      valGridLine: { color: "EEE8DC", size: 0.5 }, valAxisTitle: "Answers", showValAxisTitle: true, valAxisTitleFontSize: 9, valAxisTitleColor: SOFT,
    });
  });
  by.addNotes(chartRows(o.cur).map((r) => `${r.name}: ${r.sub.replace(" · ", " satisfied, ")} responses`).join("\n"));

  // 4. What changed, service by service.
  const wc = slide("What changed", "% satisfied (Very Satisfied or Satisfied) · responses, for each service. Few responses can swing a percentage a lot.");
  const head = ["Service", pm, m, "Change"].map((text, i) => ({ text, options: { bold: true, color: "FFFFFF", fill: { color: INK }, align: (i ? "right" : "left") as "right" | "left" } }));
  const body = moves.map(({ name, c, pv, d }, k) => {
    const fill = { color: k % 2 ? "FFFFFF" : TINT };
    const ch = d === null ? (c && !pv ? "new" : "—") : Math.abs(d) < 0.5 ? "same" : `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(0)} pts`;
    return [
      { text: name, options: { fill } },
      { text: pv ? `${pctText(pv.csat)} · ${count(pv.responses)}` : "—", options: { fill, align: "right" as const } },
      { text: c ? `${pctText(c.csat)} · ${count(c.responses)}` : "—", options: { fill, align: "right" as const, bold: true } },
      { text: ch, options: { fill, align: "right" as const, bold: d !== null && Math.abs(d) >= 0.5, color: d === null || Math.abs(d) < 0.5 ? SOFT : d > 0 ? UP : DOWN } },
    ];
  });
  const rowH = Math.min(0.5, 5.2 / (body.length + 1));
  wc.addTable([head, ...body], { x: M, y: 1.5, w: W - 2 * M, colW: [5.73, 2.25, 2.25, 2], rowH, fontFace: BODY, fontSize: body.length > 10 ? 12 : 14, color: INK, border: { type: "solid", pt: 0.5, color: LINE }, valign: "middle", margin: [0.05, 0.15, 0.05, 0.15] }); // table margins are in inches
  wc.addNotes(moves.map(({ name, c, pv }) => `${name}: ${pm} ${pv ? pctText(pv.csat) : "—"}, ${m} ${c ? pctText(c.csat) : "—"}`).join("\n"));

  // 5+. Every comment of both months side by side as coloured cards, continued on as many slides as they need.
  const colW = (W - 2 * M - 0.3) / 2, top = 1.85, bottom = 6.85;
  const perLine = Math.floor(colW * 13.5); // about how many characters fit on one line at 11 pt
  const cardH = (text: string) => 0.42 + 0.2 * text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const columns = [o.prevMonth, o.month].map((key) => {
    const list = o.comments.filter((c) => c.month === key);
    const pages: (typeof list)[] = [[]];
    let used = 0;
    list.forEach((c) => {
      const h = Math.min(cardH(c.text), bottom - top);
      if (used + h > bottom - top && pages.at(-1)!.length) { pages.push([]); used = 0; }
      pages.at(-1)!.push(c); used += h + 0.1;
    });
    return { key, list, pages };
  });
  const slides = Math.max(...columns.map((c) => c.pages.length));
  for (let n = 0; n < slides; n++) {
    const cs = slide(`Comments: ${pm} vs ${m}${n ? " (continued)" : ""}`);
    let lx = M;
    COMMENT_TYPES.forEach((ct) => {
      const w = 0.25 + ct.label.length * 0.1;
      cs.addText(ct.label.toUpperCase(), { x: lx, y: 0.98, w, h: 0.3, fontFace: BODY, fontSize: 9, bold: true, color: INK, align: "center", fill: { color: ct.color.slice(1) }, margin: 0 });
      lx += w + 0.12;
    });
    columns.forEach((col, i) => {
      const x = M + i * (colW + 0.3);
      cs.addText([{ text: monthText(col.key, true).split(" ")[0].toUpperCase(), options: { bold: true, color: INK, fontSize: 14 } }, { text: `  ${monthText(col.key, true).split(" ")[1]} · ${col.list.length} comment${col.list.length === 1 ? "" : "s"}`, options: { color: SOFT, fontSize: 10 } }],
        { x, y: 1.4, w: colW, h: 0.35, fontFace: BODY, margin: 0 });
      cs.addShape(pptx.ShapeType.line, { x, y: 1.78, w: colW, h: 0, line: { color: i ? GOLD : INK, width: 1.5 } });
      const page = col.pages[n] ?? [];
      if (!col.list.length && n === 0) cs.addText(`No comments in ${monthText(col.key, true)}.`, { x, y: top, w: colW, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
      let y = top;
      page.forEach((c) => {
        const type = COMMENT_TYPES.find((ct) => ct.id === c.type)!;
        const h = Math.min(cardH(c.text), bottom - top);
        cs.addText([
          { text: c.text, options: { fontSize: 11, color: INK, breakLine: true } },
          { text: `${c.service} · ${dayText(c.visit, { month: "short", day: "numeric" })} · ${type.label}`, options: { fontSize: 8.5, color: "4A4436" } },
        ], { x, y, w: colW, h, fontFace: BODY, fill: { color: type.color.slice(1) }, valign: "top", margin: [6, 9, 6, 9], fit: "shrink" });
        y += h + 0.1;
      });
    });
  }

  await pptx.writeFile({ fileName: `THSC Patient Feedback Monthly Summary ${o.survey} ${o.month}.pptx` });
}
