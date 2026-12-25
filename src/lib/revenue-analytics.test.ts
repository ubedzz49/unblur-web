import { describe, expect, it } from "vitest";
import {
  NO_FILTERS,
  OTHER,
  applyFilters,
  bucketOf,
  change,
  inRange,
  measure,
  pivot,
  pivotToCsv,
  previousPeriod,
  refundRate,
  sortRows,
  timeBuckets,
  weekdayHourGrid,
  type RevenueFact,
} from "./revenue-analytics";

// local noon, so day buckets don't depend on the time zone the tests run in
const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00`).toISOString();

let n = 0;
function fact(over: Partial<RevenueFact>): RevenueFact {
  n++;
  return {
    id: `p${n}`,
    at: at("2026-12-01"),
    type: "resolution",
    currency: "INR",
    status: "completed",
    amountCents: 10000,
    feeCents: 1000,
    helperCents: 9000,
    payerId: "payer-1",
    helperId: "helper-1",
    payoutStatus: "completed",
    ...over,
  };
}

const facts: RevenueFact[] = [
  fact({ at: at("2026-12-01", 9) }),
  fact({ at: at("2026-12-01", 18), type: "answer_clip", amountCents: 1000, feeCents: 300, helperCents: 700, helperId: "helper-2" }),
  fact({ at: at("2026-12-03"), status: "refunded", amountCents: 20000, feeCents: 2000, helperCents: 18000, payoutStatus: "withheld" }),
  fact({ at: at("2026-12-03"), currency: "CREDITS", amountCents: 15, feeCents: 0, helperCents: 15, payoutStatus: null }),
  fact({ at: at("2026-12-08"), type: "seminar_entry", amountCents: 5000, feeCents: 500, helperCents: 4500, payerId: "payer-2", helperId: "helper-3" }),
  fact({ at: at("2026-12-08"), status: "failed", amountCents: 7000, feeCents: 0, helperCents: 0, payoutStatus: null }),
];

describe("measures", () => {
  it("counts money from payments that went through, and keeps refunds and credits apart", () => {
    expect(measure(facts, "gross")).toBe(10000 + 1000 + 5000);
    expect(measure(facts, "fee")).toBe(1000 + 300 + 500);
    expect(measure(facts, "helper")).toBe(9000 + 700 + 4500);
    expect(measure(facts, "count")).toBe(6);
    expect(measure(facts, "avgTicket")).toBe(Math.round(16000 / 3));
    expect(measure(facts, "credits")).toBe(15);
    expect(measure(facts, "refunded")).toBe(20000);
    expect(measure([], "avgTicket")).toBe(0);
  });

  it("refund rate is by value over settled money payments", () => {
    expect(refundRate(facts)).toBeCloseTo(20000 / 36000);
    expect(refundRate([])).toBe(0);
  });
});

describe("filters", () => {
  it("an empty list allows everything, and each filter narrows", () => {
    expect(applyFilters(facts, NO_FILTERS)).toHaveLength(6);
    expect(applyFilters(facts, { ...NO_FILTERS, types: ["answer_clip", "seminar_entry"] }).map((r) => r.type)).toEqual(["answer_clip", "seminar_entry"]);
    expect(applyFilters(facts, { ...NO_FILTERS, statuses: ["refunded", "failed"] })).toHaveLength(2);
    expect(applyFilters(facts, { ...NO_FILTERS, currencies: ["CREDITS"] })).toHaveLength(1);
    expect(applyFilters(facts, { ...NO_FILTERS, payoutStatuses: ["none"] })).toHaveLength(2);
  });

  it("the amount range is in rupees and leaves credit payments alone", () => {
    const mid = applyFilters(facts, { ...NO_FILTERS, minRupees: 50, maxRupees: 100 });
    expect(mid.map((r) => r.amountCents).sort((a, b) => a - b)).toEqual([15, 5000, 7000, 10000]);
  });
});

describe("buckets", () => {
  const r = fact({ at: at("2026-12-03", 15) }); // a Thursday
  it("puts a payment in its day, week (from Monday), month, weekday and hour", () => {
    expect(bucketOf(r, "day")).toBe("2026-12-03");
    expect(bucketOf(r, "week")).toBe("2026-11-30");
    expect(bucketOf(r, "month")).toBe("2026-12");
    expect(bucketOf(r, "weekday")).toBe("3");
    expect(bucketOf(r, "hour")).toBe("15");
    expect(bucketOf({ ...r, payoutStatus: null }, "payoutStatus")).toBe("none");
  });

  it("lists every time bucket in a range", () => {
    expect(timeBuckets("day", "2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(timeBuckets("week", "2026-12-02", "2026-12-15")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(timeBuckets("month", "2026-11-15", "2027-01-02")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(timeBuckets("day", "2026-12-05", "2026-12-01")).toEqual([]);
  });
});

describe("pivot", () => {
  it("groups by one dimension, filling quiet days in a time range", () => {
    const p = pivot(facts, { by: "day", split: null, measure: "fee", range: { from: "2026-12-01", to: "2026-12-04" } });
    expect(p.rows.map((r) => [r.key, r.total])).toEqual([
      ["2026-12-01", 1300],
      ["2026-12-02", 0],
      ["2026-12-03", 0],
      ["2026-12-04", 0],
      ["2026-12-08", 500],
    ]);
    expect(p.total).toBe(1800);
  });

  it("splits by a second dimension, biggest series first", () => {
    const p = pivot(facts, { by: "week", split: "type", measure: "gross" });
    expect(p.series).toEqual(["resolution", "seminar_entry", "answer_clip"]);
    expect(p.rows).toEqual([
      { key: "2026-11-30", total: 11000, values: { resolution: 10000, seminar_entry: 0, answer_clip: 1000 } },
      { key: "2026-12-07", total: 5000, values: { resolution: 0, seminar_entry: 5000, answer_clip: 0 } },
    ]);
  });

  it("folds a long tail of series into other", () => {
    const p = pivot(facts, { by: "type", split: "helper", measure: "count", maxSeries: 2 });
    expect(p.series).toEqual(["helper-1", OTHER]);
    const resolution = p.rows.find((r) => r.key === "resolution")!;
    expect(resolution.values).toEqual({ "helper-1": 4, [OTHER]: 0 });
  });

  it("sorts by label, total or one series, either way", () => {
    const p = pivot(facts, { by: "type", split: "status", measure: "count" });
    expect(sortRows(p.rows, "total", "desc").map((r) => r.key)).toEqual(["resolution", "answer_clip", "seminar_entry"]);
    expect(sortRows(p.rows, "key", "asc", (k) => ({ resolution: "1:1 session", answer_clip: "Answer clip", seminar_entry: "Seminar entry" })[k]!).map((r) => r.key)).toEqual(["resolution", "answer_clip", "seminar_entry"]);
    expect(sortRows(p.rows, "refunded", "desc")[0].key).toBe("resolution");
  });

  it("exports what the table shows as CSV", () => {
    const p = pivot(facts, { by: "type", split: null, measure: "fee" });
    const csv = pivotToCsv(p, { byLabel: "Product", measure: "fee", label: (k) => (k === "resolution" ? "1:1, session" : k), seriesLabel: (s) => s });
    expect(csv.split("\n")).toEqual(["Product,Total", "answer_clip,3.00", '"1:1, session",10.00', "seminar_entry,5.00"]);
  });
});

describe("periods", () => {
  it("compares with the same number of days just before", () => {
    expect(previousPeriod("2026-12-01", "2026-12-30")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(inRange(facts, "2026-12-03", "2026-12-08")).toHaveLength(4);
    expect(change(150, 100)).toBeCloseTo(0.5);
    expect(change(0, 0)).toBe(0);
    expect(change(5, 0)).toBeNull();
  });

  it("maps payments onto weekday by hour", () => {
    const grid = weekdayHourGrid(facts, "count");
    expect(grid).toHaveLength(7);
    expect(grid[1][9]).toBe(1); // 2026-12-01 is a Tuesday
    expect(grid[1][18]).toBe(1);
    expect(grid.flat().reduce((a, b) => a + b, 0)).toBe(6);
  });
});
