import type { AcademicEvent, RegistrationStatus } from '../types'
import { formatDate, formatTime, joinMeta } from '../utils/format'
import { csvBlob, pdfBlob, xlsxBlob } from '../utils/exportFiles'
import { cursoLabel } from './participantes'
import type { Participante } from './participantes'
import { slugify } from './utils'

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

/** Opções de colunas, com o cabeçalho usado no ficheiro. */
export const COLUNAS_EXPORTACAO: { value: ColunaExportacao; label: string; header: string }[] = [
  { value: 'nome', label: 'Nome', header: 'Nome' },
  { value: 'curso', label: 'Curso', header: 'Curso' },
  { value: 'data', label: 'Data de inscrição', header: 'Data de inscrição' },
  { value: 'estado', label: 'Estado da inscrição', header: 'Estado' },
]

/** Texto de cada estado de inscrição no ficheiro. */
const ESTADO: Partial<Record<RegistrationStatus, string>> = {
  pendente: 'Por validar',
  confirmada: 'Confirmado',
  'lista-espera': 'Lista de espera',
}

/** Valor de uma célula para um participante e uma coluna. */
function celula({ registration, user }: Participante, coluna: ColunaExportacao): string {
  if (coluna === 'nome') return user.name
  if (coluna === 'curso') return cursoLabel(user)
  if (coluna === 'data') return joinMeta(formatDate(registration.registeredAt), formatTime(registration.registeredAt))
  // Coluna de estado: junta a presença quando já foi registada.
  const estado = ESTADO[registration.status] ?? registration.status
  return registration.attendance === 'presente' ? `${estado} · presente` : estado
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
  return colunas.length === 0 ? 'Erro: escolhe pelo menos uma coluna' : undefined
}

/** Gera o ficheiro (XLSX, CSV ou PDF) e o nome com que é descarregado. */
export function ficheiroExportacao(
  event: AcademicEvent,
  rows: Participante[],
  formato: FormatoExportacao,
  colunas: ColunaExportacao[],
): { blob: Blob; filename: string } {
  const erro = validarExportacao(colunas)
  if (erro) throw new Error(erro.replace(/^Erro: /, ''))
  const linhas = linhasExportacao(rows, colunas)
  // O nome do ficheiro usa o título do evento sem acentos nem espaços.
  const filename = `participantes-${slugify(event.title)}.${formato}`
  if (formato === 'csv') return { blob: csvBlob(linhas), filename }
  if (formato === 'xlsx') return { blob: xlsxBlob('Participantes', linhas), filename }
  // Só o PDF tem título e subtítulo; CSV e XLSX levam apenas a tabela.
  const subtitle = joinMeta(
    formatDate(event.date),
    formatTime(event.date),
    rows.length === 1 ? '1 participante' : `${rows.length} participantes`,
  )
  return { blob: pdfBlob({ title: event.title, subtitle, rows: linhas }), filename }
}
