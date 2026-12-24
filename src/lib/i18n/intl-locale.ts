// The locale for dates, times and relative times: the app's chosen language (not the
// browser's), so a page in Hindi doesn't show "Thu, 24 Dec". English uses Indian English, the
// app's home market: day before month, 12-hour clock with am/pm.
const INTL_LOCALES: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  es: "es-419",
  pt: "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
  ja: "ja-JP",
  zh: "zh-CN",
  ar: "ar-EG",
  id: "id-ID",
};

export const LOCALE_STORAGE_KEY = "unblur:locale";

export function intlLocaleFor(code: string | null | undefined): string {
  return (code && INTL_LOCALES[code]) || INTL_LOCALES.en;
}

export function intlLocale(): string {
  if (typeof window === "undefined") return INTL_LOCALES.en;
  return intlLocaleFor(window.localStorage.getItem(LOCALE_STORAGE_KEY));
}
