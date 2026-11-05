import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Sidebar } from './components/Sidebar'
import { MissingVoiceNotice } from './components/VoiceSettings'
import { HomePage } from './pages/HomePage'
import { LessonPage } from './pages/LessonPage'
import { NumbersPage } from './pages/NumbersPage'
import { ProgressPage } from './pages/ProgressPage'

function useHashScroll() {
  const location = useLocation()
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0 })
      return
    }
    const id = decodeURIComponent(location.hash.slice(1))
    const timer = window.setTimeout(() => {
      const element = document.getElementById(id)
      if (!element) return
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
      element.classList.add('flash')
      window.setTimeout(() => element.classList.remove('flash'), 1600)
    }, 50)
    return () => window.clearTimeout(timer)
  }, [location.pathname, location.hash])
}

export function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  useHashScroll()

  return (
    <div className={`layout${menuOpen ? ' menu-open' : ''}`}>
      <div className="flag-strip" aria-hidden="true" />
      <header className="topbar">
        <button type="button" className="menu-button" aria-label="Abrir menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
          <span />
          <span />
          <span />
        </button>
        <span className="topbar-title">Deutsch</span>
      </header>
      <aside className="sidebar">
        <Sidebar onNavigate={() => setMenuOpen(false)} />
      </aside>
      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/lessons/:number" element={<LessonPage />} />
          <Route path="/lessons/:number/:part" element={<LessonPage />} />
          <Route path="/numbers" element={<NumbersPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <MissingVoiceNotice />
    </div>
  )
}
