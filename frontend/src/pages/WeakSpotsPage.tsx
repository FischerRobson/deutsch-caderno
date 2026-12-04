import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError, type Mistake, type TagStat } from '../api'
import { useProgression } from '../components/ProgressionContext'
import { lessons, tagTarget, tags as tagIndex } from '../content'
import { dateTime } from '../lib/format'
import { allCandidates } from '../lib/practice'

/** Below this many answers the error rate says little: the tag is listed apart. */
export const MIN_SEEN = 5

/** Error rate from which a tag is suggested for review. */
export const WEAK_RATE = 20

const label = (tag: string) => tagIndex[tag]?.label ?? tag

export function rankTags(stats: TagStat[]): { ranked: TagStat[]; few: TagStat[] } {
  const ranked = stats.filter(s => s.seen >= MIN_SEEN).sort((a, b) => b.errorRate - a.errorRate || b.seen - a.seen)
  const few = stats.filter(s => s.seen < MIN_SEEN).sort((a, b) => b.errorRate - a.errorRate || label(a.tag).localeCompare(label(b.tag)))
  return { ranked, few }
}

function TagRow({ stat, mistakes, trainable }: { stat: TagStat; mistakes: number; trainable: boolean }) {
  const target = tagTarget(stat.tag)
  const level = stat.errorRate >= 40 ? 'high' : stat.errorRate >= WEAK_RATE ? 'mid' : 'low'
  return (
    <li className="weak-row">
      <div className="weak-head">
        <span className="weak-label">{label(stat.tag)}</span>
        <span className={`weak-rate weak-${level}`}>{Math.round(stat.errorRate)}% de erro</span>
      </div>
      <div className="weak-bar" aria-hidden="true">
        <span className={`weak-${level}`} style={{ width: `${Math.min(100, stat.errorRate)}%` }} />
      </div>
      <p className="weak-meta">
        {stat.wrong} errad{stat.wrong === 1 ? 'a' : 'as'}
        {stat.almost > 0 ? ` · ${stat.almost} quase` : ''} · {stat.seen} respondid{stat.seen === 1 ? 'a' : 'as'} · última vez {dateTime(stat.lastSeen)}
      </p>
      <div className="weak-actions">
        {target && (
          <Link to={target.href} className="button small">
            Revisar a regra
          </Link>
        )}
        {trainable && (
          <Link to={`/treino?tema=${encodeURIComponent(stat.tag)}`} className="button small">
            Treinar este tema
          </Link>
        )}
        {mistakes > 0 && (
          <Link to={`/erros?tema=${encodeURIComponent(stat.tag)}`} className="button small ghost">
            {mistakes} erro{mistakes > 1 ? 's' : ''} na lista
          </Link>
        )}
      </div>
    </li>
  )
}

export function WeakSpotsPage() {
  const [stats, setStats] = useState<TagStat[] | null>(null)
  const [mistakes, setMistakes] = useState<Mistake[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.tagStats().then(setStats, e => {
      setError(e instanceof ApiError ? e.message : 'Não foi possível carregar as estatísticas.')
      setStats([])
    })
    api.mistakes().then(setMistakes, () => undefined)
  }, [])

  const { progression } = useProgression()
  // The Treino only draws from completed lessons, so a tag is trainable when one of those has items about it.
  const trainable = useMemo(
    () => new Set(allCandidates(lessons.filter(l => progression.completed.includes(l.id)), 'easy').flatMap(c => c.tags)),
    [progression.completed],
  )
  const mistakesPerTag = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of mistakes) for (const tag of new Set(m.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    return counts
  }, [mistakes])

  const { ranked, few } = useMemo(() => rankTags(stats ?? []), [stats])
  const suggestions = ranked.filter(s => s.errorRate >= WEAK_RATE).slice(0, 3)
  const row = (stat: TagStat) => <TagRow key={stat.tag} stat={stat} mistakes={mistakesPerTag.get(stat.tag) ?? 0} trainable={trainable.has(stat.tag)} />

  return (
    <div className="page practice-page">
      <header className="page-header">
        <h1 className="display">Pontos fracos</h1>
        <p className="lead">
          A taxa de erro de cada tema de gramática e vocabulário, juntando lições, Treino e Zahlen-Trainer. "Quase" conta meio erro.
        </p>
      </header>

      {error && <p className="error-text">{error}</p>}
      {stats === null && <p className="muted">Carregando…</p>}
      {stats && stats.length === 0 && !error && <p className="muted">Ainda não há respostas. Faça exercícios ou uma sessão de Treino.</p>}

      {stats && stats.length > 0 && (
        <div className="focus-banner weak-suggestion">
          {suggestions.length > 0 ? (
            <span>
              Revise primeiro:{' '}
              {suggestions.map((s, i) => (
                <span key={s.tag}>
                  {i > 0 && (i === suggestions.length - 1 ? ' e ' : ', ')}
                  <strong>{label(s.tag)}</strong>
                </span>
              ))}
              .
            </span>
          ) : ranked.length > 0 ? (
            <span>Nenhum tema passa de {WEAK_RATE}% de erro. Continue assim!</span>
          ) : (
            <span>Responda ao menos {MIN_SEEN} itens de um tema para ele entrar no ranking.</span>
          )}
        </div>
      )}

      {ranked.length > 0 && (
        <section>
          <h2 className="section-title">Do mais difícil ao mais fácil</h2>
          <ul className="weak-list">{ranked.map(row)}</ul>
        </section>
      )}

      {few.length > 0 && (
        <section>
          <h2 className="section-title">Poucos dados ainda</h2>
          <p className="muted">Menos de {MIN_SEEN} respostas: a taxa ainda pode mudar muito.</p>
          <ul className="weak-list">{few.map(row)}</ul>
        </section>
      )}
    </div>
  )
}
