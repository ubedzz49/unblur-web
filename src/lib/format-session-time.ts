import { intlLocale } from "@/lib/i18n/intl-locale";

// One readable format for a session's start time across pages, e.g. "Thu, 24 Dec, 8:32 pm"
// (in the viewer's locale), instead of the raw locale string with seconds.
export function formatSessionTime(iso: string): string {
  return new Date(iso).toLocaleString(intlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
