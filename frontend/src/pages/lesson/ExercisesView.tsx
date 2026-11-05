import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError, type AttemptSummary } from '../../api'
import { lessonScope, type Lesson } from '../../content'
import { AttemptComparison } from '../../components/AttemptComparison'
import { ExerciseCard } from '../../exercises/ExerciseCard'
import { graded, toRecords, type ExerciseState, type ItemState } from '../../exercises/model'
import { dateTime, percent } from '../../lib/format'

export function ExercisesView({ lesson }: { lesson: Lesson }) {
  const scope = lessonScope(lesson)
  const [state, setState] = useState<ExerciseState>({})
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [history, setHistory] = useState<AttemptSummary[] | null>(null)
  const [saved, setSaved] = useState<{ current: AttemptSummary; previous?: AttemptSummary } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadHistory = useCallback(() => {
    api.attempts(scope, 10).then(setHistory, () => setHistory([]))
  }, [scope])

  useEffect(loadHistory, [loadHistory])

  const items = useMemo(() => lesson.exercises.filter(graded).flatMap(e => e.items), [lesson])
  const answered = items.filter(item => state[item.id]?.results).length
  const best = history?.reduce<AttemptSummary | undefined>((a, b) => (!a || b.percent > a.percent ? b : a), undefined)

  const onChange = useCallback((itemId: string, next: ItemState) => setState(current => ({ ...current, [itemId]: next })), [])

  const finish = async () => {
    const missing = items.length - answered
    if (missing > 0 && !window.confirm(`Faltam ${missing} itens. Eles contam como erro. Finalizar assim mesmo?`)) return
    setSaving(true)
    setError(null)
    try {
      const previous = history?.[0]
      const current = await api.saveAttempt({
        scope,
        title: `Lektion ${lesson.number} · ${lesson.title}`,
        startedAt,
        finishedAt: new Date().toISOString(),
        answers: toRecords(lesson.exercises, state),
      })
      setSaved({ current, previous })
      loadHistory()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar a tentativa.')
    } finally {
      setSaving(false)
    }
  }

  const restart = () => {
    setState({})
    setSaved(null)
    setError(null)
    setStartedAt(new Date().toISOString())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="exercises">
      <div className="attempt-bar">
        <span>
          {history === null
            ? 'Carregando tentativas…'
            : history.length === 0
              ? 'Primeira tentativa desta lição.'
              : `Última: ${percent(history[0].percent)} em ${dateTime(history[0].finishedAt)} · Melhor: ${percent(best!.percent)} · ${history.length} tentativa${history.length > 1 ? 's' : ''}`}
        </span>
        <Link to={`/progress?scope=${encodeURIComponent(scope)}`} className="text-link">
          Ver evolução
        </Link>
      </div>

      {error && <p className="error-text">{error}</p>}

      {saved && (
        <>
          <AttemptComparison current={saved.current} previous={saved.previous} />
          <div className="toolbar">
            <button type="button" className="button" onClick={restart}>
              Refazer a lição
            </button>
          </div>
        </>
      )}

      {lesson.exercises.map(exercise => (
        <ExerciseCard key={exercise.id} exercise={exercise} state={state} onChange={onChange} />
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
    </div>
  )
}
