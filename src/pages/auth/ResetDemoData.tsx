import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useLanguage } from '../../context/useLanguage'
import { useToast } from '../../context/useToast'
import { resetDb } from '../../data/store'

/** Botão do login que repõe os dados de demonstração, com confirmação. */
function ResetDemoData() {
  const toast = useToast()
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      // Repõe os dados iniciais do seed (no ficheiro do servidor ou no localStorage).
      await resetDb()
      setOpen(false)
      toast.success(t('repor.sucesso'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('repor.erro'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth__reset">
      <button type="button" className="auth__reset-button" onClick={() => setOpen(true)}>
        <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
        {t('repor.botao')}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon="!"
        title={t('repor.titulo')}
        description={t('repor.descricao')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('repor.cancelar')}
            </Button>
            <Button variant="danger" disabled={busy} onClick={confirm}>
              {busy ? t('repor.aRepor') : t('repor.confirmar')}
            </Button>
          </>
        }
      />
    </div>
  )
}

export default ResetDemoData
