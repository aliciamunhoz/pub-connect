import type { EventCover } from '../types'

export const COVER_TYPES = ['image/jpeg', 'image/png']
export const COVER_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'
export const COVER_MAX_BYTES = 5 * 1024 * 1024
export const COVER_MIN_WIDTH = 1200
export const COVER_MIN_HEIGHT = 600
export const COVER_OUTPUT_WIDTH = 1200
export const COVER_OUTPUT_HEIGHT = 600
export const ZOOM_MIN = 1
export const ZOOM_MAX = 3

export type Recorte = { zoom: number; rotation: number }

export const RECORTE_INICIAL: Recorte = { zoom: 1, rotation: 0 }

export type ImagemCarregada = {
  file: File
  image: HTMLImageElement
  width: number
  height: number
}

export function erroDoFicheiro(file: File): string | null {
  const byExtension = /\.(jpe?g|png)$/i.test(file.name)
  if (!COVER_TYPES.includes(file.type) && !byExtension) return 'Erro: formato não suportado. Usa JPG ou PNG.'
  if (file.size > COVER_MAX_BYTES) return 'Erro: a imagem tem mais de 5 MB.'
  return null
}

export function lerImagem(file: File): Promise<ImagemCarregada> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      resolve({ file, image, width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Erro: não foi possível ler a imagem.'))
    }
    image.src = url
  })
}

export function libertarImagem(loaded: ImagemCarregada | null) {
  if (loaded) URL.revokeObjectURL(loaded.image.src)
}

export function erroDeDimensoes(loaded: ImagemCarregada): string | null {
  const rotatedWidth = Math.max(loaded.width, loaded.height)
  const rotatedHeight = Math.min(loaded.width, loaded.height)
  if (rotatedWidth < COVER_MIN_WIDTH || rotatedHeight < COVER_MIN_HEIGHT) {
    return `Erro: a imagem tem ${loaded.width} × ${loaded.height} px. O mínimo é 1200 × 600 px.`
  }
  return null
}

export function desenharRecorte(canvas: HTMLCanvasElement, image: HTMLImageElement, recorte: Recorte) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { width, height } = canvas
  const quarter = ((recorte.rotation % 360) + 360) % 360
  const sideways = quarter === 90 || quarter === 270
  const sourceWidth = sideways ? image.naturalHeight : image.naturalWidth
  const sourceHeight = sideways ? image.naturalWidth : image.naturalHeight
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * recorte.zoom

  context.save()
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.translate(width / 2, height / 2)
  context.rotate((quarter * Math.PI) / 180)
  context.scale(scale, scale)
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2)
  context.restore()
}

export function gerarCapa(loaded: ImagemCarregada, recorte: Recorte, alt: string): EventCover {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_OUTPUT_WIDTH
  canvas.height = COVER_OUTPUT_HEIGHT
  desenharRecorte(canvas, loaded.image, recorte)
  return {
    src: canvas.toDataURL('image/jpeg', 0.85),
    alt: alt.trim(),
    fileName: loaded.file.name,
    width: loaded.width,
    height: loaded.height,
    sizeBytes: loaded.file.size,
  }
}
