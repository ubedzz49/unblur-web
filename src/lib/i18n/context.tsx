"use client";

import { Fragment, createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_LOCALE, findLocale, RTL_LOCALES } from "./locales";
import { DICTIONARIES, TranslationKey } from "./dictionaries";
import { DomTranslator, buildTranslator, type Catalog } from "./dom-translator";
import { LOCALE_STORAGE_KEY } from "./intl-locale";

interface I18nContextValue {
  localeCode: string;
  t: (key: TranslationKey) => string;
  setLocale: (code: string) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function loadLocaleCode(): string {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  return window.localStorage.getItem(LOCALE_STORAGE_KEY) ?? DEFAULT_LOCALE;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [localeCode, setLocaleCode] = useState(() => loadLocaleCode());

  useEffect(() => {
    document.documentElement.lang = localeCode;
    document.documentElement.dir = RTL_LOCALES.has(localeCode) ? "rtl" : "ltr";
  }, [localeCode]);

  // Everything not covered by a t() key is translated on the page itself (see dom-translator.ts).
  useEffect(() => {
    if (localeCode === DEFAULT_LOCALE) return;
    let translator: DomTranslator | null = null;
    let cancelled = false;
    loadCatalog(localeCode)
      .then((catalog) => {
        if (cancelled) return;
        translator = new DomTranslator(document.documentElement, buildTranslator(catalog));
        translator.start();
      })
      .catch(() => {
        // no catalog (offline, or a language still being translated): the page stays in English
      });
    return () => {
      cancelled = true;
      translator?.stop();
    };
  }, [localeCode]);

  function setLocale(code: string) {
    const locale = findLocale(code);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale.code);
    setLocaleCode(locale.code);
  }

  function t(key: TranslationKey): string {
    const dict = DICTIONARIES[localeCode] ?? DICTIONARIES[DEFAULT_LOCALE];
    return dict[key] ?? DICTIONARIES[DEFAULT_LOCALE][key] ?? key;
  }

  // keyed by language: switching remounts the page so dates and keyed text re-render in it
  return (
    <I18nContext.Provider value={{ localeCode, t, setLocale }}>
      <Fragment key={localeCode}>{children}</Fragment>
    </I18nContext.Provider>
  );
}

const catalogs = new Map<string, Promise<Catalog>>();

// Catalogs are static files (public/i18n/<code>.json), fetched once per language per visit.
function loadCatalog(code: string): Promise<Catalog> {
  let pending = catalogs.get(code);
  if (!pending) {
    pending = fetch(`/i18n/${code}.json`).then((res) => {
      if (!res.ok) throw new Error(`catalog ${code}: ${res.status}`);
      return res.json() as Promise<Catalog>;
    });
    pending.catch(() => catalogs.delete(code));
    catalogs.set(code, pending);
  }
  return pending;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useTranslation must be used within I18nProvider");
  return ctx;
}
