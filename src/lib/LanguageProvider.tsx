"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  createTranslator,
  isLanguage,
  type Language,
  type Translator,
} from "./i18n";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  // t(key), t(key, { values }) and t.plural(base, count); see i18n.ts.
  t: Translator;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLanguage = DEFAULT_LANGUAGE,
}: {
  children: React.ReactNode;
  // The request's language, worked out by the root layout from
  // Accept-Language. Server and browser start from it, so the markup matches
  // on hydration; the stored preference is applied in the effect below.
  initialLanguage?: Language;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  useEffect(() => {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) {
      setLanguageState(stored);
      return;
    }
    // navigator.language is a full tag, so a browser reporting de-AT or de-CH
    // resolves to de the same way en-US resolves to en.
    const browser = navigator.language.split("-")[0];
    if (isLanguage(browser)) setLanguageState(browser);
  }, []);

  // Keep the document tag honest whatever moved the language: the stored
  // preference, the browser, the org, or the picker. Screen readers and
  // hyphenation read this, and German is where a wrong lang starts to show.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  }, []);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: createTranslator(language),
    }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage outside LanguageProvider");
  return context;
}

// Convenience for components that only need the translate function.
export function useT(): Translator {
  return useLanguage().t;
}
