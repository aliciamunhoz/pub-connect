import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../context/useToast'
import { resetDb } from '../../data/store'

/** Botão do login que repõe os dados de demonstração, com confirmação. */
function ResetDemoData() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      // Repõe os dados iniciais do seed (no ficheiro do servidor ou no localStorage).
      await resetDb()
      setOpen(false)
      toast.success('Dados de demonstração repostos')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível repor os dados.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth__reset">
      <button type="button" className="auth__reset-button" onClick={() => setOpen(true)}>
        <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
        Repor dados de demonstração
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon="!"
        title="Repor dados de demonstração?"
        description="Inscrições, eventos, grupos, oportunidades, notificações e perfis voltam ao estado inicial. As alterações feitas perdem-se."
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" disabled={busy} onClick={confirm}>
              {busy ? 'A repor…' : 'Repor dados'}
            </Button>
          </>
        }
      />
    </div>
  )
}

export default ResetDemoData
