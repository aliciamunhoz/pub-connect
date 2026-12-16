import { t } from '../i18n/translate'
import { erroDoFicheiro, lerImagem, libertarImagem } from './imagemCapa'

/** Tamanho final da fotografia de um local. */
export const FOTO_LARGURA = 640
export const FOTO_ALTURA = 360

/** Valida a imagem escolhida e converte-a numa data URL com o tamanho fixo, para guardar no local. */
export async function fotoParaDataUrl(file: File): Promise<string> {
  const error = erroDoFicheiro(file)
  if (error) throw new Error(error)
  const loaded = await lerImagem(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = FOTO_LARGURA
    canvas.height = FOTO_ALTURA
    const context = canvas.getContext('2d')
    if (!context) throw new Error(t('erroLocal.imagem'))
    // Escala que cobre a área toda (como `object-fit: cover`); o excesso é cortado ao centro.
    const scale = Math.max(FOTO_LARGURA / loaded.width, FOTO_ALTURA / loaded.height)
    const width = loaded.width * scale
    const height = loaded.height * scale
    context.drawImage(loaded.image, (FOTO_LARGURA - width) / 2, (FOTO_ALTURA - height) / 2, width, height)
    // JPEG a 80% para a foto ocupar pouco espaço nos dados.
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    // Liberta sempre o URL temporário, mesmo que algo tenha falhado.
    libertarImagem(loaded)
  }
}
