import type { ReactNode } from "react";

// AI notes arrive as plain text, but the models write light markdown in it: "- " bullets,
// indented sub-bullets, **bold** labels and the odd "## heading". Shown raw, the asterisks and
// dashes read as noise, so this renders just those few forms. It builds React elements and never
// sets HTML, so the text cannot inject markup.

export type NotesBlock =
  | { kind: "heading"; text: string }
  | { kind: "item"; depth: number; text: string }
  | { kind: "para"; text: string };

const BOLD_LABEL = /^\*\*([^*]+?):?\*\*:?$/;

export function parseNotes(text: string): NotesBlock[] {
  const blocks: NotesBlock[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const heading = raw.trim().match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      blocks.push({ kind: "heading", text: stripLabel(heading[1]) });
      continue;
    }
    const item = raw.match(/^(\s*)[-*•]\s+(.+)$/);
    if (item) {
      const body = item[2].trim();
      const label = body.match(BOLD_LABEL);
      // "- **Key Points**:" with nothing after it introduces the bullets below: a heading
      if (label) blocks.push({ kind: "heading", text: label[1].trim() });
      else blocks.push({ kind: "item", depth: Math.min(3, Math.floor(item[1].replace(/\t/g, "  ").length / 2)), text: body });
      continue;
    }
    const line = raw.trim();
    const label = line.match(BOLD_LABEL);
    if (label) blocks.push({ kind: "heading", text: label[1].trim() });
    else if (line.length <= 40 && line.endsWith(":")) blocks.push({ kind: "heading", text: line.slice(0, -1) });
    else blocks.push({ kind: "para", text: line });
  }
  return blocks;
}

function stripLabel(text: string): string {
  return text.replace(/^\*\*(.+)\*\*$/, "$1").replace(/:$/, "").trim();
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export function NotesText({ text }: { text: string }) {
  const blocks = parseNotes(text);
  return (
    <div className="space-y-1.5 break-words text-[15px] leading-relaxed">
      {blocks.map((b, i) => {
        if (b.kind === "heading") {
          return (
            <h3 key={i} className={`font-semibold ${i > 0 ? "pt-3" : ""}`}>
              {inline(b.text)}
            </h3>
          );
        }
        if (b.kind === "item") {
          return (
            <div key={i} className="flex gap-2" style={{ paddingInlineStart: `${b.depth * 1.25}rem` }}>
              <span aria-hidden className="select-none text-muted-foreground">•</span>
              <span>{inline(b.text)}</span>
            </div>
          );
        }
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}
