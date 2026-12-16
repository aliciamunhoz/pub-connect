import type { Language } from '../types'
import { en } from './en'
import { pt } from './pt'
import type { MessageKey, Messages } from './pt'

export type { MessageKey } from './pt'

/** Valores trocados nos marcadores `{nome}` de um texto. */
export type MessageVars = Record<string, string | number>

/** Função de tradução: recebe a chave e, se o texto tiver marcadores, os valores. */
export type TranslateFn = (key: MessageKey, vars?: MessageVars) => string

/** Função de tradução com plural: usa `one` quando `count` é 1 e `many` nos outros casos. */
export type TranslatePluralFn = (count: number, one: MessageKey, many: MessageKey, vars?: MessageVars) => string

/** Dicionário de cada idioma. */
const DICTIONARIES: Record<Language, Messages> = { pt, en }

/** Idiomas do seletor PT | EN: código, rótulo curto e nome completo (lido pelo leitor de ecrã). */
export const LANGUAGES: { value: Language; label: string; name: string }[] = [
  { value: 'pt', label: 'PT', name: 'Português' },
  { value: 'en', label: 'EN', name: 'English' },
]

/** Valor do atributo `lang` do `<html>` para cada idioma. */
export const HTML_LANG: Record<Language, string> = { pt: 'pt-PT', en: 'en' }

/** Chave do `localStorage` com o idioma escolhido antes do login (ou sem conta). */
export const LANGUAGE_KEY = 'upb-connect:language'

/** Devolve o texto da chave no idioma pedido, com os marcadores `{nome}` substituídos. */
export function translate(language: Language, key: MessageKey, vars?: MessageVars): string {
  const text = DICTIONARIES[language][key]
  if (!vars) return text
  // Troca cada `{nome}` pelo valor; um marcador sem valor fica como está, para o erro se notar.
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match))
}

/**
 * Escolhe o texto no singular ou no plural conforme `count` e traduz; `{count}` fica disponível no texto.
 * Ex.: `translatePlural('pt', 3, 'x.um', 'x.varios')` → "3 membros".
 */
export function translatePlural(
  language: Language,
  count: number,
  one: MessageKey,
  many: MessageKey,
  vars?: MessageVars,
): string {
  return translate(language, count === 1 ? one : many, { count, ...vars })
}

/** Idioma atual para código fora do React (ex.: formatação de datas). Atualizado pelo `LanguageProvider`. */
let currentLanguage: Language = 'pt'

/** Muda o idioma usado pelo código fora do React. Só o `LanguageProvider` deve chamar. */
export function setCurrentLanguage(language: Language): void {
  currentLanguage = language
}

/** Idioma atual, para código fora do React. */
export function getCurrentLanguage(): Language {
  return currentLanguage
}

/** Traduz no idioma atual, para código fora do React. Nos componentes, usar `useLanguage().t`. */
export function t(key: MessageKey, vars?: MessageVars): string {
  return translate(currentLanguage, key, vars)
}

/** Plural no idioma atual, para código fora do React. Nos componentes, usar `useLanguage().tc`. */
export function tc(count: number, one: MessageKey, many: MessageKey, vars?: MessageVars): string {
  return translatePlural(currentLanguage, count, one, many, vars)
}

/**
 * Opção de uma lista (chips, separadores, selects) com o rótulo traduzido no momento em que é lido (getter).
 * Assim as listas podem continuar a ser constantes e mudam de idioma sem alterar quem as usa.
 */
export function option<V extends string>(value: V, key: MessageKey): { value: V; label: string } {
  return {
    value,
    get label() {
      return t(key)
    },
  }
}

/** Lê o idioma guardado no `localStorage`; sem valor válido usa português. */
export function readStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY)
    return stored === 'en' || stored === 'pt' ? stored : 'pt'
  } catch {
    // `localStorage` indisponível (ex.: modo privado restrito): fica em português.
    return 'pt'
  }
}

/** Guarda o idioma no `localStorage`, para o login abrir no último idioma usado. */
export function writeStoredLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language)
  } catch {
    return
  }
}
