// The admin revenue analysis: payments from payment-service's /admin/revenue/facts, filtered,
// grouped and measured in any combination the dashboard offers. Pure functions, so every
// combination is cheap to recompute in the browser and easy to test.

export interface RevenueFact {
  id: string;
  at: string;
  type: string;
  currency: string;
  status: string;
  amountCents: number;
  feeCents: number;
  helperCents: number;
  payerId: string;
  helperId: string | null;
  payoutStatus: string | null;
}

export type Dimension = "day" | "week" | "month" | "weekday" | "hour" | "type" | "status" | "currency" | "payoutStatus" | "helper" | "payer";
export type Measure = "gross" | "fee" | "helper" | "count" | "avgTicket" | "credits" | "refunded";

export const TIME_DIMENSIONS: readonly Dimension[] = ["day", "week", "month"];

export interface MeasureInfo {
  label: string;
  // money measures are paise and shown in rupees; the rest are plain numbers
  money: boolean;
}

export const MEASURES: Record<Measure, MeasureInfo> = {
  gross: { label: "Gross volume", money: true },
  fee: { label: "Platform fees", money: true },
  helper: { label: "Paid to helpers", money: true },
  count: { label: "Transactions", money: false },
  avgTicket: { label: "Average ticket", money: true },
  credits: { label: "Credits used", money: false },
  refunded: { label: "Refunded", money: true },
};

export const DIMENSIONS: Record<Dimension, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  weekday: "Weekday",
  hour: "Hour of day",
  type: "Product",
  status: "Payment status",
  currency: "Paid with",
  payoutStatus: "Payout status",
  helper: "Helper",
  payer: "Payer",
};

export interface Filters {
  types: string[];
  statuses: string[];
  currencies: string[];
  payoutStatuses: string[];
  // rupees, inclusive; money payments only
  minRupees?: number | null;
  maxRupees?: number | null;
}

export const NO_FILTERS: Filters = { types: [], statuses: [], currencies: [], payoutStatuses: [] };

// an empty list means "any"
const allows = (list: string[], value: string) => list.length === 0 || list.includes(value);

export function applyFilters(facts: readonly RevenueFact[], f: Filters): RevenueFact[] {
  return facts.filter((r) => {
    if (!allows(f.types, r.type) || !allows(f.statuses, r.status) || !allows(f.currencies, r.currency)) return false;
    if (!allows(f.payoutStatuses, r.payoutStatus ?? "none")) return false;
    if (r.currency === "INR") {
      if (f.minRupees != null && r.amountCents < f.minRupees * 100) return false;
      if (f.maxRupees != null && r.amountCents > f.maxRupees * 100) return false;
    }
    return true;
  });
}

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// the Monday of the date's week, as a day key
function weekStart(d: Date): string {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return localDay(monday);
}

// the bucket a payment falls in; time buckets are in the viewer's time zone and sort as text
export function bucketOf(r: RevenueFact, dim: Dimension): string {
  const d = new Date(r.at);
  switch (dim) {
    case "day":
      return localDay(d);
    case "week":
      return weekStart(d);
    case "month":
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    case "weekday":
      // Monday first
      return String((d.getDay() + 6) % 7);
    case "hour":
      return pad(d.getHours());
    case "type":
      return r.type;
    case "status":
      return r.status;
    case "currency":
      return r.currency;
    case "payoutStatus":
      return r.payoutStatus ?? "none";
    case "helper":
      return r.helperId ?? "none";
    case "payer":
      return r.payerId;
  }
}

// Money measures count INR payments that went through (completed), so refunds and failures
// don't inflate revenue; "refunded" and "credits" are their own measures. Count counts every
// payment the filters let through.
export function measure(rows: readonly RevenueFact[], m: Measure): number {
  const paid = rows.filter((r) => r.currency === "INR" && r.status === "completed");
  switch (m) {
    case "gross":
      return paid.reduce((s, r) => s + r.amountCents, 0);
    case "fee":
      return paid.reduce((s, r) => s + r.feeCents, 0);
    case "helper":
      return paid.reduce((s, r) => s + r.helperCents, 0);
    case "count":
      return rows.length;
    case "avgTicket":
      return paid.length === 0 ? 0 : Math.round(paid.reduce((s, r) => s + r.amountCents, 0) / paid.length);
    case "credits":
      return rows.filter((r) => r.currency === "CREDITS" && r.status === "completed").reduce((s, r) => s + r.amountCents, 0);
    case "refunded":
      return rows.filter((r) => r.currency === "INR" && r.status === "refunded").reduce((s, r) => s + r.amountCents, 0);
  }
}

const DAY_MS = 86_400_000;

// every bucket between the first and last, so a time chart shows quiet days as zero instead of
// joining the points around them
export function timeBuckets(dim: Dimension, from: string, to: string): string[] {
  const out: string[] = [];
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return out;
  if (dim === "month") {
    for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    }
    return out;
  }
  const step = dim === "week" ? 7 : 1;
  const first = dim === "week" ? new Date(`${weekStart(start)}T00:00:00`) : start;
  for (let d = first; d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step)) out.push(localDay(d));
  return out;
}

export interface PivotRow {
  key: string;
  total: number;
  // by series key (the split dimension's buckets); just { total } when there is no split
  values: Record<string, number>;
}

export interface Pivot {
  rows: PivotRow[];
  series: string[];
  total: number;
}

export interface PivotOptions {
  by: Dimension;
  split: Dimension | null;
  measure: Measure;
  // the range, so time rows cover it without gaps
  range?: { from: string; to: string };
  // high-cardinality splits (helpers, payers) keep this many series and fold the rest into "other"
  maxSeries?: number;
}

export const OTHER = "__other__";

function groupBy(rows: readonly RevenueFact[], dim: Dimension): Map<string, RevenueFact[]> {
  const groups = new Map<string, RevenueFact[]>();
  for (const r of rows) {
    const k = bucketOf(r, dim);
    const list = groups.get(k);
    if (list) list.push(r);
    else groups.set(k, [r]);
  }
  return groups;
}

export function pivot(facts: readonly RevenueFact[], o: PivotOptions): Pivot {
  const groups = groupBy(facts, o.by);
  let keys = [...groups.keys()];
  if (TIME_DIMENSIONS.includes(o.by) && o.range) {
    const all = new Set([...timeBuckets(o.by, o.range.from, o.range.to), ...keys]);
    keys = [...all];
  }
  keys.sort();

  let series: string[] = [];
  if (o.split) {
    // the biggest series first, by the chosen measure over the whole selection
    const bySeries = groupBy(facts, o.split);
    series = [...bySeries.keys()].sort((a, b) => measure(bySeries.get(b)!, o.measure) - measure(bySeries.get(a)!, o.measure) || a.localeCompare(b));
    const max = o.maxSeries ?? 8;
    if (series.length > max) series = [...series.slice(0, max - 1), OTHER];
  }
  const kept = new Set(series);

  const rows = keys.map((key) => {
    const members = groups.get(key) ?? [];
    const values: Record<string, number> = {};
    if (o.split) {
      const parts = new Map<string, RevenueFact[]>();
      for (const r of members) {
        const s = bucketOf(r, o.split);
        const k = kept.has(s) ? s : OTHER;
        const list = parts.get(k);
        if (list) list.push(r);
        else parts.set(k, [r]);
      }
      for (const s of series) values[s] = measure(parts.get(s) ?? [], o.measure);
    }
    return { key, total: measure(members, o.measure), values };
  });
  return { rows, series, total: measure(facts, o.measure) };
}

export type SortColumn = "key" | "total" | string;

// time rows sort by time, anything else by its label; numbers compare as numbers
export function sortRows(rows: readonly PivotRow[], column: SortColumn, dir: "asc" | "desc", label: (key: string) => string = (k) => k): PivotRow[] {
  const sign = dir === "asc" ? 1 : -1;
  const value = (r: PivotRow) => (column === "total" ? r.total : r.values[column] ?? 0);
  return [...rows].sort((a, b) => {
    if (column === "key") return sign * label(a.key).localeCompare(label(b.key), undefined, { numeric: true });
    return sign * (value(a) - value(b)) || a.key.localeCompare(b.key);
  });
}

// the period just before [from, to], of the same length, for comparisons
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  const days = Math.round((end - start) / DAY_MS) + 1;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { from: iso(start - days * DAY_MS), to: iso(start - DAY_MS) };
}

export function inRange(facts: readonly RevenueFact[], from: string, to: string): RevenueFact[] {
  return facts.filter((r) => {
    const day = localDay(new Date(r.at));
    return day >= from && day <= to;
  });
}

// change from the previous period as a fraction (0.25 = +25%); null when there is nothing to compare with
export function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

// the share of INR payments (completed or refunded) that were refunded, by value
export function refundRate(facts: readonly RevenueFact[]): number {
  const settled = facts.filter((r) => r.currency === "INR" && (r.status === "completed" || r.status === "refunded"));
  const total = settled.reduce((s, r) => s + r.amountCents, 0);
  return total === 0 ? 0 : measure(settled, "refunded") / total;
}

// weekday (Monday first) by hour of day, for the "when do people pay" heat map
export function weekdayHourGrid(facts: readonly RevenueFact[], m: Measure): number[][] {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const cells = new Map<string, RevenueFact[]>();
  for (const r of facts) {
    const k = `${bucketOf(r, "weekday")}|${bucketOf(r, "hour")}`;
    const list = cells.get(k);
    if (list) list.push(r);
    else cells.set(k, [r]);
  }
  for (const [k, rows] of cells) {
    const [w, h] = k.split("|").map(Number);
    grid[w][h] = measure(rows, m);
  }
  return grid;
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// the pivot as CSV, labels as shown and money in rupees
export function pivotToCsv(p: Pivot, o: { byLabel: string; measure: Measure; label: (key: string) => string; seriesLabel: (key: string) => string }): string {
  const money = MEASURES[o.measure].money;
  const fmt = (v: number) => (money ? (v / 100).toFixed(2) : String(v));
  const header = [o.byLabel, ...p.series.map(o.seriesLabel), "Total"];
  const lines = p.rows.map((r) => [o.label(r.key), ...p.series.map((s) => fmt(r.values[s] ?? 0)), fmt(r.total)]);
  return [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\n");
}
