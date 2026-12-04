import { useEffect, useState } from 'react'
import { LockIcon } from '../components/LockIcon'
import { Link, useNavigate } from 'react-router'
import { api, type AttemptSummary, type StoredCard } from '../api'
import { useProgression } from '../components/ProgressionContext'
import { PASS_PERCENT } from '../lib/progression'
import { lessonScope, lessons } from '../content'
import { dateTime, percent } from '../lib/format'
import { tourSeen } from '../lib/onboarding'
import { flashcardsToday } from './FlashcardsPage'

export function HomePage({ email }: { email: string }) {
  const navigate = useNavigate()
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null)
  const [cards, setCards] = useState<StoredCard[] | null>(null)
  const { progression, loaded } = useProgression()
  const cardsToday = cards && loaded ? flashcardsToday(cards, progression.unlocked) : null
  const [mistakes, setMistakes] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    api.attempts(undefined, 50).then(
      list => {
        if (!active) return
        setAttempts(list)
        // First visit of someone who has not studied yet: show how the site teaches.
        if (list.length === 0 && !tourSeen(email)) navigate('/como-estudar', { replace: true })
      },
      () => setAttempts([]),
    )
    api.cards().then(setCards, () => undefined)
    api.mistakes().then(list => setMistakes(list.length), () => undefined)
    return () => {
      active = false
    }
  }, [email, navigate])

  const lastFor = (scope: string) => attempts?.find(a => a.scope === scope)

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="display">Deutsch</h1>
        <p className="lead">Caderno de estudos de alemão: leia, ouça, faça os exercícios e acompanhe sua evolução.</p>
        <Link to="/como-estudar" className="text-link">
          Como estudar por aqui
        </Link>
      </header>

      <section className="today-cards" aria-label="Para hoje">
        <Link to="/flashcards" className="today-card">
          <span className="today-value">{cardsToday ?? '–'}</span>
          <span className="today-label">{cardsToday === 0 ? 'Flashcards em dia' : 'flashcards para hoje'}</span>
        </Link>
        <Link to="/erros" className="today-card">
          <span className="today-value">{mistakes ?? '–'}</span>
          <span className="today-label">{mistakes === 1 ? 'erro para refazer' : 'erros para refazer'}</span>
        </Link>
        <Link to="/pontos-fracos" className="today-card">
          <span className="today-value">%</span>
          <span className="today-label">Pontos fracos</span>
        </Link>
      </section>

      <section className="lesson-cards">
        {lessons.map(lesson => {
          const last = lastFor(lessonScope(lesson))
          const progress = progression.byLesson.get(lesson.id)
          const status = loaded ? progress?.status : undefined
          if (status === 'locked')
            return (
              <div key={lesson.id} className="lesson-card locked" aria-disabled="true">
                <span className="lesson-card-number">{lesson.number}</span>
                <span className="lesson-card-body">
                  <span className="lesson-card-title">{lesson.title}</span>
                  <span className="lesson-card-sub">{lesson.subtitle}</span>
                  <span className="lesson-card-meta">
                    <LockIcon /> Abre ao concluir a lição {lesson.number - 1}
                  </span>
                </span>
              </div>
            )
          const meta =
            status === 'done'
              ? `✓ Concluída · melhor nota ${percent(progress!.best ?? 0)}`
              : progress?.best !== undefined
                ? `Melhor nota ${percent(progress.best)} · precisa de ${PASS_PERCENT}% para concluir`
                : last
                  ? `Última tentativa: ${percent(last.percent)} em ${dateTime(last.finishedAt)}`
                  : status === 'open'
                    ? `Próxima lição · ${PASS_PERCENT}% nos exercícios para concluir`
                    : 'Ainda sem tentativas'
          return (
            <Link key={lesson.id} to={`/lessons/${lesson.number}`} className={`lesson-card${status === 'done' ? ' done' : ''}${status === 'open' ? ' current' : ''}`}>
              <span className="lesson-card-number">{lesson.number}</span>
              <span className="lesson-card-body">
                <span className="lesson-card-title">{lesson.title}</span>
                <span className="lesson-card-sub">{lesson.subtitle}</span>
                <span className="lesson-card-meta">{meta}</span>
              </span>
            </Link>
          )
        })}
        <Link to="/treino" className="lesson-card tool-card">
          <span className="lesson-card-number">⚡</span>
          <span className="lesson-card-body">
            <span className="lesson-card-title">Treino</span>
            <span className="lesson-card-sub">Traduzir frases, completar lacunas, vocabulário, artigos e conjugação</span>
          </span>
        </Link>
        <Link to="/numbers" className="lesson-card tool-card">
          <span className="lesson-card-number">∞</span>
          <span className="lesson-card-body">
            <span className="lesson-card-title">Zahlen-Trainer</span>
            <span className="lesson-card-sub">Números de 0 a 1.000.000, por extenso e em algarismos</span>
          </span>
        </Link>
      </section>
    </div>
  )
}
