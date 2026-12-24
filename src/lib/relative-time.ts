import { intlLocale } from "@/lib/i18n/intl-locale";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 1000 * 60 * 60 * 24 * 365],
  ["month", 1000 * 60 * 60 * 24 * 30],
  ["week", 1000 * 60 * 60 * 24 * 7],
  ["day", 1000 * 60 * 60 * 24],
  ["hour", 1000 * 60 * 60],
  ["minute", 1000 * 60],
];

const formatters = new Map<string, Intl.RelativeTimeFormat>();

function formatter(): Intl.RelativeTimeFormat {
  const locale = intlLocale();
  let f = formatters.get(locale);
  if (!f) {
    f = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    formatters.set(locale, f);
  }
  return f;
}

export function relativeTime(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();

  for (const [unit, ms] of UNITS) {
    if (Math.abs(diffMs) >= ms) {
      return formatter().format(Math.round(diffMs / ms), unit);
    }
  }
  return "just now";
}
