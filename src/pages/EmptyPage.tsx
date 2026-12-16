import { useLanguage } from '../context/useLanguage'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import './EmptyPage.css'

/** `screen` é a referência do ecrã no Figma. */
export type EmptyPageProps = {
  title: string
  screen?: string
}

/** Página provisória para ecrãs que ainda não foram implementados. */
function EmptyPage({ title, screen }: EmptyPageProps) {
  useDocumentTitle(title)
  const { t } = useLanguage()

  return (
    <>
      <h1>{title}</h1>
      {/* A referência do ecrã ajuda a saber o que falta implementar. */}
      <p className="empty-page__text">
        {t('paginaVazia.texto')}
        {screen && <span className="empty-page__screen"> · {screen}</span>}
      </p>
    </>
  )
}

export default EmptyPage
