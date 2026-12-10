import type { EventCover } from '../types'

/** Regras da imagem de capa: formatos, tamanho máximo, dimensões mínimas e tamanho final. */
export const COVER_TYPES = ['image/jpeg', 'image/png']
export const COVER_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'
export const COVER_MAX_BYTES = 5 * 1024 * 1024
export const COVER_MIN_WIDTH = 1200
export const COVER_MIN_HEIGHT = 600
export const COVER_OUTPUT_WIDTH = 1200
export const COVER_OUTPUT_HEIGHT = 600
/** Limites do zoom no editor de recorte. */
export const ZOOM_MIN = 1
export const ZOOM_MAX = 3

/** Ajustes do recorte: zoom e rotação em graus. */
export type Recorte = { zoom: number; rotation: number }

/** Recorte sem zoom nem rotação. */
export const RECORTE_INICIAL: Recorte = { zoom: 1, rotation: 0 }

/** Imagem lida do disco, com as dimensões originais. */
export type ImagemCarregada = {
  file: File
  image: HTMLImageElement
  width: number
  height: number
}

/** Valida o formato e o tamanho do ficheiro antes de o ler. */
export function erroDoFicheiro(file: File): string | null {
  const byExtension = /\.(jpe?g|png)$/i.test(file.name)
  if (!COVER_TYPES.includes(file.type) && !byExtension) return 'Erro: formato não suportado. Usa JPG ou PNG.'
  if (file.size > COVER_MAX_BYTES) return 'Erro: a imagem tem mais de 5 MB.'
  return null
}

/** Lê o ficheiro como imagem para obter as dimensões e desenhá-la. */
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

/** Liberta o URL temporário da imagem. */
export function libertarImagem(loaded: ImagemCarregada | null) {
  if (loaded) URL.revokeObjectURL(loaded.image.src)
}

/** Verifica se a imagem tem as dimensões mínimas (em qualquer orientação). */
export function erroDeDimensoes(loaded: ImagemCarregada): string | null {
  // Compara o lado maior com a largura mínima, porque a imagem pode ser rodada no editor.
  const rotatedWidth = Math.max(loaded.width, loaded.height)
  const rotatedHeight = Math.min(loaded.width, loaded.height)
  if (rotatedWidth < COVER_MIN_WIDTH || rotatedHeight < COVER_MIN_HEIGHT) {
    return `Erro: a imagem tem ${loaded.width} × ${loaded.height} px. O mínimo é 1200 × 600 px.`
  }
  return null
}

/** Desenha a imagem num canvas com o zoom e a rotação, preenchendo-o por inteiro. */
export function desenharRecorte(canvas: HTMLCanvasElement, image: HTMLImageElement, recorte: Recorte) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { width, height } = canvas
  const quarter = ((recorte.rotation % 360) + 360) % 360
  // Rodada 90° ou 270°, a largura e a altura trocam.
  const sideways = quarter === 90 || quarter === 270
  const sourceWidth = sideways ? image.naturalHeight : image.naturalWidth
  const sourceHeight = sideways ? image.naturalWidth : image.naturalHeight
  // Escala que cobre o canvas inteiro (como `object-fit: cover`), multiplicada pelo zoom.
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * recorte.zoom

  context.save()
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  // Roda e escala a partir do centro do canvas.
  context.translate(width / 2, height / 2)
  context.rotate((quarter * Math.PI) / 180)
  context.scale(scale, scale)
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2)
  context.restore()
}

/** Gera a capa final (JPEG com o tamanho de saída) a partir do recorte. */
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
