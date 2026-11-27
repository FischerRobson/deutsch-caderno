import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type AttemptSummary } from '../api'
import { lessonScope, lessons } from '../content'
import { dateTime, percent } from '../lib/format'

export function HomePage() {
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null)

  useEffect(() => {
    api.attempts(undefined, 50).then(setAttempts, () => setAttempts([]))
  }, [])

  const lastFor = (scope: string) => attempts?.find(a => a.scope === scope)

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="display">Deutsch</h1>
        <p className="lead">Caderno de estudos de alemão: leia, ouça, faça os exercícios e acompanhe sua evolução.</p>
      </header>

      <section className="lesson-cards">
        {lessons.map(lesson => {
          const last = lastFor(lessonScope(lesson))
          return (
            <Link key={lesson.id} to={`/lessons/${lesson.number}`} className="lesson-card">
              <span className="lesson-card-number">{lesson.number}</span>
              <span className="lesson-card-body">
                <span className="lesson-card-title">{lesson.title}</span>
                <span className="lesson-card-sub">{lesson.subtitle}</span>
                <span className="lesson-card-meta">{last ? `Última tentativa: ${percent(last.percent)} em ${dateTime(last.finishedAt)}` : 'Ainda sem tentativas'}</span>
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
