import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, type AttemptSummary } from '../api'
import { AttemptComparison } from '../components/AttemptComparison'
import { lessons } from '../content'
import { dateTime, delta, percent, shortDate } from '../lib/format'

function scopeLabel(scope: string): string {
  if (scope === 'numbers') return 'Zahlen-Trainer'
  if (scope === 'practice') return 'Treino'
  if (scope === 'mistakes') return 'Meus erros'
  const lesson = lessons.find(l => `lesson:${l.id}` === scope)
  return lesson ? `Lektion ${lesson.number} · ${lesson.title}` : scope
}

const W = 640
const H = 220
const PAD = { top: 16, right: 16, bottom: 28, left: 40 }

function EvolutionChart({ attempts }: { attempts: AttemptSummary[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (attempts.length === 1 ? innerW / 2 : (i / (attempts.length - 1)) * innerW)
  const y = (p: number) => PAD.top + innerH - (p / 100) * innerH
  const path = attempts.map((a, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(a.percent).toFixed(1)}`).join(' ')
  const active = hover === null ? null : attempts[hover]

  const onMove = (event: React.PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const px = ((event.clientX - box.left) / box.width) * innerW
    const index = attempts.length === 1 ? 0 : Math.round((px / innerW) * (attempts.length - 1))
    setHover(Math.max(0, Math.min(attempts.length - 1, index)))
  }

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolução da nota por tentativa">
        {[0, 50, 100].map(p => (
          <g key={p}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(p)} y2={y(p)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(p) + 4} textAnchor="end" className="chart-axis">
              {p}%
            </text>
          </g>
        ))}
        <text x={x(0)} y={H - 8} textAnchor={attempts.length === 1 ? 'middle' : 'start'} className="chart-axis">
          {shortDate(attempts[0].finishedAt)}
        </text>
        {attempts.length > 1 && (
          <text x={x(attempts.length - 1)} y={H - 8} textAnchor="end" className="chart-axis">
            {shortDate(attempts[attempts.length - 1].finishedAt)}
          </text>
        )}
        {active && <line x1={x(hover!)} x2={x(hover!)} y1={PAD.top} y2={PAD.top + innerH} className="chart-crosshair" />}
        <path d={path} className="chart-line" />
        {attempts.map((a, i) => (
          <circle key={a.id} cx={x(i)} cy={y(a.percent)} r={hover === i ? 6 : 4.5} className="chart-dot" />
        ))}
        <text x={x(attempts.length - 1)} y={y(attempts[attempts.length - 1].percent) - 12} textAnchor="end" className="chart-label">
          {percent(attempts[attempts.length - 1].percent)}
        </text>
        <rect
          x={PAD.left}
          y={PAD.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {active && (
        <div className="chart-tooltip" style={{ left: `${(x(hover!) / W) * 100}%` }}>
          <strong>{percent(active.percent)}</strong>
          <span>{dateTime(active.finishedAt)}</span>
          <span>
            {active.items} itens
          </span>
        </div>
      )}
    </figure>
  )
}

export function ProgressPage() {
  const [params, setParams] = useSearchParams()
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    api.attempts(undefined, 200).then(setAttempts, e => {
      setError(e.message)
      setAttempts([])
    })
  }, [])

  const scopes = useMemo(() => [...new Set((attempts ?? []).map(a => a.scope))], [attempts])
  const scope = params.get('scope') ?? scopes[0]
  const series = useMemo(() => (attempts ?? []).filter(a => a.scope === scope).sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)), [attempts, scope])
  const newestFirst = [...series].reverse()
  const current = newestFirst.find(a => a.id === selected) ?? newestFirst[0]
  const currentIndex = current ? series.indexOf(current) : -1
  const previous = currentIndex > 0 ? series[currentIndex - 1] : undefined

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="display">Fortschritt</h1>
        <p className="lead">Cada tentativa fica salva. Compare com as anteriores, exercício por exercício.</p>
      </header>

      {error && <p className="error-text">{error}</p>}
      {attempts && attempts.length === 0 && !error && <p className="muted">Nenhuma tentativa ainda. Faça os exercícios de uma lição ou uma sessão de números.</p>}

      {scopes.length > 0 && (
        <div className="chips" role="group" aria-label="Escolha o que ver">
          {scopes.map(s => (
            <button
              key={s}
              type="button"
              className={`chip${s === scope ? ' active' : ''}`}
              onClick={() => {
                setSelected(null)
                setParams({ scope: s })
              }}
            >
              {scopeLabel(s)}
            </button>
          ))}
        </div>
      )}

      {series.length > 0 && (
        <>
          <h2 className="section-title">{scopeLabel(scope!)}: nota por tentativa</h2>
          <EvolutionChart attempts={series} />

          {current && (
            <>
              <h2 className="section-title">
                Tentativa de {dateTime(current.finishedAt)} {previous ? `comparada com ${dateTime(previous.finishedAt)}` : ''}
              </h2>
              <AttemptComparison current={current} previous={previous} />
            </>
          )}

          <h2 className="section-title">Todas as tentativas</h2>
          <div className="table-wrap">
            <table className="grammar-table attempts-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Nota</th>
                  <th>Δ</th>
                  <th>Itens</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {newestFirst.map(attempt => {
                  const index = series.indexOf(attempt)
                  const diff = index > 0 ? delta(attempt.percent, series[index - 1].percent) : ''
                  return (
                    <tr key={attempt.id} className={attempt.id === current?.id ? 'selected-row' : undefined}>
                      <td>{dateTime(attempt.finishedAt)}</td>
                      <td>{percent(attempt.percent)}</td>
                      <td className={diff.startsWith('+') ? 'up' : diff.startsWith('-') ? 'down' : ''}>{diff || '–'}</td>
                      <td>{attempt.items}</td>
                      <td>
                        <button type="button" className="button small ghost" onClick={() => setSelected(attempt.id)}>
                          Comparar
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
