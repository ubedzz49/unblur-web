// Collects every piece of English the app can show, so it can be translated.
//
// The app is written in plain English (no translation keys in the markup); at runtime the DOM
// translator (src/lib/i18n/dom-translator.ts) swaps each visible English string for its
// translation. This script reads the source with the TypeScript parser and writes the list of
// strings to public/i18n/source.json:
// - JSX text, whitespace collapsed the way React renders it
// - string attributes people read: placeholder, title, aria-label, alt, label
// - other string literals that look like a sentence or a label (a space, or a capital first
//   letter), skipping imports, object keys, class names, URLs, ids and the like
// - template literals become patterns with numbered slots: `${n} min left` -> "{0} min left"
//
// Over-collecting is harmless (an unused translation costs nothing at runtime); missing a string
// leaves English on screen, which the i18n coverage crawl catches.
//
// Usage: node scripts/i18n-extract.mjs

import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "src");
const OUT = path.join(ROOT, "public", "i18n", "source.json");

// Third-party UI that renders inside our pages and isn't in our source.
const EXTRA = [
  "Microphone",
  "Camera",
  "Share screen",
  "Stop screen share",
  "Chat",
  "Leave",
  "Messages",
  "Send",
  "Enter a message...",
  "Start Audio",
  "Allow access to your camera and microphone",
  // statuses some pages show as they come from the API
  "scheduled", "live", "completed", "cancelled", "pending", "failed", "open", "resolved", "refunded",
  "missed", "sent", "held", "released", "upheld", "dismissed", "accepted", "rejected", "expired", "closed",
  // a level shown in brackets after its subject: the bracket stays, the level inside is translated
  "({0})",
  // labels joined by the UI: each part is translated on its own
  "{0} ({1})",
  "{0}: {1}",
];

const READABLE_ATTRIBUTES = new Set(["placeholder", "title", "aria-label", "alt", "label", "description", "hint"]);
const SKIP_ATTRIBUTES = new Set(["className", "style", "href", "src", "id", "type", "name", "role", "key", "data-testid", "rel", "target", "method", "autoComplete", "inputMode", "pattern", "lang", "dir", "variant", "size", "htmlFor", "accept", "translate"]);
const SKIP_CALLEES = /^(console\.|logger\.|require$|import$|fetch$|api$|apiFetch$|request$|new URL|URL$|localStorage\.|sessionStorage\.|window\.localStorage|document\.|querySelector|addEventListener|removeEventListener|JSON\.|t$|cn$|clsx$|twMerge$|setAttribute$|getAttribute$|searchParams\.|router\.|push$|replace$|useQuery$|queryKey$|invalidateQueries$|describe$|it$|test$|expect$|vi\.|matchMedia$|setProperty$|getPropertyValue$|Symbol$|Intl\.|toLocaleString$|toLocaleDateString$|toLocaleTimeString$|registerTextStreamHandler$|sendText$|unregisterTextStreamHandler$|createElement$|Error$|new Error$)/;

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\.|\.d\.ts$|test-utils/.test(entry.name)) files.push(full);
  }
  return files;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", middot: "·", times: "×", rarr: "→", larr: "←", copy: "©" };

// JSX text keeps HTML entities in the source; the page shows them decoded
export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") return String.fromCodePoint(name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10));
    return ENTITIES[name] ?? whole;
  });
}

export function collapseJsxText(raw) {
  // React drops whitespace that contains a newline and keeps single-line spaces; for lookup we
  // only need the words, so trim and collapse
  return raw.replace(/\s+/g, " ").trim();
}

// Does this look like something a person reads (as opposed to an id, a class list, a path)?
export function looksReadable(text) {
  if (!/[A-Za-z]/.test(text)) return false;
  if (text.length > 600) return false;
  if (/^(https?:|mailto:|tel:|\/|\.\/|#|@|data:)/.test(text)) return false;
  if (/^[a-z0-9_.:\-/[\]=()]+$/.test(text)) return false; // ids, keys, css, statuses
  if (/^[A-Z0-9_]+$/.test(text)) return false; // CONSTANTS
  if (/var\(--|^(flex|grid|text-|bg-|mt-|px-|py-|rounded|border|w-|h-)/.test(text)) return false;
  // CSS values and date-string templates built in code ("6px 8px", "1px solid {0}", "{0}T00:00:00")
  if (/^(\{\d+\}|-?[\d.]+(px|rem|em|%|ms|s|deg)?|solid|dashed|auto)(\s+(\{\d+\}|-?[\d.]+(px|rem|em|%|ms|s|deg)?|solid|dashed|auto))*$/.test(text)) return false;
  if (/^\{\d+\}T\d\d:\d\d/.test(text)) return false;
  if (/^[\w-]+(\s+[\w-]+:?[\w-]*)*$/.test(text) && /\b(flex|items-|justify-|gap-|text-|font-|rounded|px-|py-|mt-|mb-|grid|hidden|block|inline)/.test(text)) return false;
  if (/^[a-z]+(\.[a-zA-Z]+)+$/.test(text)) return false; // translation keys like nav.home
  return /\s/.test(text) || /^[A-Z]/.test(text);
}

function calleeName(call) {
  const expr = call.expression;
  const text = expr.getText();
  return ts.isNewExpression(call) ? "new " + text : text;
}

function templateToPattern(node) {
  if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  let out = node.head.text;
  node.templateSpans.forEach((span, i) => {
    out += `{${i}}` + span.literal.text;
  });
  return out;
}

export function extractFromSource(fileName, code) {
  const found = new Set();
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (text) => {
    const clean = collapseJsxText(text);
    if (clean && looksReadable(clean)) found.add(clean);
  };

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxText(node)) {
      const text = collapseJsxText(decodeEntities(node.text)).replace(/\u00a0/g, " ");
      if (text && /[A-Za-z]/.test(text)) found.add(text);
      return;
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText();
      if (SKIP_ATTRIBUTES.has(name) || name.startsWith("on") && name.length > 2 && name[2] === name[2].toUpperCase()) {
        // still look inside expressions of event handlers (they can set error messages)
        if (!name.startsWith("on")) return;
      }
      if (node.initializer && ts.isStringLiteral(node.initializer)) {
        // known text attributes, plus any prop of our own components that holds a sentence
        // or label (intro=, desc=, emptyText=...); looksReadable keeps tokens like tone="gold" out
        if (READABLE_ATTRIBUTES.has(name) || name.startsWith("aria-") || !SKIP_ATTRIBUTES.has(name)) add(node.initializer.text);
        return;
      }
    }
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && node.expression && SKIP_CALLEES.test(calleeName(node))) return;
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.getText().replace(/["']/g, "");
      if (["className", "queryKey", "method", "href", "id", "key", "type", "status", "code", "role", "icon", "color", "theme", "font", "path", "url", "value"].includes(key)) {
        // values of these are machine-facing; but `value` in option lists is too, labels sit in `label`
        return;
      }
      // a label is always for people, even one lowercase word ({ value: n, label: "ratings" })
      if (["label", "title", "hint", "description"].includes(key) && ts.isStringLiteral(node.initializer) && /[A-Za-z]{2,}/.test(node.initializer.text)) {
        found.add(collapseJsxText(node.initializer.text));
        return;
      }
    }
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(node.operatorToken.kind)) return;
    if (ts.isCaseClause(node)) {
      node.statements.forEach(visit);
      return;
    }
    if (ts.isStringLiteral(node)) {
      // object keys aren't text
      if (ts.isPropertyAssignment(node.parent) && node.parent.name === node) return;
      if (ts.isElementAccessExpression(node.parent)) return;
      add(node.text);
      return;
    }
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      if (ts.isTaggedTemplateExpression(node.parent)) return;
      const pattern = templateToPattern(node);
      const literal = pattern.replace(/\{\d+\}/g, "");
      if (looksReadable(collapseJsxText(literal)) || (/\{\d+\}/.test(pattern) && /[A-Za-z]{2,}/.test(literal) && /\s/.test(literal))) {
        const clean = collapseJsxText(pattern);
        if (!/^\{\d+\}$/.test(clean) && !/^[\s{}\d/:?&=.-]*$/.test(literal) && !/var\(--|^\/|https?:/.test(clean) && looksReadable(clean)) found.add(clean);
      }
      ts.forEachChild(node, visit);
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return found;
}

// Text the backend sends that people read: notification titles and bodies, and API error
// messages the app shows as they are.
const SERVICE_PROPS = new Set(["title", "body", "message", "error"]);

export function extractServiceText(fileName, code) {
  const found = new Set();
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const take = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (looksReadable(node.text)) found.add(collapseJsxText(node.text));
    } else if (ts.isTemplateExpression(node)) {
      const pattern = collapseJsxText(templateToPattern(node));
      if (/[A-Za-z]{2,}.*\s/.test(pattern.replace(/\{\d+\}/g, ""))) found.add(pattern);
    } else if (ts.isConditionalExpression(node)) {
      take(node.whenTrue);
      take(node.whenFalse);
    } else if (ts.isParenthesizedExpression(node)) {
      take(node.expression);
    }
  };
  const visit = (node) => {
    if (ts.isPropertyAssignment(node) && SERVICE_PROPS.has(node.name.getText().replace(/["']/g, ""))) take(node.initializer);
    // a service's own error classes carry messages meant for the user: new ClipError(409, "...").
    // A plain new Error("...") is internal (config, upstream failures) and is left out.
    if (ts.isNewExpression(node) && /^[A-Z]\w+Error$/.test(node.expression.getText())) for (const arg of node.arguments ?? []) take(arg);
    // a shared user-facing message kept in a constant: const RECORDING_GONE = "..." (not long prompts)
    if (
      ts.isVariableDeclaration(node) &&
      /^[A-Z][A-Z0-9_]+$/.test(node.name.getText()) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      node.initializer.text.length <= 200
    ) {
      take(node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

// The expertise catalog (subjects, exams, levels) is seeded by user-service migrations.
export function extractTaxonomy(sql) {
  const found = new Set();
  // comments first: an apostrophe in one ("doesn't") would throw the quote pairing off
  const code = sql.replace(/--[^\n]*/g, "");
  for (const match of code.matchAll(/'((?:[^']|'')+)'/g)) {
    const text = match[1].replace(/''/g, "'");
    if (looksReadable(text)) found.add(collapseJsxText(text));
  }
  return found;
}

function main() {
  const all = new Set(EXTRA);
  const migrations = path.resolve(ROOT, "..", "user-service", "migrations");
  if (fs.existsSync(migrations)) {
    for (const file of fs.readdirSync(migrations).filter((f) => f.endsWith(".sql"))) {
      const sql = fs.readFileSync(path.join(migrations, file), "utf8");
      if (/expertise_(types|levels)/.test(sql)) for (const s of extractTaxonomy(sql)) all.add(s);
    }
  }
  const servicesRoot = path.resolve(ROOT, "..");
  for (const service of fs.readdirSync(servicesRoot)) {
    const src = path.join(servicesRoot, service, "src");
    if (service === "web" || !service.endsWith("-service") || !fs.existsSync(src)) continue;
    for (const file of walk(src)) {
      for (const s of extractServiceText(file, fs.readFileSync(file, "utf8"))) all.add(s);
    }
  }
  for (const file of walk(SRC)) {
    if (file.includes(`${path.sep}i18n${path.sep}`)) continue; // keyed dictionaries carry their own translations
    for (const s of extractFromSource(file, fs.readFileSync(file, "utf8"))) all.add(s);
  }
  const list = [...all].sort((a, b) => a.localeCompare(b));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(list, null, 1) + "\n");
  console.log(`${list.length} strings -> ${path.relative(ROOT, OUT)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
