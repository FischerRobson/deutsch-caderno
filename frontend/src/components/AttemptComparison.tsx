import type { AttemptSummary } from '../api'
import { lessons } from '../content'
import { delta, percent } from '../lib/format'

const NUMBER_MODES: Record<string, string> = {
  'numbers.to-words': 'Algarismos → extenso',
  'numbers.to-digits': 'Extenso → algarismos',
  'numbers.listen': 'Ouvir → algarismos',
}

export function exerciseLabel(exerciseId: string): string {
  if (NUMBER_MODES[exerciseId]) return NUMBER_MODES[exerciseId]
  for (const lesson of lessons) {
    const exercise = lesson.exercises.find(e => e.id === exerciseId)
    if (exercise) return `${exercise.letter}. ${exercise.title}`
  }
  return exerciseId
}

export function AttemptComparison({ current, previous }: { current: AttemptSummary; previous?: AttemptSummary }) {
  const before = new Map(previous?.exercises.map(e => [e.exerciseId, e.percent]))
  const ids = [...new Set([...current.exercises.map(e => e.exerciseId), ...(previous?.exercises.map(e => e.exerciseId) ?? [])])]
  const now = new Map(current.exercises.map(e => [e.exerciseId, e.percent]))
  return (
    <div className="result-card">
      <div className="result-score">
        <span className="result-percent">{percent(current.percent)}</span>
        {previous && (
          <span className="result-delta">
            antes {percent(previous.percent)} ({delta(current.percent, previous.percent)})
          </span>
        )}
      </div>
      <table className="compare-table">
        <thead>
          <tr>
            <th>Exercício</th>
            <th>Agora</th>
            {previous && <th>Antes</th>}
            {previous && <th>Δ</th>}
          </tr>
        </thead>
        <tbody>
          {ids.map(id => {
            const value = now.get(id)
            const old = before.get(id)
            const diff = value === undefined ? '' : delta(value, old)
            return (
              <tr key={id}>
                <td>{exerciseLabel(id)}</td>
                <td>{value === undefined ? '–' : percent(value)}</td>
                {previous && <td>{old === undefined ? '–' : percent(old)}</td>}
                {previous && <td className={diff.startsWith('+') ? 'up' : diff.startsWith('-') ? 'down' : ''}>{diff || '–'}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
