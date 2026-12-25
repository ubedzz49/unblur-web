import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NotesText, parseNotes } from "./NotesText";

const sample = `- **Summary**: Ravi explained the dot product.
- **Key Points**:
  - Dot product (a·b) = |a| |b| cos(θ)
  - Perpendicular vectors give **zero**
## Action Items
- Practice calculations
Formulas:
a·b = 0 if θ = 90°`;

describe("parseNotes", () => {
  it("turns labels into headings and keeps bullet depth", () => {
    expect(parseNotes(sample)).toEqual([
      { kind: "item", depth: 0, text: "**Summary**: Ravi explained the dot product." },
      { kind: "heading", text: "Key Points" },
      { kind: "item", depth: 1, text: "Dot product (a·b) = |a| |b| cos(θ)" },
      { kind: "item", depth: 1, text: "Perpendicular vectors give **zero**" },
      { kind: "heading", text: "Action Items" },
      { kind: "item", depth: 0, text: "Practice calculations" },
      { kind: "heading", text: "Formulas" },
      { kind: "para", text: "a·b = 0 if θ = 90°" },
    ]);
  });

  it("leaves plain text as paragraphs", () => {
    expect(parseNotes("One line.\n\nAnother line that is long enough not to be a heading at all:")).toEqual([
      { kind: "para", text: "One line." },
      { kind: "para", text: "Another line that is long enough not to be a heading at all:" },
    ]);
  });
});

describe("NotesText", () => {
  it("renders bold without asterisks and never as raw HTML", () => {
    const html = renderToStaticMarkup(<NotesText text={"- **Key** idea <script>x</script>"} />);
    expect(html).toContain("<strong>Key</strong>");
    expect(html).not.toContain("**");
    expect(html).not.toContain("<script>");
  });
});
