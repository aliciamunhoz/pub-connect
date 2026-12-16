import type { ReactNode } from 'react'
import { t } from '../../i18n/translate'
import './Table.css'

/** Coluna da tabela: cabeçalho e como mostrar o valor de cada linha. */
export type TableColumn<T> = {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  width?: number | string
  emphasis?: boolean
}

/** Props da tabela. `actions` acrescenta uma coluna de ações no fim. */
export type TableProps<T> = {
  caption: string
  columns: TableColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  actions?: (row: T) => ReactNode
  actionsHeader?: ReactNode
  emptyMessage?: ReactNode
  className?: string
}

/** Tabela genérica com legenda acessível e mensagem quando não há linhas. */
function Table<T>({
  caption,
  columns,
  rows,
  getRowKey,
  actions,
  actionsHeader = t('comum.acoes'),
  emptyMessage = t('comum.semResultados'),
  className,
}: TableProps<T>) {
  const classes = ['table-card', className].filter(Boolean).join(' ')
  // Número de colunas, para a mensagem de tabela vazia ocupar a linha toda.
  const columnCount = columns.length + (actions ? 1 : 0)

  return (
    <div className={classes}>
      <table className="table">
        {/* A legenda descreve a tabela aos leitores de ecrã (pode estar escondida visualmente). */}
        <caption className="table__caption">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" style={column.width ? { width: column.width } : undefined}>
                {column.header}
              </th>
            ))}
            {actions && (
              <th scope="col" className="table__actions-header">
                {actionsHeader}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="table__empty" colSpan={columnCount}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key} className={column.emphasis ? 'table__cell--emphasis' : undefined}>
                    {column.render(row)}
                  </td>
                ))}
                {actions && (
                  <td>
                    <div className="table__actions">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default Table
