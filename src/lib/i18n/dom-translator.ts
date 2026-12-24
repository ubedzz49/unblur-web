// Shows the page in the chosen language by swapping English text for its translation right in
// the DOM, the way website translation layers do. The app's components stay in plain English;
// scripts/i18n-extract.mjs collects every string and scripts/i18n-translate.mjs translates them
// into public/i18n/<code>.json.
//
// Why at the DOM and not with a t() call around every string: a lot of the text comes from
// option lists, error messages and helpers outside components, and from third-party UI (the
// call controls). Translating what is actually on screen covers all of it, and anything the
// catalog misses simply stays English instead of breaking.
//
// Never translated: anything inside translate="no" (names, user posts, ids), form values,
// code, and the whiteboard (Excalidraw translates its own UI).

export type Catalog = Record<string, string>;
export type Translate = (text: string) => string | null;

const SLOT = /\{(\d+)\}/g;
const ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"] as const;
const SKIP_SELECTOR = '[translate="no"], script, style, noscript, textarea, code, pre, .excalidraw, [contenteditable="true"]';

function normalise(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Builds the lookup for one language. Keys with {0}-style slots match any text of that shape
// ("{0} min left" matches "12 min left"); the slot values are carried over, and translated too
// when they are themselves a known string.
export function buildTranslator(catalog: Catalog): Translate {
  const exact = new Map<string, string>();
  const patterns: { regex: RegExp; target: string; weight: number; structural: boolean }[] = [];
  for (const [source, target] of Object.entries(catalog)) {
    if (!target) continue;
    const key = normalise(source);
    if (/\{\d+\}/.test(key)) {
      const regex = new RegExp(
        "^" + key.split(SLOT).map((part, i) => (i % 2 === 1 ? `(?<s${part}>.+?)` : escapeRegExp(part))).join("") + "$",
        "s",
      );
      const fixed = key.replace(SLOT, "");
      // "{0} ({1})" has no words of its own: it only helps when a slot is a known string
      patterns.push({ regex, target, weight: fixed.length, structural: !/\p{L}/u.test(fixed) });
    } else {
      exact.set(key, target);
    }
  }
  // the most specific pattern (most fixed text) wins
  patterns.sort((a, b) => b.weight - a.weight);

  return (text: string) => {
    const key = normalise(text);
    if (!key || !/\p{L}/u.test(key)) return null;
    const hit = exact.get(key);
    if (hit !== undefined) return hit;
    for (const { regex, target, structural } of patterns) {
      const match = regex.exec(key);
      if (!match?.groups) continue;
      let translatedSlot = false;
      const result = target.replace(SLOT, (whole, n: string) => {
        const value = match.groups?.[`s${n}`];
        if (value === undefined) return whole;
        const hit = exact.get(normalise(value));
        if (hit !== undefined) translatedSlot = true;
        return hit ?? value;
      });
      if (structural && !translatedSlot) continue;
      return result;
    }
    return null;
  };
}

// Keeps the original spacing around a translated string, so "Hello " + {name} still reads well.
function withSameSpacing(original: string, translated: string): string {
  const lead = /^\s*/.exec(original)?.[0] ?? "";
  const trail = /\s*$/.exec(original)?.[0] ?? "";
  return lead + translated + trail;
}

interface Shown {
  source: string;
  shown: string;
}

export class DomTranslator {
  private observer: MutationObserver | null = null;
  private texts = new Map<Text, Shown>();
  private attrs = new Map<Element, Map<string, Shown>>();

  constructor(
    private root: Element,
    private translate: Translate,
  ) {}

  start() {
    this.translateTree(this.root);
    this.observer = new MutationObserver((records) => this.onMutations(records));
    this.observer.observe(this.root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRIBUTES],
    });
  }

  // Stops and puts the English back.
  stop() {
    this.observer?.disconnect();
    this.observer = null;
    for (const [node, { source, shown }] of this.texts) {
      if (node.nodeValue === shown) node.nodeValue = source;
    }
    for (const [el, byName] of this.attrs) {
      for (const [name, { source, shown }] of byName) {
        if (el.getAttribute(name) === shown) el.setAttribute(name, source);
      }
    }
    this.texts.clear();
    this.attrs.clear();
  }

  private onMutations(records: MutationRecord[]) {
    for (const record of records) {
      if (record.type === "characterData" && record.target.nodeType === Node.TEXT_NODE) {
        this.translateText(record.target as Text);
      } else if (record.type === "attributes" && record.attributeName) {
        this.translateAttribute(record.target as Element, record.attributeName);
      } else {
        record.addedNodes.forEach((node) => this.translateTree(node));
      }
    }
    if (this.texts.size > 5000) this.forgetDetached();
  }

  private translateTree(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      this.translateText(node as Text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (el.closest(SKIP_SELECTOR)) return;
    this.translateAttributes(el);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.nodeType === Node.ELEMENT_NODE && (n as Element).matches(SKIP_SELECTOR)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) this.translateText(n as Text);
      else this.translateAttributes(n as Element);
    }
  }

  private translateText(node: Text) {
    const current = node.nodeValue ?? "";
    const known = this.texts.get(node);
    if (known && known.shown === current) return; // our own write, or unchanged
    if (node.parentElement?.closest(SKIP_SELECTOR)) return;
    const translated = this.translate(current);
    if (translated === null) {
      this.texts.delete(node);
      return;
    }
    const shown = withSameSpacing(current, translated);
    this.texts.set(node, { source: current, shown });
    if (shown !== current) node.nodeValue = shown;
  }

  private translateAttributes(el: Element) {
    for (const name of ATTRIBUTES) if (el.hasAttribute(name)) this.translateAttribute(el, name);
  }

  private translateAttribute(el: Element, name: string) {
    const current = el.getAttribute(name);
    if (current === null) return;
    const byName = this.attrs.get(el) ?? new Map<string, Shown>();
    const known = byName.get(name);
    if (known && known.shown === current) return;
    if (el.closest(SKIP_SELECTOR)) return;
    const translated = this.translate(current);
    if (translated === null) return;
    byName.set(name, { source: current, shown: translated });
    this.attrs.set(el, byName);
    if (translated !== current) el.setAttribute(name, translated);
  }

  private forgetDetached() {
    for (const node of this.texts.keys()) if (!node.isConnected) this.texts.delete(node);
    for (const el of this.attrs.keys()) if (!el.isConnected) this.attrs.delete(el);
  }
}
