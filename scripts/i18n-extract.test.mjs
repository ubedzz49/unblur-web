import { describe, expect, it } from "vitest";
import { decodeEntities, extractFromSource, extractServiceText, extractTaxonomy, looksReadable } from "./i18n-extract.mjs";

describe("i18n extraction", () => {
  it("collects JSX text, readable attributes and template patterns", () => {
    const found = extractFromSource(
      "page.tsx",
      `import x from "./x";
       export function Page({ n }) {
         const label = \`\${n} min left\`;
         return (
           <div className="flex gap-2" title="Your journey">
             Couldn&apos;t load   this
             <input placeholder="Search doubts" />
             {status === "scheduled" && <span>{label}</span>}
           </div>
         );
       }`,
    );
    expect([...found].sort()).toEqual(["Couldn't load this", "Search doubts", "Your journey", "{0} min left"]);
  });

  it("skips ids, class lists, paths and keys", () => {
    for (const s of ["flex items-center gap-2", "/api/users", "nav.home", "scheduled", "UNBLUR_TOKEN", "https://x.y"]) {
      expect(looksReadable(s)).toBe(false);
    }
    expect(looksReadable("Post a doubt")).toBe(true);
    expect(looksReadable("Cancelled")).toBe(true);
  });

  it("takes notification and error text from services", () => {
    const found = extractServiceText(
      "app.ts",
      `notify({ title: "Payment confirmed", body: \`Your payment of \${amt} has been confirmed.\`, type: "payment_ok" });
       reply.code(404).send({ error: "booking not found" });
       log.info({ msg: "ignored", userId: "u1" });`,
    );
    expect([...found].sort()).toEqual(["Payment confirmed", "Your payment of {0} has been confirmed.", "booking not found"]);
  });

  it("collects one-word lowercase labels in stat lists", () => {
    const found = extractFromSource("page.tsx", `const stats = [{ value: n, label: "ratings" }, { value: m, label: "discussions", key: "gd" }];`);
    expect([...found].sort()).toEqual(["discussions", "ratings"]);
  });

  it("collects messages thrown as errors and kept in message constants", () => {
    const found = extractServiceText(
      "service.ts",
      `const GONE = "this recording has already been deleted";
       const timeoutMs = 5000;
       throw new ClipError(409, "only the learner can share it", "learner_only");
       throw new Error(\`no recordings for room \${room}\`);`,
    );
    expect([...found].sort()).toEqual(["only the learner can share it", "this recording has already been deleted"]);
  });

  it("collects the loading text of a lazily loaded component", () => {
    const found = extractFromSource("call.tsx", `const Board = dynamic(() => import("./Board"), { ssr: false, loading: () => <p>Opening the whiteboard…</p> });`);
    expect([...found]).toEqual(["Opening the whiteboard…"]);
  });

  it("leaves CSS values and date-string templates built in code alone", () => {
    const found = extractFromSource("chart.tsx", "const a = { padding: \"6px 8px\", border: `1px solid ${c}` }; const d = new Date(`${day}T00:00:00`); const t = `${n} matching payments`;");
    expect([...found]).toEqual(["{0} matching payments"]);
  });

  it("reads the expertise catalog from SQL and decodes entities", () => {
    expect([...extractTaxonomy("-- don't edit\nVALUES ('academic', 'Mathematics', 'mathematics'), ('life', 'Parents'' guidance', 'pg')")]).toEqual([
      "Mathematics",
      "Parents' guidance",
    ]);
    expect(decodeEntities("Don&apos;t &amp; &#8377;5")).toBe("Don't & ₹5");
  });
});
