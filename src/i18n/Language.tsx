import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { translator, type Language } from './labels'
import { simulationCopy } from './simulation'

const PREFERENCE_KEY = 'nexus.language'

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(PREFERENCE_KEY)
    if (saved === 'en' || saved === 'zh') return saved
  } catch {
    // A blocked storage API shouldn't prevent switching languages in this tab.
  }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

function makeCopy(language: Language, setLanguage: (language: Language) => void) {
  return {
    zh: language === 'zh',
    setLanguage,
    t: translator(language),
    ...simulationCopy(language),
  }
}

const LanguageContext = createContext<ReturnType<typeof makeCopy> | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage)
  const copy = useMemo(() => makeCopy(language, setLanguage), [language])
  useLayoutEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
    try {
      localStorage.setItem(PREFERENCE_KEY, language)
    } catch {
      // Continue with the in-memory preference.
    }
  }, [language])
  return <LanguageContext.Provider value={copy}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const copy = useContext(LanguageContext)
  if (!copy) throw new Error('LanguageProvider is missing.')
  return copy
}
