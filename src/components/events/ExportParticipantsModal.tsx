import { useId, useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import { useLanguage } from '../../context/useLanguage'
import { COLUNAS_EXPORTACAO, FORMATOS_EXPORTACAO, validarExportacao } from '../../data/exportarParticipantes'
import type { ColunaExportacao, FormatoExportacao } from '../../data/exportarParticipantes'
import './ExportParticipantsModal.css'

/** `summary` descreve quantos participantes vão ser exportados. */
export type ExportParticipantsModalProps = {
  open: boolean
  summary: string
  onClose: () => void
  onExport: (formato: FormatoExportacao, colunas: ColunaExportacao[]) => void
}

/** Por defeito, todas as colunas estão escolhidas. */
const TODAS = COLUNAS_EXPORTACAO.map((coluna) => coluna.value)

/** Modal para escolher o formato e as colunas da exportação de participantes. */
function ExportParticipantsModal({ open, summary, onClose, onExport }: ExportParticipantsModalProps) {
  const formatId = useId()
  const columnsId = useId()
  const errorId = useId()
  const { t } = useLanguage()
  const [formato, setFormato] = useState<FormatoExportacao>('xlsx')
  const [colunas, setColunas] = useState<ColunaExportacao[]>(TODAS)
  const [tried, setTried] = useState(false)
  const [shown, setShown] = useState(open)

  // Ao reabrir, volta ao formato e às colunas por defeito.
  if (open !== shown) {
    setShown(open)
    if (open) {
      setFormato('xlsx')
      setColunas(TODAS)
      setTried(false)
    }
  }

  // O erro só aparece depois de tentar exportar.
  const error = tried ? validarExportacao(colunas) : undefined

  const toggle = (coluna: ColunaExportacao) =>
    setColunas((current) =>
      // Liga ou desliga a coluna.
      current.includes(coluna) ? current.filter((item) => item !== coluna) : [...current, coluna],
    )

  const submit = () => {
    setTried(true)
    // Sem colunas escolhidas, leva o foco à primeira caixa.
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
      title={t('exportar.titulo')}
      description={summary}
      className="export-modal"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('envio.cancelar')}
          </Button>
          <Button onClick={submit}>{t('exportar.exportar')}</Button>
        </>
      }
    >
      <div className="export-modal__body">
        <div className="export-modal__group">
          <p className="export-modal__label" id={formatId}>
            {t('exportar.formato')}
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
          <legend className="export-modal__label">{t('exportar.incluir')}</legend>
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
