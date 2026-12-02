import { useLocation } from 'react-router-dom'
import { NAV } from '../components/layout/nav'
import './EmptyPage.css'

const allItems = Object.values(NAV).flat()

function EmptyPage() {
  const { pathname } = useLocation()
  const current = allItems.find((item) => item.path === pathname.replace(/\/$/, ''))

  return (
    <>
      <h1>{current?.label ?? 'Página não encontrada'}</h1>
      <p className="empty-page__text">Esta página ainda está vazia.</p>
    </>
  )
}

export default EmptyPage
