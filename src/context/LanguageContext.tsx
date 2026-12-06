import * as React from 'react';

export type AppLanguage = 'fr' | 'ar';

interface LanguageContextValue {
  lang: AppLanguage;
  isArabic: boolean;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
}

const STORAGE_KEY = 'clean_arch_lang';

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: 'fr',
  isArabic: false,
  setLang: () => {},
  toggleLang: () => {},
});

function readInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'fr';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'fr') return saved;
  } catch {
    // ignore storage errors
  }
  return 'fr';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<AppLanguage>(readInitialLanguage);

  const setLang = React.useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = React.useCallback(() => {
    setLang(lang === 'ar' ? 'fr' : 'ar');
  }, [lang, setLang]);

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const value = React.useMemo<LanguageContextValue>(
    () => ({
      lang,
      isArabic: lang === 'ar',
      setLang,
      toggleLang,
    }),
    [lang, setLang, toggleLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return React.useContext(LanguageContext);
}
