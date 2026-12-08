import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import en from '../translations/en.json';
import te from '../translations/te.json';
import kn from '../translations/kn.json';
import hi from '../translations/hi.json';
import ta from '../translations/ta.json';
import ur from '../translations/ur.json';
import ml from '../translations/ml.json';
import { DEFAULT_LANGUAGE, getLanguageMeta } from '../data/languages';
import { readLocal, writeLocal, DEMO_LANGUAGE_KEY } from '../services/localStore';

export const LanguageContext = createContext(null);

const dictionaries = { en, te, kn, hi, ta, ur, ml };

function lookup(dictionary, path) {
  return path.split('.').reduce((value, part) => {
    if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, part)) {
      return value[part];
    }
    return undefined;
  }, dictionary);
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = readLocal(DEMO_LANGUAGE_KEY, DEFAULT_LANGUAGE);
    return dictionaries[saved] ? saved : DEFAULT_LANGUAGE;
  });

  useEffect(() => {
    const meta = getLanguageMeta(language);
    document.documentElement.lang = language;
    document.documentElement.dir = meta.dir;
    document.body.dataset.language = language;
    writeLocal(DEMO_LANGUAGE_KEY, language);
  }, [language]);

  const setLanguage = useCallback((code) => {
    if (dictionaries[code]) setLanguageState(code);
  }, []);

  const t = useCallback(
    (path, variables = {}) => {
      let value = lookup(dictionaries[language], path);
      if (value === undefined) value = lookup(dictionaries[en], path);
      if (typeof value !== 'string') return path;
      return value.replace(/\{\{(\w+)\}\}/g, (match, key) =>
        Object.prototype.hasOwnProperty.call(variables, key) ? String(variables[key]) : match,
      );
    },
    [language],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      dir: getLanguageMeta(language).dir,
      languages: dictionaries[language].languages || en.languages,
    }),
    [language, setLanguage, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
