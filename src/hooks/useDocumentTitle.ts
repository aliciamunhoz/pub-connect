import { useEffect } from 'react'

/** Atualiza o título do separador do browser com o nome do ecrã. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title
    // O nome da app vai sempre no fim do título.
    document.title = `${title} · UPB Connect`
    // Ao sair do ecrã, repõe o título anterior.
    return () => {
      document.title = previous
    }
  }, [title])
}
