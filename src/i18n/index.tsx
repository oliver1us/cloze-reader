import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { en, type Messages } from './locales/en';
import { es } from './locales/es';
import { pt } from './locales/pt';

const locales = {
  en: { name: 'English', messages: en },
  es: { name: 'Español', messages: es },
  pt: { name: 'Português', messages: pt },
};

type Locale = keyof typeof locales;
const storageKey = 'cloze-reader-interface-language';

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && Object.hasOwn(locales, saved)) return saved as Locale;
  } catch {
    // Storage may be disabled.
  }
  return 'en';
}

const LanguageContext = createContext<{
  locale: Locale;
  t: Messages;
  setLocale: (locale: Locale) => void;
}>({ locale: 'en', t: en, setLocale: () => {} });

export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(initialLocale);
  const t = locales[locale].messages;
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.title;
    try {
      localStorage.setItem(storageKey, locale);
    } catch {
      // Keep the selection for this session.
    }
  }, [locale, t]);

  return <LanguageContext.Provider value={{ locale, t, setLocale }}>{children}</LanguageContext.Provider>;
}

export function LanguageSelect() {
  const { locale, t, setLocale } = useLanguage();
  return (
    <select aria-label={t.interfaceLanguage} value={locale}
      onChange={event => setLocale(event.target.value as Locale)}>
      {Object.entries(locales).map(([code, { name }]) => (
        <option key={code} lang={code} value={code}>{name}</option>
      ))}
    </select>
  );
}
