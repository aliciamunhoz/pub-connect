import { useContext } from 'react'
import { LanguageContext } from './languageContext'

/** Dá acesso ao idioma atual e à função `t` de tradução. Tem de ser usado dentro do `LanguageProvider`. */
export function useLanguage() {
  const context = useContext(LanguageContext)
  // Sem provider, falha cedo com uma mensagem clara em vez de um erro difícil de perceber.
  if (!context) throw new Error('useLanguage tem de ser usado dentro de <LanguageProvider>')
  return context
}
