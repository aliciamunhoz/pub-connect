import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { ImageIcon, Upload, X } from 'lucide-react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import {
  COVER_ACCEPT,
  COVER_OUTPUT_HEIGHT,
  COVER_OUTPUT_WIDTH,
  RECORTE_INICIAL,
  ZOOM_MAX,
  ZOOM_MIN,
  desenharRecorte,
  erroDeDimensoes,
  erroDoFicheiro,
  gerarCapa,
  lerImagem,
  libertarImagem,
} from '../../data/imagemCapa'
import type { ImagemCarregada, Recorte } from '../../data/imagemCapa'
import type { EventCover } from '../../types'
import { formatBytes } from '../../utils/format'
import './CoverUploadDialog.css'

/** Imagem original e recorte, para voltar a editar a capa sem novo upload. */
export type CoverSource = {
  loaded: ImagemCarregada
  recorte: Recorte
  alt: string
}

/** `initialFiles` são ficheiros largados no formulário antes de abrir o diálogo. */
export type CoverUploadDialogProps = {
  initial?: CoverSource | null
  initialFiles?: File[]
  onClose: () => void
  onConfirm: (cover: EventCover, source: CoverSource) => void
}

/** Ficheiro recusado e o motivo. */
type Rejected = { id: number; name: string; error: string }

/** Diálogo para escolher, recortar e rodar a imagem de capa de um evento. */
function CoverUploadDialog({ initial, initialFiles, onClose, onConfirm }: CoverUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Ids para a lista de ficheiros recusados.
  const nextId = useRef(0)
  const zoomId = useId()
  const [loaded, setLoaded] = useState<ImagemCarregada | null>(initial?.loaded ?? null)
  const [recorte, setRecorte] = useState<Recorte>(initial?.recorte ?? RECORTE_INICIAL)
  const [alt, setAlt] = useState(initial?.alt ?? '')
  const [rejected, setRejected] = useState<Rejected[]>([])
  const [reading, setReading] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [tried, setTried] = useState(false)

  // Redesenha a pré-visualização sempre que a imagem ou o recorte mudam.
  useEffect(() => {
    if (loaded && canvasRef.current) desenharRecorte(canvasRef.current, loaded.image, recorte)
  }, [loaded, recorte])

  const release = (image: ImagemCarregada | null) => {
    // Liberta a memória da imagem, exceto a que veio de fora (ainda é usada por quem abriu o diálogo).
    if (image && image !== initial?.loaded) libertarImagem(image)
  }

  const reject = (name: string, error: string) => {
    setRejected((current) => [...current, { id: nextId.current++, name, error }])
  }

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files) return
    // Processa os ficheiros por ordem: os inválidos vão para a lista de recusados e o último válido fica.
    for (const file of Array.from(files)) {
      const fileError = erroDoFicheiro(file)
      if (fileError) {
        reject(file.name, fileError)
        continue
      }
      setReading(file.name)
      try {
        const image = await lerImagem(file)
        // Só depois de ler a imagem se conhecem as dimensões.
        const sizeError = erroDeDimensoes(image)
        if (sizeError) {
          libertarImagem(image)
          reject(file.name, sizeError)
          continue
        }
        // Troca a imagem e liberta a anterior; o recorte volta ao início.
        setLoaded((current) => {
          release(current)
          return image
        })
        setRecorte(RECORTE_INICIAL)
      } catch (err) {
        reject(file.name, err instanceof Error ? err.message : 'Erro: não foi possível ler a imagem.')
      } finally {
        setReading(null)
      }
    }
  }

  const handled = useRef(false)
  useEffect(() => {
    // Ficheiros largados antes de abrir o diálogo são lidos uma só vez (o StrictMode corre os efeitos duas vezes).
    if (handled.current || !initialFiles?.length) return
    handled.current = true
    handleFiles(initialFiles)
  })

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files)
    // Limpa o input para poder escolher o mesmo ficheiro outra vez.
    event.target.value = ''
  }

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    handleFiles(event.dataTransfer.files)
  }

  const removeLoaded = () => {
    release(loaded)
    setLoaded(null)
    setRecorte(RECORTE_INICIAL)
  }

  const cancel = () => {
    release(loaded)
    onClose()
  }

  const confirm = () => {
    setTried(true)
    // O texto alternativo é obrigatório.
    if (!loaded || !alt.trim()) return
    // Devolve a capa final e o estado atual, para reabrir o diálogo onde ficou.
    onConfirm(gerarCapa(loaded, recorte, alt), { loaded, recorte, alt: alt.trim() })
  }

  const altError = tried && loaded && !alt.trim() ? 'Erro: descreve a imagem para quem usa leitor de ecrã' : undefined

  return (
    <Modal
      open
      onClose={cancel}
      title="Carregar imagem de capa"
      className="cover-dialog"
      actions={
        <>
          <Button variant="secondary" onClick={cancel}>
            Cancelar
          </Button>
          <Button disabled={!loaded} onClick={confirm}>
            Usar esta imagem
          </Button>
        </>
      }
    >
      <button type="button" className="cover-dialog__close" onClick={cancel}>
        Fechar <X size={14} strokeWidth={2.25} aria-hidden="true" />
      </button>

      <div
        className={['cover-dialog__drop', dragging ? 'is-dragging' : null].filter(Boolean).join(' ')}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <span className="cover-dialog__drop-icon" aria-hidden="true">
          <Upload size={16} strokeWidth={2.25} />
        </span>
        <p className="cover-dialog__drop-title">Arrasta a imagem para aqui</p>
        <p className="cover-dialog__small">ou</p>
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          Escolher ficheiro
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={COVER_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={pick}
        />
        <p className="cover-dialog__small">JPG ou PNG · até 5 MB · mínimo 1200 × 600 px</p>
      </div>

      {(loaded || reading || rejected.length > 0) && (
        <ul className="cover-dialog__files" aria-live="polite">
          {reading && (
            <li className="cover-dialog__file">
              <span className="cover-dialog__file-icon" aria-hidden="true">
                <ImageIcon size={18} strokeWidth={2} />
              </span>
              <div className="cover-dialog__file-text">
                <span className="cover-dialog__file-name">{reading}</span>
                <span className="cover-dialog__small">A carregar…</span>
              </div>
            </li>
          )}
          {loaded && !reading && (
            <li className="cover-dialog__file">
              <span className="cover-dialog__file-icon" aria-hidden="true">
                <ImageIcon size={18} strokeWidth={2} />
              </span>
              <div className="cover-dialog__file-text">
                <span className="cover-dialog__file-name">{loaded.file.name}</span>
                <span className="cover-dialog__small">
                  Carregada · {formatBytes(loaded.file.size)} · {loaded.width} × {loaded.height} px
                </span>
              </div>
              <button type="button" className="cover-dialog__link" onClick={removeLoaded}>
                Remover<span className="sr-only"> {loaded.file.name}</span>
              </button>
            </li>
          )}
          {rejected.map((item) => (
            <li key={item.id} className="cover-dialog__file">
              <span className="cover-dialog__file-icon cover-dialog__file-icon--error" aria-hidden="true">
                !
              </span>
              <div className="cover-dialog__file-text">
                <span className="cover-dialog__file-name">{item.name}</span>
                <span className="cover-dialog__error" role="alert">
                  {item.error}
                </span>
              </div>
              <button
                type="button"
                className="cover-dialog__link"
                onClick={() => setRejected((current) => current.filter((entry) => entry.id !== item.id))}
              >
                Remover<span className="sr-only"> {item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {loaded && (
        <>
          <section className="cover-dialog__crop" aria-label="Pré-visualização e recorte">
            <p className="cover-dialog__label">Pré-visualização e recorte (2:1)</p>
            <div className="cover-dialog__stage">
              <canvas
                ref={canvasRef}
                width={COVER_OUTPUT_WIDTH}
                height={COVER_OUTPUT_HEIGHT}
                className="cover-dialog__canvas"
                role="img"
                aria-label={alt.trim() || `Recorte de ${loaded.file.name}`}
              />
            </div>
            <div className="cover-dialog__controls">
              <label htmlFor={zoomId} className="cover-dialog__label">
                Zoom
              </label>
              <input
                id={zoomId}
                type="range"
                className="cover-dialog__zoom"
                min={ZOOM_MIN}
                max={ZOOM_MAX}
                step={0.1}
                value={recorte.zoom}
                onChange={(event) => setRecorte((current) => ({ ...current, zoom: Number(event.target.value) }))}
              />
              <button
                type="button"
                className="cover-dialog__link"
                onClick={() => setRecorte((current) => ({ ...current, rotation: (current.rotation + 90) % 360 }))}
              >
                Rodar
              </button>
              <button type="button" className="cover-dialog__link" onClick={() => setRecorte(RECORTE_INICIAL)}>
                Repor
              </button>
            </div>
          </section>

          <Input
            label="Texto alternativo (acessibilidade)"
            required
            placeholder="Ex.: Estudantes a programar em equipa no laboratório"
            hint="Descreve a imagem para leitores de ecrã"
            value={alt}
            error={altError}
            onChange={(event) => setAlt(event.target.value)}
          />
        </>
      )}
    </Modal>
  )
}

export default CoverUploadDialog
