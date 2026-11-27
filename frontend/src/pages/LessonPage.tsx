import { Link, Navigate, NavLink, useParams } from 'react-router'
import { lessonByNumber, lessonParts, type LessonPart } from '../content'
import { ExercisesView } from './lesson/ExercisesView'
import { GrammarView } from './lesson/GrammarView'
import { KonjugationView } from './lesson/KonjugationView'
import { LesetextView } from './lesson/LesetextView'
import { SolutionsView } from './lesson/SolutionsView'
import { VocabularyView } from './lesson/VocabularyView'

export function LessonPage() {
  const params = useParams()
  const lesson = lessonByNumber(Number(params.number))
  if (!lesson) return <Navigate to="/" replace />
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
          <Link to={`/treino?lessons=${lesson.id}`} className="button small lesson-practice">
            Treinar esta lição
          </Link>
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
