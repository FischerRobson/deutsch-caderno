import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, ApiError, type AttemptSummary, type Mistake } from '../api'
import { TagLinks } from '../components/TagLinks'
import { GAP, lessons, tags as tagIndex, type Exercise, type Lesson } from '../content'
import { ExerciseCard } from '../exercises/ExerciseCard'
import { graded, toRecords, type ExerciseState, type ItemState } from '../exercises/model'
import { dateTime, percent } from '../lib/format'
import { allCandidates, type Task } from '../lib/practice'

export const MISTAKES_SCOPE = 'mistakes'

type LessonGroup = { lesson: Lesson; exercises: Exercise[] }

/** Lesson exercises reduced to the items in the mistake list. An "order" exercise only makes sense whole. */
function lessonGroups(mistakes: Mistake[]): LessonGroup[] {
  const ids = new Set(mistakes.map(m => m.itemId))
  return lessons
    .map(lesson => ({
      lesson,
      exercises: lesson.exercises
        .filter(graded)
        .map(exercise => {
          const wrong = exercise.items.filter(item => ids.has(item.id))
          if (!wrong.length) return null
          return exercise.kind === 'order' ? exercise : { ...exercise, items: wrong }
        })
        .filter((e): e is Exercise => e !== null),
    }))
    .filter(group => group.exercises.length > 0)
}

const lessonItemIds = new Set(lessons.flatMap(l => l.exercises.flatMap(e => e.items.map(i => i.id))))

function LessonMistakes({ groups, onSaved }: { groups: LessonGroup[]; onSaved: () => void }) {
  const exercises = useMemo(() => groups.flatMap(g => g.exercises), [groups])
  const items = exercises.flatMap(e => e.items)
  const [state, setState] = useState<ExerciseState>({})
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<AttemptSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const answered = items.filter(item => state[item.id]?.results).length
  const onChange = useCallback((itemId: string, next: ItemState) => setState(current => ({ ...current, [itemId]: next })), [])

  const finish = async () => {
    setSaving(true)
    setError(null)
    try {
      // Only what was answered is saved: an item left blank stays in the list instead of counting as wrong again.
      const answeredExercises = exercises.map(e => ({ ...e, items: e.items.filter(i => state[i.id]?.results) })).filter(e => e.items.length)
      const summary = await api.saveAttempt({
        scope: MISTAKES_SCOPE,
        title: 'Meus erros · exercícios das lições',
        startedAt,
        finishedAt: new Date().toISOString(),
        answers: toRecords(answeredExercises, state),
      })
      setSaved(summary)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const again = () => {
    setState({})
    setSaved(null)
    setStartedAt(new Date().toISOString())
    onSaved()
  }

  return (
    <>
      {saved && (
        <div className="focus-banner">
          <span>
            <strong>{percent(saved.percent)}</strong> nesta rodada. O que você acertou saiu da lista.
          </span>
          <button type="button" className="button small" onClick={again}>
            Ver o que ficou
          </button>
        </div>
      )}
      {groups.map(group => (
        <div key={group.lesson.id} className="mistakes-lesson">
          <h3 className="mistakes-lesson-title">
            <Link to={`/lessons/${group.lesson.number}/uebungen`} className="text-link">
              Lektion {group.lesson.number} · {group.lesson.title}
            </Link>
          </h3>
          {group.exercises.map(exercise => (
            <ExerciseCard key={exercise.id} exercise={exercise} state={state} onChange={onChange} />
          ))}
        </div>
      ))}
      {!saved && (
        <div className="finish-bar">
          <span>
            {answered}/{items.length} respondidos
          </span>
          {error && <span className="error-text">{error}</span>}
          <button type="button" className="button primary" disabled={saving || answered === 0} onClick={finish}>
            {saving ? 'Salvando…' : 'Finalizar'}
          </button>
        </div>
      )}
    </>
  )
}

function PracticeMistakes({ mistakes, tasks, onDismiss }: { mistakes: Mistake[]; tasks: Map<string, Task>; onDismiss: (id: string) => void }) {
  return (
    <>
      <div className="setup-start">
        <Link to="/treino?foco=erros" className="button primary big">
          Treinar {mistakes.length === 1 ? 'este erro' : `estes ${mistakes.length} erros`}
        </Link>
      </div>
      <ul className="summary-missed mistakes-list">
        {mistakes.map(mistake => {
          const task = tasks.get(mistake.itemId)!
          return (
            <li key={mistake.itemId}>
              <span className="missed-prompt">
                {task.instruction}: <span className={task.promptLang === 'de' ? 'de' : undefined}>{task.prompt.replace(GAP, '___')}</span>
              </span>
              <span className="missed-given">{mistake.given[0] || '—'}</span>
              <span className="missed-expected">{mistake.expected[0]}</span>
              <span className="mistake-meta">
                {mistake.count > 1 ? `errou ${mistake.count} vezes · ` : ''}
                {dateTime(mistake.lastSeen)}
                <button type="button" className="mistake-dismiss" onClick={() => onDismiss(mistake.itemId)}>
                  Tirar da lista
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function MistakesPage() {
  const [params, setParams] = useSearchParams()
  const tag = params.get('tema')
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [round, setRound] = useState(0)

  const load = useCallback(() => {
    api.mistakes(tag ?? undefined).then(setMistakes, e => {
      setError(e instanceof ApiError ? e.message : 'Não foi possível carregar os erros.')
      setMistakes([])
    })
  }, [tag])

  useEffect(load, [load])

  const tasks = useMemo(() => new Map(allCandidates(lessons, 'hard').map(c => [c.id, c] as const)), [])
  const builtTasks = useMemo(() => {
    const out = new Map<string, Task>()
    for (const m of mistakes ?? []) {
      const candidate = tasks.get(m.itemId)
      if (candidate) out.set(m.itemId, candidate.build(Math.random))
    }
    return out
  }, [mistakes, tasks])

  const practice = (mistakes ?? []).filter(m => builtTasks.has(m.itemId))
  const fromLessons = useMemo(() => (mistakes ?? []).filter(m => lessonItemIds.has(m.itemId)), [mistakes])
  const orphans = (mistakes ?? []).filter(m => !builtTasks.has(m.itemId) && !lessonItemIds.has(m.itemId))
  const groups = useMemo(() => lessonGroups(fromLessons), [fromLessons])

  const dismiss = async (itemId: string) => {
    try {
      await api.dismissMistake(itemId)
      setMistakes(list => (list ?? []).filter(m => m.itemId !== itemId))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível tirar da lista.')
    }
  }

  const reload = () => {
    setRound(r => r + 1)
    load()
  }

  const tagLabel = tag ? (tagIndex[tag]?.label ?? tag) : null

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="display">Meus erros</h1>
        <p className="lead">
          O que você errou nas lições e no Treino. Acertou de novo, sai da lista. Quanto mais vezes você errou um item, mais ele aparece no sorteio do Treino.
        </p>
      </header>

      {tag && (
        <div className="focus-banner">
          <span>
            Só o tema <strong>{tagLabel}</strong> <TagLinks tags={[tag]} />
          </span>
          <button type="button" className="button small ghost" onClick={() => setParams({})}>
            Ver todos
          </button>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
      {mistakes === null && <p className="muted">Carregando…</p>}
      {mistakes && mistakes.length === 0 && !error && (
        <p className="muted">Nenhum erro na lista{tag ? ' neste tema' : ''}. Faça os exercícios de uma lição ou uma sessão de Treino.</p>
      )}

      {fromLessons.length > 0 && (
        <section>
          <h2 className="section-title">Exercícios das lições · {fromLessons.length}</h2>
          <LessonMistakes key={round} groups={groups} onSaved={reload} />
        </section>
      )}

      {practice.length > 0 && (
        <section>
          <h2 className="section-title">Treino · {practice.length}</h2>
          <PracticeMistakes mistakes={practice} tasks={builtTasks} onDismiss={dismiss} />
        </section>
      )}

      {orphans.length > 0 && (
        <section>
          <h2 className="section-title">Itens que mudaram no caderno · {orphans.length}</h2>
          <p className="muted">Estes itens não existem mais no conteúdo atual. Pode tirá-los da lista.</p>
          <ul className="summary-missed mistakes-list">
            {orphans.map(m => (
              <li key={m.itemId}>
                <span className="missed-given">{m.given.join(' · ') || '—'}</span>
                <span className="missed-expected">{m.expected.join(' · ')}</span>
                <span className="mistake-meta">
                  <button type="button" className="mistake-dismiss" onClick={() => dismiss(m.itemId)}>
                    Tirar da lista
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
