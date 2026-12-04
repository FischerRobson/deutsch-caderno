import { Link, Navigate, NavLink, useParams } from 'react-router'
import { LockIcon } from '../components/LockIcon'
import { useProgression } from '../components/ProgressionContext'
import { lessonByNumber, lessonParts, lessons, type LessonPart } from '../content'
import { PASS_PERCENT } from '../lib/progression'
import { ExercisesView } from './lesson/ExercisesView'
import { GrammarView } from './lesson/GrammarView'
import { KonjugationView } from './lesson/KonjugationView'
import { LesetextView } from './lesson/LesetextView'
import { SolutionsView } from './lesson/SolutionsView'
import { VocabularyView } from './lesson/VocabularyView'

function LockedLesson({ number, title }: { number: number; title: string }) {
  const { progression } = useProgression()
  const current = progression.current
  return (
    <div className="page">
      <header className="lesson-header locked-lesson">
        <span className="lesson-big-number" aria-hidden="true">
          {number}
        </span>
        <div>
          <h1 className="display">{title}</h1>
          <p className="lesson-goal">
            <LockIcon /> Esta lição abre quando você concluir a anterior com pelo menos {PASS_PERCENT}% nos exercícios.
          </p>
          {current && (
            <Link to={`/lessons/${current.number}/uebungen`} className="button primary">
              Continuar a lição {current.number} · {current.title}
            </Link>
          )}
        </div>
      </header>
    </div>
  )
}

export function LessonPage() {
  const params = useParams()
  const { progression, loaded } = useProgression()
  const lesson = lessonByNumber(Number(params.number))
  if (!lesson) return <Navigate to="/" replace />
  if (!loaded) return <div className="page" aria-busy="true" />
  const status = progression.byLesson.get(lesson.id)
  if (status?.status === 'locked') return <LockedLesson number={lesson.number} title={lesson.title} />
  const parts = lessonParts(lesson)
  const part = parts.find(p => p.slug === params.part)
  if (!part) return <Navigate to={`/lessons/${lesson.number}/lesetext`} replace />
  const slug: LessonPart = part.slug

  return (
    <div className="page">
      <header className="lesson-header">
        <span className="lesson-big-number" aria-hidden="true">
          {lesson.number}
        </span>
        <div>
          <h1 className="display">{lesson.title}</h1>
          <p className="lesson-subtitle">{lesson.subtitle}</p>
          <p className="lesson-goal">{lesson.goal}</p>
          {status?.status === 'done' ? (
            <Link to={`/treino?lessons=${lesson.id}`} className="button small lesson-practice">
              Treinar esta lição
            </Link>
          ) : (
            <p className="lesson-pass-note">
              Para concluir: {PASS_PERCENT}% nos Übungen
              {status?.best !== undefined ? ` (sua melhor nota: ${Math.round(status.best)}%)` : ''}
              {lessons.some(l => l.number === lesson.number + 1) ? `. Isso libera a lição ${lesson.number + 1} e o Treino desta lição.` : '. Isso libera o Treino desta lição.'}
            </p>
          )}
        </div>
      </header>

      <nav className="part-tabs" aria-label="Partes da lição">
        {parts.map(p => (
          <NavLink key={p.slug} to={`/lessons/${lesson.number}/${p.slug}`} className="part-tab">
            {p.label}
          </NavLink>
        ))}
      </nav>

      <section className="part" key={`${lesson.id}-${slug}`}>
        <h2 className="part-title">
          {part.label} <span className="part-hint">{part.hint}</span>
        </h2>
        {slug === 'lesetext' && <LesetextView lesson={lesson} />}
        {slug === 'wortschatz' && <VocabularyView lesson={lesson} />}
        {slug === 'grammatik' && <GrammarView lesson={lesson} />}
        {slug === 'konjugation' && <KonjugationView lesson={lesson} />}
        {slug === 'uebungen' && <ExercisesView lesson={lesson} />}
        {slug === 'loesungen' && <SolutionsView lesson={lesson} />}
      </section>
    </div>
  )
}
