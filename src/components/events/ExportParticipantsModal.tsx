import { useId, useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import { COLUNAS_EXPORTACAO, FORMATOS_EXPORTACAO, validarExportacao } from '../../data/exportarParticipantes'
import type { ColunaExportacao, FormatoExportacao } from '../../data/exportarParticipantes'
import './ExportParticipantsModal.css'

export type ExportParticipantsModalProps = {
  open: boolean
  summary: string
  onClose: () => void
  onExport: (formato: FormatoExportacao, colunas: ColunaExportacao[]) => void
}

const TODAS = COLUNAS_EXPORTACAO.map((coluna) => coluna.value)

function ExportParticipantsModal({ open, summary, onClose, onExport }: ExportParticipantsModalProps) {
  const formatId = useId()
  const columnsId = useId()
  const errorId = useId()
  const [formato, setFormato] = useState<FormatoExportacao>('xlsx')
  const [colunas, setColunas] = useState<ColunaExportacao[]>(TODAS)
  const [tried, setTried] = useState(false)
  const [shown, setShown] = useState(open)

  if (open !== shown) {
    setShown(open)
    if (open) {
      setFormato('xlsx')
      setColunas(TODAS)
      setTried(false)
    }
  }

  const error = tried ? validarExportacao(colunas) : undefined

  const toggle = (coluna: ColunaExportacao) =>
    setColunas((current) =>
      current.includes(coluna) ? current.filter((item) => item !== coluna) : [...current, coluna],
    )

  const submit = () => {
    setTried(true)
    if (validarExportacao(colunas)) {
      document.getElementById(`${columnsId}-first`)?.focus()
      return
    }
    onExport(formato, colunas)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Exportar lista de participantes"
      description={summary}
      className="export-modal"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit}>Exportar lista</Button>
        </>
      }
    >
      <div className="export-modal__body">
        <div className="export-modal__group">
          <p className="export-modal__label" id={formatId}>
            Formato
          </p>
          <div className="export-modal__formats" role="group" aria-labelledby={formatId}>
            {FORMATOS_EXPORTACAO.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={formato === option.value}
                className={`export-modal__format${formato === option.value ? ' export-modal__format--active' : ''}`}
                onClick={() => setFormato(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <fieldset
          className="export-modal__group"
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
        >
          <legend className="export-modal__label">Incluir na lista</legend>
          {COLUNAS_EXPORTACAO.map((coluna, index) => (
            <Checkbox
              key={coluna.value}
              id={index === 0 ? `${columnsId}-first` : undefined}
              label={coluna.label}
              checked={colunas.includes(coluna.value)}
              onChange={() => toggle(coluna.value)}
            />
          ))}
          {error && (
            <p className="field__error" id={errorId} role="alert">
              {error}
            </p>
          )}
        </fieldset>
      </div>
    </Modal>
  )
}

export default ExportParticipantsModal
