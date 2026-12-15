import { NavLink, useLocation } from 'react-router'
import { LockIcon } from './LockIcon'
import { logout, type AuthState } from '../auth'
import { lessonParts, lessons } from '../content'
import { useProgression } from './ProgressionContext'
import { ThemeSettings } from './ThemeSettings'
import { VoiceSettings } from './VoiceSettings'

const TOOLS = [
  { to: '/como-estudar', label: 'Como estudar', hint: 'O método e como praticar' },
  { to: '/flashcards', label: 'Flashcards', hint: 'Vocabulário com repetição espaçada' },
  { to: '/treino', label: 'Treino', hint: 'Traduzir e completar' },
  { to: '/erros', label: 'Meus erros', hint: 'Refazer o que errou' },
  { to: '/pontos-fracos', label: 'Pontos fracos', hint: 'Temas com mais erro' },
  { to: '/numbers', label: 'Zahlen-Trainer', hint: 'Números sem fim' },
  { to: '/progress', label: 'Fortschritt', hint: 'Progresso' },
  { to: '/glossario', label: 'Glossar', hint: 'Glossário alemão · português' },
  { to: '/uebersetzer', label: 'Übersetzer', hint: 'Tradução livre' },
]

const ADMIN_TOOL = { to: '/config', label: 'Configurações', hint: 'Usuários, métricas e custos' }

export function Sidebar({ onNavigate, auth, admin }: { onNavigate: () => void; auth: AuthState; admin: boolean }) {
  const location = useLocation()
  const active = /^\/lessons\/(\d+)/.exec(location.pathname)?.[1]
  const { progression } = useProgression()

  return (
    <nav className="sidebar-nav" aria-label="Lições">
      <NavLink to="/" className="brand" onClick={onNavigate}>
        <span className="brand-title">Deutsch</span>
        <span className="brand-sub">Caderno de estudos de alemão</span>
      </NavLink>

      <ul className="lesson-list">
        {lessons.map(lesson => {
          const isActive = active === String(lesson.number)
          const status = progression.byLesson.get(lesson.id)?.status
          if (status === 'locked')
            return (
              <li key={lesson.id}>
                <span className="lesson-link locked" aria-disabled="true" title="Conclua a lição anterior para liberar">
                  <span className="lesson-number">{lesson.number}</span>
                  <span className="lesson-names">
                    <span className="lesson-title">{lesson.title}</span>
                    <span className="lesson-label">{lesson.navLabel}</span>
                  </span>
                  <span className="lesson-state"><LockIcon label="bloqueada" /></span>
                </span>
              </li>
            )
          return (
            <li key={lesson.id}>
              <NavLink to={`/lessons/${lesson.number}`} className={`lesson-link${isActive ? ' active' : ''}`} onClick={onNavigate}>
                <span className="lesson-number">{lesson.number}</span>
                <span className="lesson-names">
                  <span className="lesson-title">{lesson.title}</span>
                  <span className="lesson-label">{lesson.navLabel}</span>
                </span>
                {status === 'done' && (
                  <span className="lesson-state done" aria-label="concluída">
                    ✓
                  </span>
                )}
              </NavLink>
              {isActive && (
                <ul className="part-list">
                  {lessonParts(lesson).map(part => (
                    <li key={part.slug}>
                      <NavLink to={`/lessons/${lesson.number}/${part.slug}`} className="part-link" onClick={onNavigate}>
                        {part.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>

      <ul className="tool-list">
        {(admin ? [...TOOLS, ADMIN_TOOL] : TOOLS).map(tool => (
          <li key={tool.to}>
            <NavLink to={tool.to} className="lesson-link" onClick={onNavigate}>
              <span className="lesson-number">·</span>
              <span className="lesson-names">
                <span className="lesson-title">{tool.label}</span>
                <span className="lesson-label">{tool.hint}</span>
              </span>
            </NavLink>
          </li>
        ))}
      </ul>

      <VoiceSettings />

      <ThemeSettings />

      {auth.enabled && (
        <div className="account">
          <span className="account-email">{auth.email}</span>
          <button type="button" className="account-logout" onClick={() => logout()}>
            Sair
          </button>
        </div>
      )}
    </nav>
  )
}
