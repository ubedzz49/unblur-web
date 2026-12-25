"use client";

import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import shared from "@/app/shared.module.css";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, Panel } from "@/components/admin/AdminKit";
import { AdminUserName } from "@/components/admin/AdminUserName";
import { paymentTypeLabel } from "@/lib/admin-labels";
import { humanStatus } from "@/lib/event-status";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { useAdminRevenueFacts } from "@/lib/queries/admin";
import { usePublicUserNames } from "@/lib/queries/users";
import {
  DIMENSIONS,
  MEASURES,
  NO_FILTERS,
  OTHER,
  TIME_DIMENSIONS,
  applyFilters,
  change,
  inRange,
  localDay,
  measure,
  pivot,
  pivotToCsv,
  previousPeriod,
  refundRate,
  sortRows,
  weekdayHourGrid,
  type Dimension,
  type Filters,
  type Measure,
  type RevenueFact,
  type SortColumn,
} from "@/lib/revenue-analytics";
// whole rupees once amounts are in the hundreds; paise only matter for small values
function centsToRupees(cents: number): string {
  const rupees = cents / 100;
  return `₹${rupees.toLocaleString("en-IN", { maximumFractionDigits: Math.abs(rupees) >= 100 ? 0 : 2 })}`;
}

type ChartKind = "line" | "area" | "bar" | "stacked" | "pie" | "donut";
type Preset = "7" | "30" | "90" | "365" | "custom";

const CHARTS: { key: ChartKind; label: string }[] = [
  { key: "line", label: "Line" },
  { key: "area", label: "Area" },
  { key: "bar", label: "Bars" },
  { key: "stacked", label: "Stacked bars" },
  { key: "pie", label: "Pie" },
  { key: "donut", label: "Donut" },
];

const PRESETS: { key: Preset; label: string }[] = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
  { key: "365", label: "12 months" },
  { key: "custom", label: "Custom" },
];

interface ChartConfig {
  measure: Measure;
  by: Dimension;
  split: Dimension | null;
  chart: ChartKind;
}

// ready-made questions an analyst asks first; each just sets the chart builder
const QUICK_VIEWS: { label: string; config: ChartConfig }[] = [
  { label: "Fees by product over time", config: { measure: "fee", by: "day", split: "type", chart: "stacked" } },
  { label: "Product mix", config: { measure: "gross", by: "type", split: null, chart: "donut" } },
  { label: "Top earning helpers", config: { measure: "helper", by: "helper", split: null, chart: "bar" } },
  { label: "Money vs credits", config: { measure: "count", by: "week", split: "currency", chart: "area" } },
  { label: "Refunds by week", config: { measure: "refunded", by: "week", split: "type", chart: "line" } },
  { label: "Payment outcomes", config: { measure: "count", by: "status", split: null, chart: "pie" } },
];

// Fixed series colours (the Tableau 10 set), not theme variables: some themes give two accents
// nearly the same hue, and a chart needs every series to be told apart on light and dark alike.
const PALETTE = ["#4e79a7", "#f28e2b", "#59a14f", "#e15759", "#76b7b2", "#edc948", "#b07aa1", "#ff9da7", "#9c755f", "#bab0ac"];

// charts of categories (helpers, payers) keep the biggest few so they stay readable; the table keeps all
const MAX_CHART_CATEGORIES = 15;

const DAY_MS = 86_400_000;
const shiftDay = (day: string, days: number) => localDay(new Date(new Date(`${day}T00:00:00`).getTime() + days * DAY_MS));

function formatValue(m: Measure, v: number): string {
  return MEASURES[m].money ? centsToRupees(v) : v.toLocaleString(intlLocale());
}

const pct = (v: number) => `${(v * 100).toLocaleString(intlLocale(), { maximumFractionDigits: 1 })}%`;

// the words for a bucket of a dimension, in the viewer's language where Intl can do it
function useKeyLabel(names: Map<string, string>) {
  return useMemo(() => {
    const locale = intlLocale();
    const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    const monthFmt = new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" });
    const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: "short" });
    return (dim: Dimension, key: string): string => {
      if (key === OTHER) return "Other";
      switch (dim) {
        case "day":
          return dayFmt.format(new Date(`${key}T00:00:00`));
        case "week":
          return dayFmt.format(new Date(`${key}T00:00:00`));
        case "month":
          return monthFmt.format(new Date(`${key}-01T00:00:00`));
        case "weekday":
          // 2024-01-01 was a Monday
          return weekdayFmt.format(new Date(2024, 0, 1 + Number(key)));
        case "hour":
          return `${key}:00`;
        case "type":
          return paymentTypeLabel(key);
        case "status":
          return humanStatus(key);
        case "currency":
          return key === "CREDITS" ? "Credits" : "Money";
        case "payoutStatus":
          return key === "none" ? "No payout" : humanStatus(key);
        case "helper":
        case "payer":
          return key === "none" ? "No helper" : names.get(key) ?? key.slice(0, 8);
      }
    };
  }, [names]);
}

export function RevenueSection() {
  const [preset, setPreset] = useState<Preset>("30");
  const [custom, setCustom] = useState(() => ({ from: shiftDay(localDay(new Date()), -29), to: localDay(new Date()) }));
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [config, setConfig] = useState<ChartConfig>(QUICK_VIEWS[0].config);
  const [sort, setSort] = useState<{ column: SortColumn; dir: "asc" | "desc" }>({ column: "key", dir: "asc" });
  const [view, setView] = useState<"pivot" | "payments">("pivot");

  const range = useMemo(() => {
    if (preset === "custom") return custom;
    const to = localDay(new Date());
    return { from: shiftDay(to, -(Number(preset) - 1)), to };
  }, [preset, custom]);
  const previous = previousPeriod(range.from, range.to);
  // one request covers this period and the one before it; a day either side absorbs the gap
  // between the server's UTC days and the viewer's local ones
  const facts = useAdminRevenueFacts(shiftDay(previous.from, -1), shiftDay(range.to, 1));

  const all = facts.data?.rows;
  const current = useMemo(() => applyFilters(inRange(all ?? [], range.from, range.to), filters), [all, range, filters]);
  const before = useMemo(() => applyFilters(inRange(all ?? [], previous.from, previous.to), filters), [all, previous.from, previous.to, filters]);

  const table = useMemo(
    () => pivot(current, { by: config.by, split: config.chart === "pie" || config.chart === "donut" ? null : config.split, measure: config.measure, range, maxSeries: 9 }),
    [current, config, range],
  );

  // the people a chart or table needs names for
  const peopleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const dim of [config.by, config.split]) {
      if (dim !== "helper" && dim !== "payer") continue;
      const keys = dim === config.by ? table.rows.map((r) => r.key) : table.series;
      keys.filter((k) => k !== "none" && k !== OTHER).slice(0, 60).forEach((k) => ids.add(k));
    }
    return [...ids];
  }, [config.by, config.split, table]);
  const names = usePublicUserNames(peopleIds);
  const keyLabel = useKeyLabel(names);
  const isTime = TIME_DIMENSIONS.includes(config.by);
  const rowLabel = (k: string) => keyLabel(config.by, k);
  const seriesLabel = (k: string) => (config.split ? keyLabel(config.split, k) : MEASURES[config.measure].label);

  // time rows sort by date (their key), not by how the date reads ("27 Nov" after "26 Dec")
  const sortedRows = sortRows(table.rows, sort.column, sort.dir, isTime ? (k) => k : rowLabel);

  function exportCsv() {
    const csv = pivotToCsv({ ...table, rows: sortedRows }, { byLabel: DIMENSIONS[config.by], measure: config.measure, label: rowLabel, seriesLabel });
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `unblur-revenue-${range.from}-to-${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const kpis: { label: string; value: string; delta: number | null; good: "up" | "down" }[] = [
    { label: "Gross volume", value: centsToRupees(measure(current, "gross")), delta: change(measure(current, "gross"), measure(before, "gross")), good: "up" },
    { label: "Platform fees", value: centsToRupees(measure(current, "fee")), delta: change(measure(current, "fee"), measure(before, "fee")), good: "up" },
    { label: "Paid to helpers", value: centsToRupees(measure(current, "helper")), delta: change(measure(current, "helper"), measure(before, "helper")), good: "up" },
    { label: "Transactions", value: measure(current, "count").toLocaleString(intlLocale()), delta: change(measure(current, "count"), measure(before, "count")), good: "up" },
    { label: "Average ticket", value: centsToRupees(measure(current, "avgTicket")), delta: change(measure(current, "avgTicket"), measure(before, "avgTicket")), good: "up" },
    { label: "Refund rate", value: pct(refundRate(current)), delta: change(refundRate(current), refundRate(before)), good: "down" },
    { label: "Credits used", value: measure(current, "credits").toLocaleString(intlLocale()), delta: change(measure(current, "credits"), measure(before, "credits")), good: "up" },
  ];

  return (
    <div>
      <PageHeader title="Revenue dashboard" />

      {/* range */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }} data-testid="revenue-range">
        {PRESETS.map((p) => (
          <Chip key={p.key} active={preset === p.key} onClick={() => setPreset(p.key)}>
            {p.label}
          </Chip>
        ))}
        {preset === "custom" && (
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13 }}>
            <input type="date" aria-label="From" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} style={inputStyle} />
            <span className={shared.muted}>to</span>
            <input type="date" aria-label="To" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} style={inputStyle} />
          </span>
        )}
        <span className={shared.muted} style={{ fontSize: 12, marginLeft: "auto" }}>
          {`Compared with the ${Math.round((Date.parse(range.to) - Date.parse(range.from)) / DAY_MS) + 1} days before`}
        </span>
      </div>

      {facts.isLoading && <Skeleton height={320} />}
      {facts.isError && <p className={shared.error}>Couldn&apos;t load revenue data.</p>}
      {facts.data?.truncated && (
        <p className={shared.error} style={{ marginBottom: 12 }}>
          This range has more payments than one view can hold, so the oldest are left out. Pick a shorter range.
        </p>
      )}

      {all && (
        <>
          {/* KPIs */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 20 }} data-testid="revenue-kpis">
            {kpis.map((k) => (
              <div key={k.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 14, padding: "14px 16px" }}>
                <span style={{ fontSize: 12, color: "var(--dim)" }}>{k.label}</span>
                <b className="num" style={{ display: "block", fontSize: 21, margin: "4px 0 2px" }}>
                  {k.value}
                </b>
                <Delta value={k.delta} good={k.good} />
              </div>
            ))}
          </div>

          {/* filters */}
          <Panel style={{ marginBottom: 20, padding: 16 }}>
            <FilterBar facts={inRange(all, range.from, range.to)} filters={filters} onChange={setFilters} matching={current.length} />
          </Panel>

          {/* chart builder */}
          <Panel style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: "var(--dim)", alignSelf: "center", marginRight: 4 }}>Quick views</span>
              {QUICK_VIEWS.map((q) => (
                <Chip key={q.label} small active={sameConfig(config, q.config)} onClick={() => { setConfig(q.config); setSort({ column: TIME_DIMENSIONS.includes(q.config.by) ? "key" : "total", dir: TIME_DIMENSIONS.includes(q.config.by) ? "asc" : "desc" }); }}>
                  {q.label}
                </Chip>
              ))}
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 16 }}>
              <Picker label="Measure" value={config.measure} onChange={(v) => setConfig((c) => ({ ...c, measure: v as Measure }))} options={Object.entries(MEASURES).map(([k, m]) => [k, m.label])} />
              <Picker label="Group by" value={config.by} onChange={(v) => { setConfig((c) => ({ ...c, by: v as Dimension, split: c.split === v ? null : c.split })); setSort({ column: TIME_DIMENSIONS.includes(v as Dimension) ? "key" : "total", dir: TIME_DIMENSIONS.includes(v as Dimension) ? "asc" : "desc" }); }} options={Object.entries(DIMENSIONS)} />
              <Picker
                label="Split by"
                value={config.split ?? ""}
                onChange={(v) => setConfig((c) => ({ ...c, split: v ? (v as Dimension) : null }))}
                options={[["", "Nothing"], ...Object.entries(DIMENSIONS).filter(([k]) => k !== config.by)]}
                disabled={config.chart === "pie" || config.chart === "donut"}
              />
              <div role="group" aria-label="Chart type" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {CHARTS.map((c) => (
                  <Chip key={c.key} small active={config.chart === c.key} onClick={() => setConfig((cfg) => ({ ...cfg, chart: c.key }))}>
                    {c.label}
                  </Chip>
                ))}
              </div>
            </div>
            <h3 style={{ fontSize: 14.5, marginBottom: 10 }} data-testid="chart-title">
              {config.split && config.chart !== "pie" && config.chart !== "donut"
                ? `${MEASURES[config.measure].label} by ${DIMENSIONS[config.by]}, split by ${DIMENSIONS[config.split]}`
                : `${MEASURES[config.measure].label} by ${DIMENSIONS[config.by]}`}
              <span className={shared.muted} style={{ fontWeight: 400 }}> · {formatValue(config.measure, table.total)}</span>
            </h3>
            {current.length === 0 ? (
              <p className={shared.muted}>No payments match these filters in this range.</p>
            ) : (
              <RevenueChart
                rows={isTime ? table.rows : sortRows(table.rows, "total", "desc").slice(0, MAX_CHART_CATEGORIES)}
                series={table.series}
                kind={config.chart}
                measure={config.measure}
                rowLabel={rowLabel}
                seriesLabel={seriesLabel}
              />
            )}
          </Panel>

          {/* when people pay */}
          <Panel style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 14.5, marginBottom: 12 }}>{`When people pay: ${MEASURES[config.measure].label} by weekday and hour`}</h3>
            <Heatmap grid={weekdayHourGrid(current, config.measure)} measure={config.measure} weekdayLabel={(i) => keyLabel("weekday", String(i))} />
          </Panel>

          {/* table */}
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
            <Chip active={view === "pivot"} onClick={() => setView("pivot")}>
              Table
            </Chip>
            <Chip active={view === "payments"} onClick={() => setView("payments")}>
              {`Payments (${current.length})`}
            </Chip>
            {view === "pivot" && (
              <button type="button" onClick={exportCsv} style={{ ...chipStyle(false, true), marginLeft: "auto" }}>
                Download CSV
              </button>
            )}
          </div>
          {view === "pivot" ? (
            <PivotTable
              rows={sortedRows}
              series={table.series}
              split={config.split !== null && config.chart !== "pie" && config.chart !== "donut"}
              measure={config.measure}
              byLabel={DIMENSIONS[config.by]}
              rowLabel={rowLabel}
              seriesLabel={seriesLabel}
              total={table.total}
              sort={sort}
              onSort={(column) => setSort((s) => ({ column, dir: s.column === column && s.dir === "desc" ? "asc" : s.column === column ? "desc" : column === "key" ? "asc" : "desc" }))}
            />
          ) : (
            <PaymentsTable rows={current} />
          )}
        </>
      )}
    </div>
  );
}

const sameConfig = (a: ChartConfig, b: ChartConfig) => a.measure === b.measure && a.by === b.by && a.split === b.split && a.chart === b.chart;

const inputStyle: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "6px 8px",
  color: "inherit",
  fontSize: 13,
};

function chipStyle(active: boolean, small = false): React.CSSProperties {
  return {
    padding: small ? "5px 11px" : "8px 14px",
    borderRadius: 100,
    border: `1px solid ${active ? "var(--violet)" : "var(--line)"}`,
    fontSize: small ? 12 : 13,
    fontWeight: active ? 600 : 400,
    color: active ? "var(--ink-strong)" : "inherit",
    background: active ? "var(--violet)" : "transparent",
    cursor: "pointer",
  };
}

function Chip({ active, onClick, children, small }: { active: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} style={chipStyle(active, small)}>
      {children}
    </button>
  );
}

function Picker({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; disabled?: boolean }) {
  const id = useId();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--dim)" }}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, minWidth: 150, color: "var(--paper)" }}>
        {options.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function Delta({ value, good }: { value: number | null; good: "up" | "down" }) {
  if (value === null) return <span style={{ fontSize: 11.5, color: "var(--dim)" }}>new this period</span>;
  if (value === 0) return <span style={{ fontSize: 11.5, color: "var(--dim)" }}>no change</span>;
  const better = good === "up" ? value > 0 : value < 0;
  return (
    <span style={{ fontSize: 11.5, color: better ? "var(--green)" : "var(--coral)" }}>
      {value > 0 ? "▲" : "▼"} {pct(Math.abs(value))} <span style={{ color: "var(--dim)" }}>vs before</span>
    </span>
  );
}

// the filter options come from the payments in range, so nothing offered matches nothing
function FilterBar({ facts, filters, onChange, matching }: { facts: RevenueFact[]; filters: Filters; onChange: (f: Filters) => void; matching: number }) {
  const values = (pick: (r: RevenueFact) => string) => [...new Set(facts.map(pick))].sort();
  const groups: { key: "types" | "statuses" | "currencies" | "payoutStatuses"; label: string; options: string[]; labelOf: (v: string) => string }[] = [
    { key: "types", label: "Product", options: values((r) => r.type), labelOf: paymentTypeLabel },
    { key: "statuses", label: "Payment status", options: values((r) => r.status), labelOf: humanStatus },
    { key: "currencies", label: "Paid with", options: values((r) => r.currency), labelOf: (v) => (v === "CREDITS" ? "Credits" : "Money") },
    { key: "payoutStatuses", label: "Payout", options: values((r) => r.payoutStatus ?? "none"), labelOf: (v) => (v === "none" ? "No payout" : humanStatus(v)) },
  ];
  const toggle = (key: (typeof groups)[number]["key"], v: string) => {
    const list = filters[key];
    onChange({ ...filters, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] });
  };
  const active = groups.some((g) => filters[g.key].length > 0) || filters.minRupees != null || filters.maxRupees != null;
  const rupees = (s: string) => (s === "" ? null : Math.max(0, Number(s)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }} data-testid="revenue-filters">
      {groups.map((g) => (
        <div key={g.key} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--dim)", width: 110 }}>{g.label}</span>
          {g.options.map((o) => (
            <Chip key={o} small active={filters[g.key].includes(o)} onClick={() => toggle(g.key, o)}>
              {g.labelOf(o)}
            </Chip>
          ))}
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
        <span style={{ fontSize: 12, color: "var(--dim)", width: 110 }}>Amount (₹)</span>
        <input type="number" min={0} aria-label="Minimum amount" placeholder="min" value={filters.minRupees ?? ""} onChange={(e) => onChange({ ...filters, minRupees: rupees(e.target.value) })} style={{ ...inputStyle, width: 90 }} />
        <span className={shared.muted}>to</span>
        <input type="number" min={0} aria-label="Maximum amount" placeholder="max" value={filters.maxRupees ?? ""} onChange={(e) => onChange({ ...filters, maxRupees: rupees(e.target.value) })} style={{ ...inputStyle, width: 90 }} />
        <span className={shared.muted} style={{ marginLeft: "auto", fontSize: 12 }} data-testid="matching-count">
          {`${matching} matching payments`}
        </span>
        {active && (
          <button type="button" onClick={() => onChange(NO_FILTERS)} style={chipStyle(false, true)}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

function RevenueChart({
  rows,
  series,
  kind,
  measure: m,
  rowLabel,
  seriesLabel,
}: {
  rows: { key: string; total: number; values: Record<string, number> }[];
  series: string[];
  kind: ChartKind;
  measure: Measure;
  rowLabel: (k: string) => string;
  seriesLabel: (k: string) => string;
}) {
  const money = MEASURES[m].money;
  const v = (n: number) => (money ? n / 100 : n);
  const tick = { fill: "var(--dim)", fontSize: 11 };
  const tooltip = {
    contentStyle: { background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12 },
    labelStyle: { color: "var(--paper)" },
    formatter: (value: unknown) => (money ? centsToRupees(Number(value) * 100) : Number(value).toLocaleString(intlLocale())),
  };
  const keys = series.length > 0 ? series : ["total"];
  const data = rows.map((r) => ({ name: rowLabel(r.key), total: v(r.total), ...Object.fromEntries(series.map((s) => [s, v(r.values[s] ?? 0)])) }));
  const nameOf = (k: string) => (k === "total" ? seriesLabel("total") : seriesLabel(k));

  if (kind === "pie" || kind === "donut") {
    const slices = rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
    const top = slices.slice(0, 8);
    const rest = slices.slice(8).reduce((s, r) => s + r.total, 0);
    const pieData = [...top.map((r) => ({ name: rowLabel(r.key), value: v(r.total) })), ...(rest > 0 ? [{ name: "Other", value: v(rest) }] : [])];
    return (
      <div style={{ width: "100%", height: 340 }} data-testid="revenue-chart" data-kind={kind}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={kind === "donut" ? 70 : 0} outerRadius={120} animationDuration={500} paddingAngle={kind === "donut" ? 2 : 0} label={({ percent }) => `${Math.round((percent ?? 0) * 100)}%`}>
              {pieData.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} stroke="var(--surface)" />
              ))}
            </Pie>
            <Tooltip {...tooltip} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const axes = (
    <>
      <CartesianGrid stroke="var(--line)" vertical={false} />
      <XAxis dataKey="name" tick={tick} stroke="var(--line)" interval="preserveStartEnd" minTickGap={12} />
      <YAxis tick={tick} stroke="var(--line)" width={64} tickFormatter={(n: number) => (money ? `₹${n.toLocaleString(intlLocale())}` : n.toLocaleString(intlLocale()))} />
      <Tooltip {...tooltip} />
      {keys.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
    </>
  );
  return (
    <div style={{ width: "100%", height: 340 }} data-testid="revenue-chart" data-kind={kind}>
      <ResponsiveContainer>
        {kind === "line" ? (
          <LineChart data={data}>
            {axes}
            {keys.map((k, i) => (
              <Line key={k} type="monotone" dataKey={k} name={nameOf(k)} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={rows.length < 40} />
            ))}
          </LineChart>
        ) : kind === "area" ? (
          <AreaChart data={data}>
            {axes}
            {keys.map((k, i) => (
              <Area key={k} type="monotone" dataKey={k} name={nameOf(k)} stackId="s" stroke={PALETTE[i % PALETTE.length]} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.35} />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={data}>
            {axes}
            {keys.map((k, i) => (
              <Bar key={k} dataKey={k} name={nameOf(k)} stackId={kind === "stacked" ? "s" : undefined} fill={PALETTE[i % PALETTE.length]} radius={kind === "stacked" ? 0 : [4, 4, 0, 0]} />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function Heatmap({ grid, measure: m, weekdayLabel }: { grid: number[][]; measure: Measure; weekdayLabel: (i: number) => string }) {
  const max = Math.max(1, ...grid.flat());
  return (
    <div style={{ overflowX: "auto" }} data-testid="revenue-heatmap">
      <div style={{ display: "grid", gridTemplateColumns: `52px repeat(24, minmax(18px, 1fr))`, gap: 3, minWidth: 560, fontSize: 10.5 }}>
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} style={{ textAlign: "center", color: "var(--dim)" }}>
            {h % 3 === 0 ? h : ""}
          </span>
        ))}
        {grid.map((row, w) => (
          <Row key={w} label={weekdayLabel(w)} row={row} max={max} format={(n) => formatValue(m, n)} />
        ))}
      </div>
    </div>
  );
}

function Row({ label, row, max, format }: { label: string; row: number[]; max: number; format: (n: number) => string }) {
  return (
    <>
      <span style={{ color: "var(--dim)", alignSelf: "center" }}>{label}</span>
      {row.map((n, h) => (
        <span
          key={h}
          title={`${label} ${String(h).padStart(2, "0")}:00 · ${format(n)}`}
          style={{ height: 18, borderRadius: 4, background: n === 0 ? "var(--line)" : "var(--violet)", opacity: n === 0 ? 1 : 0.2 + 0.8 * (n / max) }}
        />
      ))}
    </>
  );
}

function PivotTable({
  rows,
  series,
  split,
  measure: m,
  byLabel,
  rowLabel,
  seriesLabel,
  total,
  sort,
  onSort,
}: {
  rows: { key: string; total: number; values: Record<string, number> }[];
  series: string[];
  split: boolean;
  measure: Measure;
  byLabel: string;
  rowLabel: (k: string) => string;
  seriesLabel: (k: string) => string;
  total: number;
  sort: { column: SortColumn; dir: "asc" | "desc" };
  onSort: (c: SortColumn) => void;
}) {
  const cols: { key: SortColumn; label: string }[] = [{ key: "key", label: byLabel }, ...(split ? series.map((s) => ({ key: s, label: seriesLabel(s) })) : []), { key: "total", label: "Total" }];
  return (
    <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }} data-testid="pivot-table">
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
            {cols.map((c) => (
              <th key={c.key} style={{ padding: 8, textAlign: c.key === "key" ? "left" : "right" }} aria-sort={sort.column === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" onClick={() => onSort(c.key)} style={{ font: "inherit", fontWeight: 600, color: "inherit" }}>
                  {c.label} {sort.column === c.key ? (sort.dir === "asc" ? "↑" : "↓") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} style={{ borderBottom: "1px solid var(--line)" }}>
              <td style={{ padding: 8 }}>{rowLabel(r.key)}</td>
              {split && series.map((s) => <td key={s} style={{ padding: 8, textAlign: "right" }} className="num">{formatValue(m, r.values[s] ?? 0)}</td>)}
              <td style={{ padding: 8, textAlign: "right", fontWeight: 600 }} className="num">
                {formatValue(m, r.total)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td style={{ padding: 8, fontWeight: 600 }}>Total</td>
            {split && series.map((s) => <td key={s} style={{ padding: 8, textAlign: "right" }} className="num">{formatValue(m, rows.reduce((sum, r) => sum + (r.values[s] ?? 0), 0))}</td>)}
            <td style={{ padding: 8, textAlign: "right", fontWeight: 700 }} className="num">
              {formatValue(m, total)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

type PaymentColumn = "at" | "type" | "currency" | "status" | "amountCents" | "feeCents" | "helperCents" | "payoutStatus";
const PAGE_SIZE = 25;

function PaymentsTable({ rows }: { rows: RevenueFact[] }) {
  const [sort, setSort] = useState<{ column: PaymentColumn; dir: "asc" | "desc" }>({ column: "at", dir: "desc" });
  const [page, setPage] = useState(0);
  const sorted = useMemo(() => {
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = a[sort.column] ?? "";
      const y = b[sort.column] ?? "";
      return sign * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)));
    });
  }, [rows, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const shown = sorted.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const money = (r: RevenueFact, cents: number) => (r.currency === "CREDITS" ? `${cents} credits` : centsToRupees(cents));
  const header = (column: PaymentColumn, label: string, right = false) => (
    <th style={{ padding: 8, textAlign: right ? "right" : "left" }} aria-sort={sort.column === column ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" style={{ font: "inherit", fontWeight: 600, color: "inherit" }} onClick={() => { setSort((s) => ({ column, dir: s.column === column && s.dir === "desc" ? "asc" : "desc" })); setPage(0); }}>
        {label} {sort.column === column ? (sort.dir === "asc" ? "↑" : "↓") : ""}
      </button>
    </th>
  );
  return (
    <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }} data-testid="payments-table">
        <thead>
          <tr style={{ borderBottom: "1px solid var(--line)" }}>
            {header("at", "Time")}
            {header("type", "Product")}
            {header("currency", "Paid with")}
            {header("status", "Status")}
            {header("amountCents", "Amount", true)}
            {header("feeCents", "Fee", true)}
            {header("helperCents", "Helper share", true)}
            {header("payoutStatus", "Payout")}
            <th style={{ padding: 8, textAlign: "left" }}>Payer</th>
            <th style={{ padding: 8, textAlign: "left" }}>Helper</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.id} style={{ borderBottom: "1px solid var(--line)" }}>
              <td style={{ padding: 8, whiteSpace: "nowrap" }} className={shared.muted}>{new Date(r.at).toLocaleString(intlLocale(), { dateStyle: "medium", timeStyle: "short" })}</td>
              <td style={{ padding: 8 }}>{paymentTypeLabel(r.type)}</td>
              <td style={{ padding: 8 }}>{r.currency === "CREDITS" ? "Credits" : "Money"}</td>
              <td style={{ padding: 8 }}>{humanStatus(r.status)}</td>
              <td style={{ padding: 8, textAlign: "right" }} className="num">{money(r, r.amountCents)}</td>
              <td style={{ padding: 8, textAlign: "right" }} className="num">{money(r, r.feeCents)}</td>
              <td style={{ padding: 8, textAlign: "right" }} className="num">{money(r, r.helperCents)}</td>
              <td style={{ padding: 8 }}>{r.payoutStatus ? humanStatus(r.payoutStatus) : "—"}</td>
              <td style={{ padding: 8 }}><AdminUserName userId={r.payerId} /></td>
              <td style={{ padding: 8 }}>{r.helperId ? <AdminUserName userId={r.helperId} /> : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className={shared.muted}>No payments match these filters in this range.</p>}
      {pages > 1 && (
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", padding: 8, fontSize: 12.5 }}>
          <button type="button" style={chipStyle(false, true)} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span className={shared.muted}>{`Page ${page + 1} of ${pages}`}</span>
          <button type="button" style={chipStyle(false, true)} disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
