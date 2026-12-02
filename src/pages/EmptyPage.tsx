import { useDocumentTitle } from '../hooks/useDocumentTitle'
import './EmptyPage.css'

export type EmptyPageProps = {
  title: string
  screen?: string
}

function EmptyPage({ title, screen }: EmptyPageProps) {
  useDocumentTitle(title)

  return (
    <>
      <h1>{title}</h1>
      <p className="empty-page__text">
        Esta página ainda está vazia.{screen && <span className="empty-page__screen"> · {screen}</span>}
      </p>
    </>
  )
}

export default EmptyPage
