// Slide decks (.pptx) made in the browser. The slide library loads on the first click, like the PDF one.
import type PptxGenJS from "pptxgenjs";
import { COMMENT_TYPES, dayText, monthText, pctText } from "./feedback";
import type { FeedbackSummary } from "./feedback";
import { logoData } from "./pdf";
import type { Channel, Format, PodcastPlan, Snapshot, Video } from "./podcast";
import { engagementRate, episodeName, formatOf, FORMATS, localDay, PLAN_FORMATS, PLAN_STATUSES, planAlert, planEvents, sumKnown, videoIdOf } from "./podcast";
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

/** A 16:9 deck with the THSC look: a gold top rule, the logo, a footer line and slide numbers. */
async function startDeck(title: string, footer: string) {
  const [{ default: Pptx }, logo] = await Promise.all([import("pptxgenjs"), logoData()]);
  const pptx: PptxGenJS = new Pptx();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "THSC Summary Dashboard";
  // The library writes these file properties without escaping, so they must not contain "&" or "<".
  const plain = (text: string) => text.replace(/&/g, "and").replace(/[<>]/g, "");
  pptx.company = plain("The Heart Specialists Clinic and Diagnostic");
  pptx.title = plain(title);
  pptx.defineSlideMaster({
    title: "THSC",
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: W, h: 0.09, fill: { color: GOLD } } },
      { line: { x: M, y: 7.0, w: W - 2 * M, h: 0, line: { color: LINE, width: 0.75 } } },
      { text: { text: `THE HEART SPECIALISTS CLINIC & DIAGNOSTIC · ${footer}`, options: { x: M, y: 7.05, w: W - 2 * M - 1, h: 0.3, fontFace: BODY, fontSize: 8, color: SOFT } } },
      ...(logo ? [{ image: { data: logo, x: W - M - 0.36, y: 0.32, w: 0.36, h: 0.48 } }] : []),
    ],
    slideNumber: { x: W - M - 0.6, y: 7.05, w: 0.6, h: 0.3, fontFace: BODY, fontSize: 8, color: SOFT, align: "right" },
  });
  const slide = (heading: string, note?: string) => {
    const s = pptx.addSlide({ masterName: "THSC" });
    s.addText(heading, { x: M, y: 0.3, w: W - 2 * M - 0.6, h: 0.6, fontFace: HEAD, fontSize: 26, bold: true, color: INK, margin: 0 });
    if (note) s.addText(note, { x: M, y: 0.9, w: W - 2 * M - 0.6, h: 0.4, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
    return s;
  };
  return { pptx, slide };
}

/** Patient Feedback → Monthly Summary as a slide deck: the rating cards, the By service charts and the comments, as on the page. */
export async function feedbackMonthlySummarySlides(o: MonthlySummaryInput) {
  const curName = monthText(o.month, true), prevName = monthText(o.prevMonth, true);
  const m = curName.split(" ")[0], pm = prevName.split(" ")[0];
  const t = o.cur.totals, p = o.prev?.totals;
  const { pptx, slide } = await startDeck(`Patient Feedback Monthly Summary: ${o.survey}, ${curName}`,
    `Patient Feedback Monthly Summary · ${o.survey}${o.comments.length ? " · CONFIDENTIAL: contains patient comments" : ""}`);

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

// ---------------------------------------------------------------------------------------------
// Podcast Tracker & Scheduler

export type PodcastSlidesInput = { channel: Channel | null; videos: Video[]; history: Snapshot[]; plans: PodcastPlan[]; today: string; fetchedAt: string | null };

/** Podcast Tracker & Scheduler as a slide deck: the tracker's figures, charts and uploads, then the schedule, as on the page. */
export async function podcastSlides(o: PodcastSlidesInput) {
  const nf = new Intl.NumberFormat("en-PH"), compact = new Intl.NumberFormat("en-PH", { notation: "compact", maximumFractionDigits: 1 }), hrs = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 1 });
  const show = (v: number | null | undefined) => (v === null || v === undefined ? "—" : nf.format(Math.round(v)));
  const percent = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(v < 0.1 ? 2 : 1)}%`);
  const date = (iso: string | null, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) => (iso ? new Date(iso).toLocaleDateString("en-PH", opts) : "—");
  const day = (d: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", opts) : "—");
  const time = (t: string) => { if (!t) return ""; const [h, mm] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const length = (s: number | null) => s === null ? "—" : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const clip = (text: string, n: number) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
  const summarize = (list: Video[]) => {
    const views = sumKnown(list.map((v) => v.views)), likes = sumKnown(list.map((v) => v.likes)), comments = sumKnown(list.map((v) => v.comments));
    const watched = list.filter((v) => v.watchHours !== null);
    return { videos: list.length, views, likes, comments, rate: views ? (likes + comments) / views : null, watchHours: watched.length ? sumKnown(watched.map((v) => v.watchHours)) : null, average: list.length ? views / list.length : null };
  };
  const FORMAT_COLOR: Record<Format, string> = { episode: INK, clip: "B8860B" };
  const now = o.fetchedAt ? Date.parse(o.fetchedAt) : Date.now();
  const updated = o.fetchedAt ? `YouTube figures updated ${new Date(o.fetchedAt).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "YouTube figures not loaded";

  const { pptx, slide } = await startDeck("Podcast Tracker and Scheduler", "Podcast Tracker & Scheduler · The Heart Speaks on YouTube");
  const kpiRow = (s: PptxGenJS.Slide, y: number, cards: { label: string; value: string; note: string; accent?: boolean }[]) => {
    const gap = 0.22, cw = (W - 2 * M - gap * (cards.length - 1)) / cards.length;
    cards.forEach((c, i) => {
      const x = M + i * (cw + gap), edge = c.accent ? GOLD : INK;
      s.addShape(pptx.ShapeType.rect, { x, y, w: cw, h: 1.75, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
      s.addShape(pptx.ShapeType.rect, { x, y, w: 0.08, h: 1.75, fill: { color: edge }, line: { color: edge } });
      s.addText(c.label.toUpperCase(), { x: x + 0.28, y: y + 0.2, w: cw - 0.4, h: 0.3, fontFace: BODY, fontSize: 11, color: SOFT, charSpacing: 1, margin: 0 });
      s.addText(c.value, { x: x + 0.28, y: y + 0.55, w: cw - 0.4, h: 0.6, fontFace: FIG, fontSize: 32, bold: true, color: INK, margin: 0 });
      s.addText(c.note, { x: x + 0.28, y: y + 1.15, w: cw - 0.4, h: 0.45, fontFace: BODY, fontSize: 10.5, color: SOFT, valign: "top", margin: 0 });
    });
  };
  const empty = (s: PptxGenJS.Slide, text: string, x: number, y: number, w: number) => s.addText(text, { x, y, w, h: 0.4, fontFace: BODY, fontSize: 13, color: SOFT, margin: 0 });
  const cell = (text: string, extra: PptxGenJS.TableCellProps = {}) => ({ text, options: extra });
  const headRow = (cols: string[], right: number[]) => cols.map((c, i) => cell(c, { bold: true, color: "FFFFFF", fill: { color: INK }, align: right.includes(i) ? "right" : "left" }));
  const tableOpts = (colW: number[], fontSize = 11): PptxGenJS.TableProps => ({ x: M, y: 1.5, w: W - 2 * M, colW, fontFace: BODY, fontSize, color: INK, border: { type: "solid", pt: 0.5, color: LINE }, valign: "middle", margin: [0.05, 0.1, 0.05, 0.1] });

  // 1. The channel and the four main figures (all uploads, all time, as the page opens).
  const channel = o.channel, hasData = o.videos.length > 0 || channel !== null;
  const totals = summarize(o.videos);
  const byFormat = FORMATS.map((f) => ({ ...f, ...summarize(o.videos.filter((v) => formatOf(v) === f.id)) }));
  const last = o.history.at(-1);
  const first = last ? o.history.find((s) => s.date >= localDay(now - 30 * 86_400_000) && s.date !== last.date) : undefined;
  const gain = (field: "subscribers" | "views") => (first && last && first[field] !== null && last[field] !== null ? `${last[field]! - first[field]! >= 0 ? "+" : "−"}${nf.format(Math.abs(last[field]! - first[field]!))} since ${day(first.date, { month: "short", day: "numeric" })}` : null);
  const s1 = slide("Podcast Tracker & Scheduler", `The Heart Speaks on YouTube · ${updated}`);
  s1.addShape(pptx.ShapeType.rect, { x: M, y: 1.5, w: W - 2 * M, h: 1.0, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
  if (channel) {
    s1.addText(channel.name, { x: M + 0.3, y: 1.62, w: W - 2 * M - 2.6, h: 0.45, fontFace: HEAD, fontSize: 18, bold: true, color: INK, margin: 0, hyperlink: channel.url ? { url: channel.url } : undefined });
    s1.addText(`${show(channel.subscribers)} subscribers · ${show(channel.totalViews)} views · ${show(channel.videoCount)} videos`, { x: M + 0.3, y: 2.07, w: W - 2 * M - 2.6, h: 0.3, fontFace: BODY, fontSize: 12, color: SOFT, margin: 0 });
    s1.addText("✓ Connected", { x: W - M - 2.2, y: 1.8, w: 1.9, h: 0.4, fontFace: BODY, fontSize: 12, bold: true, color: GOLD, align: "right", margin: 0 });
  } else empty(s1, "YouTube is not connected: the figures below come from imported exports, if any.", M + 0.3, 1.8, W - 2 * M - 0.6);
  kpiRow(s1, 2.9, [
    { label: "Views", value: hasData ? nf.format(totals.views) : "—", note: hasData ? gain("views") ?? `${nf.format(totals.videos)} uploads · ${totals.average === null ? "—" : compact.format(totals.average)} avg each` : "Connect YouTube to begin" },
    { label: "Full episodes", value: hasData ? nf.format(byFormat[0].videos) : "—", note: byFormat[0].average === null ? "8 minutes or longer" : `${compact.format(byFormat[0].average)} avg views per episode` },
    { label: "Clips & shorts", value: hasData ? nf.format(byFormat[1].videos) : "—", note: byFormat[1].average === null ? "Under 8 minutes" : `${compact.format(byFormat[1].average)} avg views per clip` },
    { label: "Subscribers", value: show(channel?.subscribers), note: gain("subscribers") ?? (channel ? `${show(channel.totalViews)} total channel views` : "Connect YouTube to begin"), accent: true },
  ]);

  // 2. Views per episode: the latest 20 full episodes in publish order.
  const series = o.videos.filter((v) => formatOf(v) === "episode" && v.publishedAt).sort((a, b) => Date.parse(a.publishedAt!) - Date.parse(b.publishedAt!)).slice(-20);
  const s2 = slide("Views per episode", "Each episode in publish order (latest 20), with lifetime views. Newer ones have had less time to collect views.");
  const latest = series.at(-1);
  if (latest) {
    const days = Math.floor((now - Date.parse(latest.publishedAt!)) / 86_400_000);
    const ago = days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
    const avg = sumKnown(series.map((v) => v.views)) / series.length;
    s2.addText([
      { text: `LATEST EPISODE · ${ago.toUpperCase()}`, options: { fontSize: 10, bold: true, color: GOLD, charSpacing: 1, breakLine: true } },
      { text: clip(episodeName(latest.title), 90), options: { fontSize: 13, bold: true, color: INK, breakLine: true, hyperlink: latest.url ? { url: latest.url } : undefined } },
      { text: `${show(latest.views)} views · ${compact.format(avg)} average for these ${series.length}`, options: { fontSize: 10.5, color: SOFT } },
    ], { x: M, y: 1.45, w: 7.5, h: 0.9, fontFace: BODY, fill: { color: "F8ECCB" }, line: { color: "D9A521", width: 0.75 }, margin: [6, 10, 6, 10], valign: "middle" });
  }
  if (series.length) {
    s2.addChart(pptx.ChartType.bar, [{ name: "Views", labels: series.map((v) => date(v.publishedAt, { month: "short", day: "numeric" })), values: series.map((v) => v.views ?? 0) }], {
      x: M, y: 2.5, w: W - 2 * M, h: 4.35, barDir: "col", chartColors: [INK], barGapWidthPct: 40, showLegend: false,
      showValue: true, dataLabelFontSize: 8, dataLabelColor: SOFT, dataLabelFormatCode: "#,##0", dataLabelPosition: "outEnd",
      catAxisLabelFontFace: FIG, catAxisLabelFontSize: 9, catAxisLabelColor: SOFT, catAxisLineColor: LINE,
      valAxisLabelFontFace: FIG, valAxisLabelFontSize: 9, valAxisLabelColor: SOFT, valAxisLineShow: false, valAxisLabelFormatCode: "#,##0", valGridLine: { color: "EEE8DC", size: 0.5 },
    });
  } else empty(s2, "Your episodes will appear here.", M, 2.6, W - 2 * M);

  // 3. Episodes vs clips.
  const s3 = slide("Episodes vs clips", "Published all time.");
  const all = summarize(o.videos);
  const fmtRows = [...byFormat.map((f) => ({ ...f, name: f.label.toUpperCase(), color: FORMAT_COLOR[f.id] as string | null })), { ...all, name: "ALL UPLOADS", description: "Every upload", color: null }];
  s3.addTable([
    headRow(["Format", "Includes", "Uploads", "Views", "Avg views", "Likes", "Comments", "Engagement", "Watch time (h)", "Share of views"], [2, 3, 4, 5, 6, 7, 8, 9]),
    ...fmtRows.map((r) => {
      const total = !r.color, base: PptxGenJS.TableCellProps = { bold: total, fill: { color: total ? "F8F5EF" : "FFFFFF" } };
      return [
        { text: r.color ? [{ text: "■ ", options: { color: r.color } }, { text: r.name }] : r.name, options: base },
        cell(r.description, { ...base, color: SOFT }),
        ...[hasData ? nf.format(r.videos) : "—", r.videos ? nf.format(r.views) : "—", show(r.average), r.videos ? nf.format(r.likes) : "—", r.videos ? nf.format(r.comments) : "—", percent(r.rate), r.watchHours === null ? "—" : hrs.format(r.watchHours), r.videos && all.views ? `${((r.views / all.views) * 100).toFixed(1)}%` : "—"]
          .map((t) => cell(t, { ...base, align: "right", fontFace: FIG })),
      ];
    }),
  ], { ...tableOpts([1.9, 1.6, 0.95, 1.1, 1.1, 0.9, 1.15, 1.35, 1.15, 1.03], 11.5), rowH: 0.55 });

  // 4. Views by publish month, and the top videos.
  const s4 = slide("Views by publish month · Top videos");
  const pw = (W - 2 * M - 0.3) / 2;
  [0, 1].forEach((i) => s4.addShape(pptx.ShapeType.rect, { x: M + i * (pw + 0.3), y: 1.1, w: pw, h: 5.75, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } }));
  s4.addText("Views by publish month", { x: M + 0.25, y: 1.25, w: pw - 0.5, h: 0.4, fontFace: HEAD, fontSize: 16, bold: true, color: INK, margin: 0 });
  s4.addText("Lifetime views of what was published each month, latest 12 months.", { x: M + 0.25, y: 1.65, w: pw - 0.5, h: 0.3, fontFace: BODY, fontSize: 10, color: SOFT, margin: 0 });
  const dated = o.videos.filter((v) => v.publishedAt);
  if (dated.length) {
    const newest = new Date(Math.max(...dated.map((v) => Date.parse(v.publishedAt!))));
    let buckets = Array.from({ length: 12 }, (_, i) => { const d = new Date(newest.getFullYear(), newest.getMonth() - 11 + i, 1); return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("en-PH", { month: "short", year: "2-digit" }), episode: 0, clip: 0 }; });
    dated.forEach((v) => { const d = new Date(v.publishedAt!); const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`); if (b) b[formatOf(v)] += v.views ?? 0; });
    const firstUsed = buckets.findIndex((b) => b.episode || b.clip);
    buckets = firstUsed < 0 ? [] : buckets.slice(firstUsed);
    if (buckets.length) s4.addChart(pptx.ChartType.bar, FORMATS.map((f) => ({ name: f.label, labels: buckets.map((b) => b.label), values: buckets.map((b) => b[f.id]) })), {
      x: M + 0.1, y: 2.05, w: pw - 0.2, h: 4.7, barDir: "col", barGrouping: "stacked", chartColors: FORMATS.map((f) => FORMAT_COLOR[f.id]), barGapWidthPct: 45,
      showLegend: true, legendPos: "b", legendFontFace: BODY, legendFontSize: 10, legendColor: SOFT,
      catAxisLabelFontFace: FIG, catAxisLabelFontSize: 9, catAxisLabelColor: SOFT, catAxisLineColor: LINE,
      valAxisLabelFontFace: FIG, valAxisLabelFontSize: 9, valAxisLabelColor: SOFT, valAxisLineShow: false, valAxisLabelFormatCode: "#,##0", valGridLine: { color: "EEE8DC", size: 0.5 },
    });
  } else empty(s4, "Monthly views will appear here.", M + 0.25, 2.2, pw - 0.5);
  const tx = M + pw + 0.3;
  s4.addText("Top videos", { x: tx + 0.25, y: 1.25, w: pw - 0.5, h: 0.4, fontFace: HEAD, fontSize: 16, bold: true, color: INK, margin: 0 });
  s4.addText("Most viewed uploads published all time.", { x: tx + 0.25, y: 1.65, w: pw - 0.5, h: 0.3, fontFace: BODY, fontSize: 10, color: SOFT, margin: 0 });
  const top = [...o.videos].filter((v) => v.views).sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 8);
  if (top.length) {
    // Ranked bars drawn as shapes, like the page: name and format above, a gold bar, the views at the end.
    const maxViews = top[0].views ?? 1, rowH = 4.7 / 8, barW = pw - 1.9;
    top.forEach((v, i) => {
      const y = 2.1 + i * rowH;
      s4.addText([{ text: `${i + 1}. ${clip(episodeName(v.title), 58)}`, options: { color: INK } }, { text: `  ${FORMATS.find((f) => f.id === formatOf(v))!.short}`, options: { color: SOFT, fontSize: 8.5 } }], { x: tx + 0.25, y, w: pw - 0.5, h: 0.25, fontFace: BODY, fontSize: 10, margin: 0, hyperlink: v.url ? { url: v.url } : undefined });
      s4.addShape(pptx.ShapeType.rect, { x: tx + 0.25, y: y + 0.28, w: barW, h: 0.16, fill: { color: "F3EEE4" }, line: { color: "F3EEE4" } });
      s4.addShape(pptx.ShapeType.rect, { x: tx + 0.25, y: y + 0.28, w: Math.max(0.03, barW * ((v.views ?? 0) / maxViews)), h: 0.16, fill: { color: "B8860B" }, line: { color: "B8860B" } });
      s4.addText(`${nf.format(v.views ?? 0)} views`, { x: tx + 0.25 + barW + 0.1, y: y + 0.22, w: 1.4, h: 0.26, fontFace: FIG, fontSize: 9, color: SOFT, margin: 0 });
    });
  } else empty(s4, "Your most viewed uploads will appear here.", tx + 0.25, 2.2, pw - 0.5);

  // 5. Growth: total channel views and subscribers over time (the page's two views of this chart).
  const s5 = slide("Channel views and subscribers over time", "One reading a day, saved whenever the Podcast tab is opened.");
  (["views", "subscribers"] as const).forEach((metric, i) => {
    const x = M + i * (pw + 0.3);
    s5.addShape(pptx.ShapeType.rect, { x, y: 1.5, w: pw, h: 5.35, fill: { color: "FFFFFF" }, line: { color: LINE, width: 0.75 } });
    s5.addText(metric === "views" ? "Total channel views" : "Subscribers", { x: x + 0.25, y: 1.65, w: pw - 0.5, h: 0.4, fontFace: HEAD, fontSize: 16, bold: true, color: INK, margin: 0 });
    const points = o.history.filter((s) => s[metric] !== null);
    if (points.length >= 2) {
      s5.addChart(pptx.ChartType.line, [{ name: metric === "views" ? "Views" : "Subscribers", labels: points.map((s) => day(s.date, { month: "short", day: "numeric" })), values: points.map((s) => s[metric]!) }], {
        x: x + 0.1, y: 2.1, w: pw - 0.2, h: 4.65, chartColors: ["B8860B"], lineSize: 2, lineDataSymbol: points.length <= 31 ? "circle" : "none", lineDataSymbolSize: 6, showLegend: false,
        catAxisLabelFontFace: FIG, catAxisLabelFontSize: 9, catAxisLabelColor: SOFT, catAxisLineColor: LINE,
        valAxisLabelFontFace: FIG, valAxisLabelFontSize: 9, valAxisLabelColor: SOFT, valAxisLineShow: false, valAxisLabelFormatCode: "#,##0", valGridLine: { color: "EEE8DC", size: 0.5 },
      });
    } else empty(s5, "The line appears once the tab has been opened on two different days.", x + 0.25, 2.3, pw - 0.5);
  });

  // 6+. All uploads, newest first, continued on as many slides as they need.
  const uploads = [...o.videos].sort((a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0));
  const perUploads = 11;
  for (let k = 0; k === 0 || k < uploads.length; k += perUploads) {
    const s = slide(`All uploads${k ? " (continued)" : ""}`, hasData ? `${nf.format(uploads.length)} uploads · Episodes and clips · All time · newest first` : "Uploads will appear once YouTube is connected.");
    if (!uploads.length) break;
    s.addTable([
      headRow(["Video", "Published", "Length", "Views", "Likes", "Comments", "Watch (h)", "Engagement"], [2, 3, 4, 5, 6, 7]),
      ...uploads.slice(k, k + perUploads).map((v, j) => {
        const fill = { color: j % 2 ? "FFFFFF" : "F8F5EF" }, kind = formatOf(v);
        return [
          { text: [{ text: clip(v.title, 62), options: { breakLine: true, hyperlink: v.url ? { url: v.url } : undefined } }, { text: `■ ${FORMATS.find((f) => f.id === kind)!.short}`, options: { fontSize: 8.5, color: kind === "episode" ? INK : "B8860B" } }], options: { fill } },
          cell(date(v.publishedAt), { fill }),
          ...[length(v.durationSec), show(v.views), show(v.likes), show(v.comments), v.watchHours === null ? "—" : hrs.format(v.watchHours), percent(engagementRate(v))].map((t) => cell(t, { fill, align: "right", fontFace: FIG })),
        ];
      }),
    ], { ...tableOpts([5.0, 1.35, 0.8, 0.95, 0.8, 1.0, 1.0, 1.33], 10) });
  }

  // Scheduler: the four figures, this month's calendar and the schedule of what isn't published yet.
  const today = o.today || localDay(Date.now());
  const in30 = localDay(new Date(`${today}T00:00:00`).getTime() + 30 * 86_400_000);
  const events = planEvents(o.plans);
  const upcoming = (kind: "record" | "publish") => events.filter((e) => e.kind === kind && e.date >= today && e.date <= in30 && (kind === "publish" ? e.plan.status !== "published" : e.plan.status === "idea" || e.plan.status === "scheduled")).length;
  const late = o.plans.filter((p) => planAlert(p, today));
  const sch = slide("Scheduler", `Recording and publishing schedule as of ${day(today)}`);
  kpiRow(sch, 1.6, [
    { label: "Recordings · next 30 days", value: nf.format(upcoming("record")), note: "Ideas and scheduled episodes with a recording date" },
    { label: "To publish · next 30 days", value: nf.format(upcoming("publish")), note: "Planned YouTube publish dates" },
    { label: "In production", value: nf.format(o.plans.filter((p) => p.status === "recorded" || p.status === "editing").length), note: "Recorded or being edited" },
    { label: "Needs attention", value: nf.format(late.length), note: late.length ? "Recording or publish date has passed" : "Everything is on schedule", accent: true },
  ]);

  // The calendar for this month, Sunday first.
  const t0 = new Date(`${today}T00:00:00`), firstDay = new Date(t0.getFullYear(), t0.getMonth(), 1);
  const startDay = new Date(t0.getFullYear(), t0.getMonth(), 1 - firstDay.getDay());
  const weeks = Math.ceil((firstDay.getDay() + new Date(t0.getFullYear(), t0.getMonth() + 1, 0).getDate()) / 7);
  const cal = slide(`Calendar: ${firstDay.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}`, "Recording days (REC) and YouTube publish dates (►).");
  const cw = (W - 2 * M) / 7, calTop = 1.75, ch = (6.85 - calTop - 0.3) / weeks;
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((w, i) => cal.addText(w.toUpperCase(), { x: M + i * cw, y: 1.42, w: cw, h: 0.3, fontFace: BODY, fontSize: 9, bold: true, color: SOFT, align: "center", charSpacing: 1, margin: 0 }));
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i), key = localDay(d.getTime()), inMonth = d.getMonth() === t0.getMonth();
    const x = M + (i % 7) * cw, y = calTop + Math.floor(i / 7) * ch;
    cal.addShape(pptx.ShapeType.rect, { x, y, w: cw, h: ch, fill: { color: inMonth ? "FFFFFF" : "F8F5EF" }, line: { color: key === today ? GOLD : LINE, width: key === today ? 2 : 0.5 } });
    cal.addText(String(d.getDate()), { x: x + 0.06, y: y + 0.04, w: 0.5, h: 0.22, fontFace: FIG, fontSize: 9, bold: key === today, color: inMonth ? INK : "B5AC9A", margin: 0 });
    const list = events.filter((e) => e.date === key);
    const room = Math.max(1, Math.floor((ch - 0.3) / 0.22));
    list.slice(0, room).forEach((e, j) => {
      const rec = e.kind === "record", done = e.plan.status === "published";
      const label = `${rec ? "REC" : "►"} ${e.time ? `${time(e.time)} ` : ""}${e.plan.title || "Untitled"}`;
      if (j === room - 1 && list.length > room) { cal.addText(`+${list.length - room + 1} more`, { x: x + 0.05, y: y + 0.28 + j * 0.22, w: cw - 0.1, h: 0.2, fontFace: BODY, fontSize: 7.5, color: SOFT, margin: 0 }); return; }
      cal.addText(clip(label, 30), { x: x + 0.05, y: y + 0.28 + j * 0.22, w: cw - 0.1, h: 0.2, fontFace: BODY, fontSize: 7.5, color: rec ? INK : "F6F1E7", fill: { color: rec ? (done ? "FBF4E2" : "F8ECCB") : (done ? "77736B" : INK) }, margin: [0, 3, 0, 3] });
    });
  }

  // The schedule: every upload not yet published, by publish date, continued on as many slides as needed.
  const sortKey = (p: PodcastPlan) => p.publishDate || p.recordDate || "9999";
  const open = o.plans.filter((p) => p.status !== "published").sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a.title.localeCompare(b.title));
  const byId = new Map(o.videos.map((v) => [v.id, v]));
  const status = (id: string) => PLAN_STATUSES.find((s) => s.id === id)!;
  const STATUS_COLOR: Record<string, string> = { idea: "E6D6BF", scheduled: "EDC449", recorded: "A07E5A", editing: "B8860B", published: INK };
  const perPlans = 9;
  for (let k = 0; k === 0 || k < open.length; k += perPlans) {
    const s = slide(`Schedule${k ? " (continued)" : ""}`, `Not yet published · ${nf.format(open.length)} planned upload${open.length === 1 ? "" : "s"}, by publish date.`);
    if (!open.length) { empty(s, o.plans.length ? "Everything on the schedule is published." : "Nothing scheduled yet.", M, 1.6, W - 2 * M); break; }
    s.addTable([
      headRow(["Title", "Status", "Recording", "Publish on YouTube", "Guest", "Views"], [5]),
      ...open.slice(k, k + perPlans).map((p, j) => {
        const fill = { color: j % 2 ? "FFFFFF" : "F8F5EF" }, alert = planAlert(p, today), v = byId.get(videoIdOf(p.youtubeUrl));
        const sub = (text: string) => ({ text, options: { fontSize: 8.5, color: SOFT } });
        return [
          { text: [{ text: p.title || "Untitled", options: { bold: true, breakLine: true } }, sub(`${PLAN_FORMATS.find((f) => f.id === p.format)?.label ?? p.format}${p.host ? ` · Host: ${p.host}` : ""}`)], options: { fill } },
          { text: [{ text: "▌", options: { color: STATUS_COLOR[p.status] } }, { text: status(p.status).label, options: { bold: true, breakLine: Boolean(alert) } }, ...(alert ? [{ text: alert, options: { fontSize: 8.5, bold: true, color: INK, highlight: "D9A521" } }] : [])], options: { fill } },
          { text: [{ text: p.recordDate ? `${day(p.recordDate)}${p.recordTime ? ` · ${time(p.recordTime)}` : ""}` : "—", options: { breakLine: Boolean(p.location) } }, ...(p.location ? [sub(p.location)] : [])], options: { fill } },
          cell(p.publishDate ? `${day(p.publishDate)}${p.publishTime ? ` · ${time(p.publishTime)}` : ""}` : "—", { fill }),
          cell(p.guest || "—", { fill }),
          cell(v ? show(v.views) : p.youtubeUrl ? "Open" : "—", { fill, align: "right", fontFace: FIG, hyperlink: v?.url || p.youtubeUrl ? { url: v?.url || p.youtubeUrl } : undefined }),
        ];
      }),
    ], { ...tableOpts([3.9, 1.75, 2.1, 2.1, 1.6, 0.78], 10.5) });
  }

  await pptx.writeFile({ fileName: `THSC Podcast Tracker and Scheduler ${localDay(Date.now())}.pptx` });
}
