import type { AcademicEvent, RegistrationStatus } from '../types'
import { formatDate, formatTime, joinMeta } from '../utils/format'
import { csvBlob, pdfBlob, xlsxBlob } from '../utils/exportFiles'
import { cursoLabel } from './participantes'
import type { Participante } from './participantes'
import { slugify } from './utils'
import { t, tc } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'

/** Formatos de ficheiro disponíveis na exportação de participantes. */
export type FormatoExportacao = 'xlsx' | 'csv' | 'pdf'

/** Colunas que o utilizador pode escolher incluir. */
export type ColunaExportacao = 'nome' | 'curso' | 'data' | 'estado'

/** Opções de formato mostradas no ecrã de exportação. */
export const FORMATOS_EXPORTACAO: { value: FormatoExportacao; label: string; short: string }[] = [
  { value: 'xlsx', label: 'Excel (.xlsx)', short: 'Excel' },
  { value: 'csv', label: 'CSV', short: 'CSV' },
  { value: 'pdf', label: 'PDF', short: 'PDF' },
]

/** Coluna com rótulo e cabeçalho lidos na hora (getters), para seguirem o idioma atual. */
function coluna(value: ColunaExportacao, labelKey: MessageKey, headerKey: MessageKey) {
  return {
    value,
    get label() {
      return t(labelKey)
    },
    get header() {
      return t(headerKey)
    },
  }
}

/** Opções de colunas, com o cabeçalho usado no ficheiro. */
export const COLUNAS_EXPORTACAO: { value: ColunaExportacao; label: string; header: string }[] = [
  coluna('nome', 'exportar.colNome', 'exportar.colNome'),
  coluna('curso', 'exportar.colCurso', 'exportar.colCurso'),
  coluna('data', 'exportar.colData', 'exportar.colData'),
  coluna('estado', 'exportar.colEstadoLabel', 'exportar.colEstado'),
]

/** Texto de cada estado de inscrição no ficheiro. */
const ESTADO: Partial<Record<RegistrationStatus, MessageKey>> = {
  pendente: 'exportar.porValidar',
  confirmada: 'exportar.confirmado',
  'lista-espera': 'exportar.espera',
}

/** Valor de uma célula para um participante e uma coluna. */
function celula({ registration, user }: Participante, coluna: ColunaExportacao): string {
  if (coluna === 'nome') return user.name
  if (coluna === 'curso') return cursoLabel(user)
  if (coluna === 'data') return joinMeta(formatDate(registration.registeredAt), formatTime(registration.registeredAt))
  // Coluna de estado: junta a presença quando já foi registada.
  const key = ESTADO[registration.status]
  const estado = key ? t(key) : registration.status
  return registration.attendance === 'presente' ? t('exportar.presente', { status: estado }) : estado
}

/** Tabela a exportar: cabeçalho e uma linha por participante, só com as colunas escolhidas. */
export function linhasExportacao(rows: Participante[], colunas: ColunaExportacao[]): string[][] {
  // Mantém a ordem definida em COLUNAS_EXPORTACAO, seja qual for a ordem da escolha.
  const escolhidas = COLUNAS_EXPORTACAO.filter((coluna) => colunas.includes(coluna.value))
  return [
    escolhidas.map((coluna) => coluna.header),
    ...rows.map((row) => escolhidas.map((coluna) => celula(row, coluna.value))),
  ]
}

/** É preciso escolher pelo menos uma coluna. */
export function validarExportacao(colunas: ColunaExportacao[]): string | undefined {
  return colunas.length === 0 ? t('exportar.erroColuna') : undefined
}

/** Gera o ficheiro (XLSX, CSV ou PDF) e o nome com que é descarregado. */
export function ficheiroExportacao(
  event: AcademicEvent,
  rows: Participante[],
  formato: FormatoExportacao,
  colunas: ColunaExportacao[],
): { blob: Blob; filename: string } {
  const erro = validarExportacao(colunas)
  if (erro) throw new Error(erro.replace(/^(Erro|Error): /, ''))
  const linhas = linhasExportacao(rows, colunas)
  // O nome do ficheiro usa o título do evento sem acentos nem espaços.
  const filename = `${t('exportar.ficheiro')}-${slugify(event.title)}.${formato}`
  if (formato === 'csv') return { blob: csvBlob(linhas), filename }
  if (formato === 'xlsx') return { blob: xlsxBlob(t('exportar.folha'), linhas), filename }
  // Só o PDF tem título e subtítulo; CSV e XLSX levam apenas a tabela.
  const subtitle = joinMeta(
    formatDate(event.date),
    formatTime(event.date),
    tc(rows.length, 'exportar.participantes.um', 'exportar.participantes.varios'),
  )
  return { blob: pdfBlob({ title: event.title, subtitle, rows: linhas }), filename }
}
