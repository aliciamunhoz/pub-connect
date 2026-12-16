import type { AppData } from '../types'
import { t } from '../i18n/translate'

/**
 * Endpoint do plugin `server/jsonDb.ts`, que lê e grava o `public/data.json`.
 * É a única base de dados da app e só existe com `npm run dev`.
 */
const API_URL = '/api/db'

/** Evento disparado na janela sempre que os dados mudam. */
const DB_CHANGE_EVENT = 'upb-connect:db-change'

/** Canal usado para avisar os outros separadores de que os dados mudaram. */
const DB_CHANNEL = 'upb-connect:db'

/** Cópia em memória dos dados, para não voltar a pedir ao servidor em cada ecrã. */
let cache: AppData | null = null

/** Carregamento em curso, partilhado para que pedidos simultâneos façam um só fetch. */
let pendingLoad: Promise<AppData> | null = null

/** Fila de gravações no ficheiro, para que cheguem ao servidor pela ordem em que foram feitas. */
let writes: Promise<void> = Promise.resolve()

/** `null` em browsers sem `BroadcastChannel`; aí os outros separadores só veem as mudanças ao recarregar. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DB_CHANNEL)

/** Avisa os componentes deste separador de que os dados mudaram. */
function notify(): void {
  window.dispatchEvent(new Event(DB_CHANGE_EVENT))
}

/** Outro separador gravou: descarta a cache para a próxima leitura ir buscar a versão nova. */
channel?.addEventListener('message', () => {
  cache = null
  notify()
})

/**
 * Lê os dados do `public/data.json` através do servidor de dev.
 * Confirma que a resposta é JSON, porque sem o plugin o Vite devolve o `index.html` para rotas desconhecidas.
 */
async function fetchFromFile(): Promise<AppData> {
  const response = await fetch(API_URL, { cache: 'no-store' })
  const json = response.ok && (response.headers.get('content-type') ?? '').includes('application/json')
  if (!json) throw new Error(t('dados.erroLer'))
  return (await response.json()) as AppData
}

/** Envia os dados completos para o servidor de dev, que os grava no `public/data.json`. */
async function writeToFile(body: string): Promise<void> {
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!response.ok) throw new Error(t('dados.erroGuardar', { status: response.status }))
}

/** Devolve uma cópia dos dados. É uma cópia para que as alterações só tenham efeito depois de `saveDb`. */
export async function loadDb(): Promise<AppData> {
  if (!cache) {
    // Se já houver um carregamento em curso, todos esperam pelo mesmo.
    pendingLoad ??= fetchFromFile()
      .then((db) => {
        cache = db
        return db
      })
      .finally(() => {
        pendingLoad = null
      })
    await pendingLoad
  }
  return structuredClone(cache as AppData)
}

/**
 * Grava os dados: atualiza a cache e o ecrã de imediato e depois grava no `public/data.json`.
 * Se a gravação falhar, a cache é descartada e o ecrã volta a mostrar o que está guardado.
 */
export function saveDb(db: AppData): void {
  const body = JSON.stringify(db)
  // A cache guarda uma cópia, para alterações posteriores ao objeto `db` não a afetarem.
  cache = JSON.parse(body) as AppData
  notify()
  // As gravações encadeiam-se, para chegarem ao servidor pela ordem em que foram feitas.
  writes = writes
    .then(() => writeToFile(body))
    // Só depois de gravado é que os outros separadores são avisados.
    .then(() => channel?.postMessage('change'))
    .catch((err: unknown) => {
      console.error(err)
      // Falhou: descarta a cache para o ecrã voltar a mostrar o que está realmente guardado.
      cache = null
      notify()
    })
}

/** Chama `listener` sempre que os dados mudam, neste ou noutro separador. Devolve a função para cancelar. */
export function subscribeDb(listener: () => void): () => void {
  window.addEventListener(DB_CHANGE_EVENT, listener)
  return () => window.removeEventListener(DB_CHANGE_EVENT, listener)
}
