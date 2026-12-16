import { createContext } from 'react'
import type { TranslateFn } from '../i18n/translate'
import type { Language } from '../types'

/** O que `useLanguage()` devolve: o idioma atual, a função para o mudar e a função de tradução. */
export type LanguageApi = {
  language: Language
  // Muda o idioma; com sessão iniciada também o grava no utilizador. Rejeita se a gravação falhar.
  setLanguage: (language: Language) => Promise<void>
  t: TranslateFn
}

/** Contexto do idioma. Use `useLanguage()` para aceder. */
export const LanguageContext = createContext<LanguageApi | null>(null)
