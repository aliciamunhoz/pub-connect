import { Fragment, createElement } from 'react'
import type { ReactNode } from 'react'

/**
 * Insere elementos React (links, negrito, …) nos marcadores `{nome}` de um texto já traduzido.
 * Serve para frases em que a ordem das palavras muda entre idiomas, mas uma parte tem de ser um elemento.
 * Ex.: `richText(t('x'), { link: <Link to="/perfil">perfil</Link> })`.
 */
export function richText(text: string, nodes: Record<string, ReactNode>): ReactNode[] {
  // O `split` com um grupo de captura deixa os nomes dos marcadores nas posições ímpares.
  return text.split(/\{(\w+)\}/g).map((part, index) => {
    const content = index % 2 === 1 && part in nodes ? nodes[part] : part
    // Cada parte leva uma chave, porque o resultado é uma lista de filhos.
    return createElement(Fragment, { key: index }, content)
  })
}
