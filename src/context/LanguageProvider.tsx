import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { atualizarIdioma } from '../data/estudante'
import { useDb } from '../data/useDb'
import {
  HTML_LANG,
  readStoredLanguage,
  setCurrentLanguage,
  translate,
  translatePlural,
  writeStoredLanguage,
} from '../i18n/translate'
import type { MessageKey, MessageVars } from '../i18n/translate'
import type { Language } from '../types'
import { LanguageContext } from './languageContext'
import type { LanguageApi } from './languageContext'
import { useSession } from './useSession'

/**
 * Decide o idioma da interface e disponibiliza a tradução a toda a app.
 * Com sessão iniciada usa o idioma guardado no utilizador (o mesmo que o perfil mostra);
 * sem sessão usa o último idioma escolhido neste navegador.
 */
function LanguageProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const { db } = useDb()
  const [storedLanguage, setStoredLanguage] = useState<Language>(readStoredLanguage)
  // Lê o utilizador dos dados atuais, e não da sessão, para refletir logo uma mudança feita no perfil.
  const userLanguage = user ? db?.users.find((item) => item.id === user.id)?.language : undefined
  const language = userLanguage ?? storedLanguage

  // Atualizado durante a renderização (e não num efeito) para os filhos já formatarem datas no idioma novo.
  setCurrentLanguage(language)

  useEffect(() => {
    // O atributo `lang` diz ao leitor de ecrã e ao navegador em que idioma está o texto.
    document.documentElement.lang = HTML_LANG[language]
  }, [language])

  // Se o idioma do utilizador mudar (ex.: pelo perfil), passa a ser também o do navegador, para depois do logout
  // o login continuar nesse idioma. Ajusta o estado durante a renderização, como o React recomenda, em vez de num efeito.
  const [syncedUserLanguage, setSyncedUserLanguage] = useState(userLanguage)
  if (userLanguage && userLanguage !== syncedUserLanguage) {
    setSyncedUserLanguage(userLanguage)
    setStoredLanguage(userLanguage)
  }

  useEffect(() => {
    // Gravar no `localStorage` é um efeito externo, por isso fica aqui.
    if (userLanguage) writeStoredLanguage(userLanguage)
  }, [userLanguage])

  const setLanguage = useCallback(
    async (next: Language) => {
      // Guarda sempre no navegador, para o login abrir no último idioma usado.
      setStoredLanguage(next)
      writeStoredLanguage(next)
      // Com sessão, grava também no utilizador (fica igual ao idioma preferido do perfil).
      if (user) await atualizarIdioma(user.id, next)
    },
    [user],
  )

  const t = useCallback((key: MessageKey, vars?: MessageVars) => translate(language, key, vars), [language])

  const tc = useCallback(
    (count: number, one: MessageKey, many: MessageKey, vars?: MessageVars) =>
      translatePlural(language, count, one, many, vars),
    [language],
  )

  const api = useMemo<LanguageApi>(() => ({ language, setLanguage, t, tc }), [language, setLanguage, t, tc])

  return <LanguageContext.Provider value={api}>{children}</LanguageContext.Provider>
}

export default LanguageProvider
