import { createContext } from 'react'
import type { TranslateFn, TranslatePluralFn } from '../i18n/translate'
import type { Language } from '../types'

/** O que `useLanguage()` devolve: o idioma atual, a função para o mudar e as funções de tradução. */
export type LanguageApi = {
  language: Language
  // Muda o idioma; com sessão iniciada também o grava no utilizador. Rejeita se a gravação falhar.
  setLanguage: (language: Language) => Promise<void>
  t: TranslateFn
  // Singular ou plural conforme o número (ex.: "1 membro" / "3 membros").
  tc: TranslatePluralFn
}

/** Contexto do idioma. Use `useLanguage()` para aceder. */
export const LanguageContext = createContext<LanguageApi | null>(null)
