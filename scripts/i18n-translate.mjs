// Translates the strings in public/i18n/source.json into every app language, writing
// public/i18n/<code>.json (English text -> translation). Only strings missing from a language's
// file are sent, so re-running after a UI change costs only the new strings, and hand fixes in
// the JSON files are kept.
//
// Uses GitHub Models (GITHUB_MODELS_TOKEN) when it answers, otherwise Cloudflare Workers AI
// (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_AI_TOKEN) with gpt-oss-20b, the cheapest capable model
// there (a full run of ~800 strings into one language is roughly 1k of the 10k free daily neurons).
//
// Usage: GITHUB_MODELS_TOKEN=... node scripts/i18n-translate.mjs [code ...]
// (add LOCAL_LLM_URL to fall back to a local model when Cloudflare is out of allowance)

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DIR = path.join(ROOT, "public", "i18n");
const BATCH = 60;

const LANGUAGES = {
  hi: "Hindi (Devanagari script, natural everyday Hindi as used in Indian apps; keep common English tech words like 'doubt', 'call', 'profile' only where Indian users would say them in English)",
  es: "Spanish (neutral Latin American)",
  pt: "Brazilian Portuguese",
  fr: "French",
  de: "German",
  ja: "Japanese",
  zh: "Simplified Chinese",
  ar: "Modern Standard Arabic",
  id: "Indonesian",
};

const CONTEXT =
  "Unblur is a peer-learning app: someone posts a 'doubt' (a question they're stuck on), people who know the topic offer to help over a short paid video call, and there are group discussions (GDs) and seminars. The audience ranges from school kids to working professionals, so the tone is warm, plain and encouraging.";

function prompt(language, strings) {
  return [
    {
      role: "system",
      content: `You translate user-interface text for a web app into ${language}. ${CONTEXT}
Rules:
- Translate every string. Keep the meaning, tone and length close to the English; buttons and labels stay short.
- Keep placeholders like {0} and {1} exactly as they are, the same count, moved to wherever the grammar needs them.
- Keep emoji, numbers, symbols (₹, %, ·, →), URLs and the product name "Unblur" unchanged.
- A string that is a fragment (like "min ·" or "asked by") is part of a longer sentence; translate it so it still fits.
- The input is a JSON object of numbered strings. Reply with only a JSON object with the same numbers, each mapped to its translation.`,
    },
    { role: "user", content: JSON.stringify(strings) },
  ];
}

async function viaGitHub(messages) {
  const token = process.env.GITHUB_MODELS_TOKEN;
  if (!token) throw Object.assign(new Error("no GITHUB_MODELS_TOKEN"), { fallback: true });
  const res = await fetch("https://models.github.ai/inference/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-4.1-mini", messages, temperature: 0.2, response_format: { type: "json_object" } }),
  });
  if (res.status === 429 || res.status >= 500) throw Object.assign(new Error(`github ${res.status}`), { fallback: true });
  const body = await res.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw Object.assign(new Error(`github answered ${res.status} ${body.slice(0, 40).trim()}`), { fallback: true });
  }
  if (!res.ok) throw new Error(`github ${res.status}: ${body.slice(0, 300)}`);
  return data.choices[0].message.content;
}

async function viaCloudflare(messages) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_AI_TOKEN;
  if (!account || !token) throw new Error("no Cloudflare credentials");
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ model: "@cf/openai/gpt-oss-20b", reasoning_effort: "low", messages, max_tokens: 12000 }),
  });
  if (!res.ok) throw new Error(`cloudflare ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).choices[0].message.content;
}

// Last resort when the Cloudflare daily allowance is used up: any OpenAI-compatible server, such
// as Ollama on this machine (LOCAL_LLM_URL=http://localhost:11434/v1/chat/completions,
// LOCAL_LLM_MODEL=qwen2.5:7b). Smaller models translate a little less naturally, so the hosted
// models stay first.
async function viaLocal(messages) {
  const url = process.env.LOCAL_LLM_URL;
  if (!url) throw new Error("no LOCAL_LLM_URL");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.LOCAL_LLM_MODEL || "qwen2.5:7b", messages, temperature: 0.2 }),
  });
  if (!res.ok) throw new Error(`local model ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).choices[0].message.content;
}

function parseReply(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  // models sometimes put raw control characters (tabs, direction marks) inside strings
  return JSON.parse(text.slice(start, end + 1).replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f]/g, ""));
}

const slots = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join(",");

// A translation is kept only if it carries the same {n} slots as the English.
export function acceptable(source, target) {
  return typeof target === "string" && target.trim() !== "" && slots(source) === slots(target);
}

let gitHubWorks = true;
let cloudflareWorks = true;

// Strings go out numbered ({"1": "...", ...}) so the reply can't garble the English keys, and
// with straight double quotes swapped for curly ones, which models otherwise forget to escape.
function curly(text) {
  let open = true;
  return text.replace(/"/g, () => ((open = !open) ? "\u201d" : "\u201c"));
}

async function askModel(language, strings) {
  const numbered = Object.fromEntries(strings.map((s, i) => [String(i + 1), curly(s)]));
  const messages = prompt(language, numbered);
  let reply;
  if (gitHubWorks) {
    try {
      reply = await viaGitHub(messages);
    } catch (err) {
      if (!err.fallback) throw err;
      console.log(`  (${err.message}; using Cloudflare from here on)`);
      gitHubWorks = false;
    }
  }
  if (reply === undefined && cloudflareWorks) {
    try {
      reply = await viaCloudflare(messages);
    } catch (err) {
      if (!process.env.LOCAL_LLM_URL || !/cloudflare 429|no Cloudflare/.test(err.message)) throw err;
      console.log(`  (${err.message.slice(0, 60)}; using the local model from here on)`);
      cloudflareWorks = false;
    }
  }
  if (reply === undefined) reply = await viaLocal(messages);
  const parsed = parseReply(reply);
  return Object.fromEntries(strings.map((s, i) => [s, parsed[String(i + 1)]]));
}

// A reply that isn't valid JSON is retried in halves, down to single strings.
async function translateBatch(language, strings) {
  try {
    return await askModel(language, strings);
  } catch (err) {
    if (strings.length === 1 || !(err instanceof SyntaxError)) throw err;
    const mid = Math.ceil(strings.length / 2);
    const [a, b] = await Promise.all([
      translateBatch(language, strings.slice(0, mid)).catch(() => ({})),
      translateBatch(language, strings.slice(mid)).catch(() => ({})),
    ]);
    return { ...a, ...b };
  }
}

async function main() {
  const source = JSON.parse(fs.readFileSync(path.join(DIR, "source.json"), "utf8"));
  const codes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LANGUAGES);
  for (const code of codes) {
    const file = path.join(DIR, `${code}.json`);
    const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    const missing = source.filter((s) => !acceptable(s, done[s]));
    console.log(`${code}: ${missing.length} to translate`);
    for (let i = 0; i < missing.length; i += BATCH) {
      const batch = missing.slice(i, i + BATCH);
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const out = await translateBatch(LANGUAGES[code], batch);
          let kept = 0;
          for (const s of batch) {
            if (acceptable(s, out[s])) {
              done[s] = out[s];
              kept++;
            }
          }
          console.log(`  ${code} ${i + batch.length}/${missing.length} (kept ${kept}/${batch.length})`);
          break;
        } catch (err) {
          console.log(`  ${code} batch ${i} attempt ${attempt} failed: ${err.message}`);
          await new Promise((r) => setTimeout(r, 5000 * attempt));
        }
      }
      // keep only strings still in the app, sorted, after every batch so a crash loses nothing
      const ordered = Object.fromEntries(source.filter((s) => done[s] !== undefined).map((s) => [s, done[s]]));
      fs.writeFileSync(file, JSON.stringify(ordered, null, 1) + "\n");
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
