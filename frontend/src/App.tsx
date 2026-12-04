import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { api } from './api'
import { startAuth, type AuthState } from './auth'
import { BottomNav } from './components/BottomNav'
import { LoginScreen } from './components/LoginScreen'
import { Sidebar } from './components/Sidebar'
import { ProgressionProvider } from './components/ProgressionContext'
import { MissingVoiceNotice } from './components/VoiceSettings'
import { lessonByNumber } from './content'
import { AdminPage } from './pages/AdminPage'
import { HomePage } from './pages/HomePage'
import { LessonPage } from './pages/LessonPage'
import { FlashcardsPage } from './pages/FlashcardsPage'
import { GlossaryPage } from './pages/GlossaryPage'
import { MistakesPage } from './pages/MistakesPage'
import { NumbersPage } from './pages/NumbersPage'
import { PracticePage } from './pages/PracticePage'
import { ProgressPage } from './pages/ProgressPage'
import { TourPage } from './pages/TourPage'
import { TranslatePage } from './pages/TranslatePage'
import { WeakSpotsPage } from './pages/WeakSpotsPage'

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

function topbarTitle(pathname: string): string {
  const lesson = /^\/lessons\/(\d+)/.exec(pathname)
  if (lesson) {
    const found = lessonByNumber(Number(lesson[1]))
    if (found) return `${found.number} · ${found.title}`
  }
  if (pathname.startsWith('/numbers')) return 'Zahlen-Trainer'
  if (pathname.startsWith('/progress')) return 'Fortschritt'
  if (pathname.startsWith('/treino')) return 'Treino'
  if (pathname.startsWith('/glossario')) return 'Glossar'
  if (pathname.startsWith('/flashcards')) return 'Flashcards'
  if (pathname.startsWith('/erros')) return 'Meus erros'
  if (pathname.startsWith('/pontos-fracos')) return 'Pontos fracos'
  if (pathname.startsWith('/uebersetzer')) return 'Übersetzer'
  if (pathname.startsWith('/como-estudar')) return 'Como estudar'
  if (pathname.startsWith('/config')) return 'Configurações'
  return 'Deutsch'
}

export function App() {
  const [auth, setAuth] = useState<AuthState | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  /** null while unknown: the admin route waits instead of redirecting. */
  const [admin, setAdmin] = useState<boolean | null>(null)
  const location = useLocation()
  useHashScroll()

  useEffect(() => {
    startAuth().then(setAuth)
  }, [])

  const signedIn = Boolean(auth && (!auth.enabled || auth.signedIn))
  useEffect(() => {
    if (!signedIn) return
    api.me().then(me => setAdmin(me.admin), () => setAdmin(false))
  }, [signedIn])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  if (!auth) return <div className="boot" aria-busy="true" />
  if (auth.enabled && !auth.signedIn) return <LoginScreen error={auth.error} />

  return (
    <ProgressionProvider>
    <div className={`layout${menuOpen ? ' menu-open' : ''}`}>
      <div className="flag-strip" aria-hidden="true" />
      <header className="topbar">
        <span className="topbar-title">{topbarTitle(location.pathname)}</span>
      </header>
      <aside className="sidebar">
        <Sidebar onNavigate={() => setMenuOpen(false)} auth={auth} admin={admin === true} />
      </aside>
      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage email={auth.email} />} />
          <Route path="/como-estudar" element={<TourPage email={auth.email} />} />
          <Route path="/lessons/:number" element={<LessonPage />} />
          <Route path="/lessons/:number/:part" element={<LessonPage />} />
          <Route path="/numbers" element={<NumbersPage />} />
          <Route path="/treino" element={<PracticePage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/glossario" element={<GlossaryPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/erros" element={<MistakesPage />} />
          <Route path="/pontos-fracos" element={<WeakSpotsPage />} />
          <Route path="/uebersetzer" element={<TranslatePage />} />
          <Route
            path="/config"
            element={admin === null ? <p className="page muted">Carregando…</p> : admin ? <AdminPage /> : <Navigate to="/" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav menuOpen={menuOpen} onMenu={() => setMenuOpen(open => !open)} />
      <MissingVoiceNotice />
    </div>
    </ProgressionProvider>
  )
}
