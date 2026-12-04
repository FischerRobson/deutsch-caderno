import { useCallback, useEffect, useMemo, useState } from 'react'
import { LockIcon } from '../components/LockIcon'
import type { Grade } from 'ts-fsrs'
import { api, ApiError, type StoredCard } from '../api'
import { useProgression } from '../components/ProgressionContext'
import { SpeakButton } from '../components/SpeakButton'
import { glossary, lessons } from '../content'
import {
  afterRating,
  buildQueue,
  cardFront,
  deckCards,
  deckEntries,
  deckOf,
  GLOSSARY_DECK,
  GRADES,
  newToday,
  nextCard,
  previewIntervals,
  schedule,
  startSession,
  toReview,
  withArticle,
  type FlashCard,
  type Session,
} from '../lib/flashcards'
import { plainText } from '../lib/practice'

const STORAGE_KEY = 'deutsch.flashcards'
const NEW_LIMITS = [5, 10, 20, 30]

type Settings = { decks: string[]; newPerDay: number }

const ALL_DECKS = [...lessons.map(l => l.id), GLOSSARY_DECK]

function loadSettings(): Settings {
  const base: Settings = { decks: ALL_DECKS, newPerDay: 10 }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Settings> | null
    if (saved) Object.assign(base, saved)
  } catch {
    // ignore broken storage
  }
  base.decks = base.decks.filter(d => ALL_DECKS.includes(d))
  if (!base.decks.length) base.decks = ALL_DECKS
  return base
}

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value])

const entries = deckEntries(lessons, glossary)
const cards = deckCards(entries)

/** Chosen decks limited to the unlocked lessons (plus the "novo" glossary words); none chosen means all of them. */
function activeDecks(chosen: string[], unlocked: string[]): string[] {
  const allowed = [...unlocked, GLOSSARY_DECK]
  const decks = chosen.filter(d => allowed.includes(d))
  return decks.length ? decks : allowed
}

/** Cards for today with the saved settings, for the home page. */
export function flashcardsToday(stored: StoredCard[], unlocked: string[]): number {
  const settings = loadSettings()
  const queue = buildQueue(cards, new Map(stored.map(c => [c.cardId, c])), activeDecks(settings.decks, unlocked), settings.newPerDay, new Date())
  return queue.due.length + queue.fresh.length
}

// ---------- one card ----------

function CardFace({ card, revealed }: { card: FlashCard; revealed: boolean }) {
  const { entry } = card
  const german = withArticle(entry)
  const toPt = card.direction === 'de-pt'
  return (
    <section className="flash-card" aria-live="polite">
      <p className="flash-direction">{toPt ? 'O que significa?' : entry.article ? 'Como se diz em alemão? (com o artigo)' : 'Como se diz em alemão?'}</p>
      <p className={`flash-front${toPt ? ' de' : ''}`} lang={toPt ? 'de' : 'pt-BR'}>
        {cardFront(card)}
        {toPt && (
          <>
            {' '}
            <SpeakButton text={german} small />
          </>
        )}
      </p>
      {revealed && (
        <div className="flash-back">
          {toPt ? (
            <p className="flash-answer">{plainText(entry.pt)}</p>
          ) : (
            <p className="flash-answer de" lang="de">
              {german} <SpeakButton text={german} small />
            </p>
          )}
          {entry.plural && (
            <p className="flash-detail">
              Plural: <span className="de">die {plainText(entry.plural)}</span>
            </p>
          )}
          {!toPt && plainText(entry.pt) !== cardFront(card) && <p className="flash-detail">{plainText(entry.pt)}</p>}
          {entry.examples.slice(0, 2).map(example => (
            <p key={example.de} className="flash-example">
              <span className="de" lang="de">
                {plainText(example.de)}
              </span>{' '}
              <SpeakButton text={plainText(example.de)} small />
              {example.pt && <span className="flash-example-pt">{plainText(example.pt)}</span>}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}

// ---------- session ----------

type Result = { rating: Grade; card: FlashCard }

function Review({
  initial,
  total,
  stored,
  onSaved,
  onFinish,
}: {
  initial: Session
  total: number
  stored: Map<string, StoredCard>
  onSaved: (card: StoredCard) => void
  onFinish: (results: Result[]) => void
}) {
  const [current, setCurrent] = useState(() => nextCard(initial, new Date()))
  const [revealed, setRevealed] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const intervals = useMemo(() => (current ? previewIntervals(stored.get(current.card.id), new Date()) : null), [current, stored])

  const rate = useCallback(
    async (rating: Grade) => {
      if (!current || saving) return
      const now = new Date()
      const next = schedule(stored.get(current.card.id), rating, now)
      setSaving(true)
      try {
        onSaved(await api.reviewCard(current.card.id, toReview(next, rating)))
        setError(null)
      } catch (e) {
        // The session goes on; the card keeps its old state on the server and comes back next time.
        setError(e instanceof ApiError ? `Não foi possível salvar: ${e.message}` : 'Não foi possível salvar a revisão.')
      } finally {
        setSaving(false)
      }
      const rest = afterRating(current.rest, current.card, next, now)
      const all = [...results, { rating, card: current.card }]
      setResults(all)
      const following = nextCard(rest, new Date())
      setRevealed(false)
      if (following) setCurrent(following)
      else onFinish(all)
    },
    [current, saving, stored, onSaved, results, onFinish],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') {
        if (!revealed) {
          event.preventDefault()
          setRevealed(true)
        }
        return
      }
      const grade = GRADES.find(g => g.key === event.key)
      if (revealed && grade) rate(grade.rating)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [revealed, rate])

  if (!current) return null
  const left = current.rest.pending.length + current.rest.later.length + 1
  const done = Math.min(total, results.length)

  return (
    <div className="practice-session flash-session">
      <div className="session-top">
        <button type="button" className="session-quit" aria-label="Parar a revisão" onClick={() => onFinish(results)}>
          ×
        </button>
        <div className="session-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ width: `${(done / Math.max(total, 1)) * 100}%` }} />
        </div>
        <span className="session-count">{left} restantes</span>
      </div>

      <CardFace key={`${current.card.id}-${results.length}`} card={current.card} revealed={revealed} />

      <div className="session-bar flash-bar">
        {error && <span className="error-text">{error}</span>}
        {!revealed ? (
          <button type="button" className="button primary big" onClick={() => setRevealed(true)}>
            Mostrar resposta
          </button>
        ) : (
          <div className="grade-buttons" role="group" aria-label="Como foi?">
            {GRADES.map(grade => (
              <button key={grade.rating} type="button" className={`grade-button grade-${grade.rating}`} disabled={saving} onClick={() => rate(grade.rating)}>
                <span className="grade-label">{grade.label}</span>
                <span className="grade-interval">{intervals?.[grade.rating]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- page ----------

type Phase = { name: 'setup' } | { name: 'run'; session: Session; total: number; key: number } | { name: 'done'; results: Result[] }

export function FlashcardsPage() {
  const [saved, setSettings] = useState(loadSettings)
  const { progression } = useProgression()
  const settings = useMemo(() => ({ ...saved, decks: activeDecks(saved.decks, progression.unlocked) }), [saved, progression.unlocked])
  const [stored, setStored] = useState<Map<string, StoredCard> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>({ name: 'setup' })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  }, [saved])

  const load = useCallback(() => {
    api.cards().then(
      list => setStored(new Map(list.map(c => [c.cardId, c]))),
      e => {
        setError(e instanceof ApiError ? e.message : 'Não foi possível carregar os cartões.')
        setStored(new Map())
      },
    )
  }, [])

  useEffect(load, [load])

  const now = new Date()
  const queue = useMemo(() => (stored ? buildQueue(cards, stored, settings.decks, settings.newPerDay, new Date()) : null), [stored, settings])
  const learned = stored ? [...stored.keys()].length : 0
  const startedToday = stored ? newToday(stored.values(), now) : 0
  const perDeck = useMemo(() => {
    const counts = new Map<string, number>()
    for (const card of cards) counts.set(deckOf(card.entry), (counts.get(deckOf(card.entry)) ?? 0) + 1)
    return counts
  }, [])

  const onSaved = useCallback((card: StoredCard) => setStored(map => new Map(map ?? []).set(card.cardId, card)), [])

  const start = () => {
    if (!queue) return
    const session = startSession(queue)
    const total = session.pending.length
    if (total === 0) return
    setPhase({ name: 'run', session, total, key: Date.now() })
  }

  const finish = (results: Result[]) => setPhase({ name: 'done', results })

  if (phase.name === 'run' && stored) {
    return (
      <div className="page practice-page">
        <Review key={phase.key} initial={phase.session} total={phase.total} stored={stored} onSaved={onSaved} onFinish={finish} />
      </div>
    )
  }

  if (phase.name === 'done') {
    const count = (rating: number) => phase.results.filter(r => r.rating === rating).length
    return (
      <div className="page practice-page">
        <div className="practice-summary">
          <p className="summary-score">{phase.results.length}</p>
          <p className="summary-counts">revisões nesta sessão</p>
          <p className="muted">{GRADES.map(g => `${count(g.rating)} ${g.label.toLowerCase()}`).join(' · ')}</p>
          <div className="setup-start">
            <button type="button" className="button primary big" onClick={() => setPhase({ name: 'setup' })}>
              Voltar
            </button>
          </div>
        </div>
      </div>
    )
  }

  const dueCount = queue?.due.length ?? 0
  const freshCount = queue?.fresh.length ?? 0

  return (
    <div className="page practice-page">
      <header className="page-header">
        <h1 className="display">Flashcards</h1>
        <p className="lead">
          O vocabulário das lições e do glossário, nas duas direções. Cada cartão volta no dia certo para você não esquecer: o que você erra volta logo, o que
          você sabe demora mais.
        </p>
      </header>

      {error && <p className="error-text">{error}</p>}

      <div className="flash-stats" aria-busy={!stored}>
        <div className="flash-stat">
          <span className="flash-stat-value">{stored ? dueCount : '–'}</span>
          <span className="flash-stat-label">para revisar</span>
        </div>
        <div className="flash-stat">
          <span className="flash-stat-value">{stored ? freshCount : '–'}</span>
          <span className="flash-stat-label">novos hoje</span>
        </div>
        <div className="flash-stat">
          <span className="flash-stat-value">{stored ? learned : '–'}</span>
          <span className="flash-stat-label">de {cards.length} já vistos</span>
        </div>
      </div>

      <div className="setup-start flash-start">
        <button type="button" className="button primary big" disabled={!stored || dueCount + freshCount === 0} onClick={start}>
          {dueCount + freshCount > 0 ? `Começar · ${dueCount + freshCount} cartões` : 'Tudo em dia'}
        </button>
        {stored && dueCount + freshCount === 0 && (
          <span className="muted">{(queue?.freshLeft ?? 0) > 0 ? 'Limite de novos de hoje atingido. Volte amanhã ou aumente o limite.' : 'Nenhum cartão para hoje nos baralhos escolhidos.'}</span>
        )}
      </div>

      <fieldset className="setup-group">
        <legend>Baralhos</legend>
        <div className="chips">
          {lessons.map(lesson =>
            progression.unlocked.includes(lesson.id) ? (
              <button
                key={lesson.id}
                type="button"
                className={`chip${settings.decks.includes(lesson.id) ? ' active' : ''}`}
                aria-pressed={settings.decks.includes(lesson.id)}
                onClick={() => setSettings({ ...settings, decks: toggle(settings.decks, lesson.id) })}
              >
                {lesson.number} · {lesson.title} <span className="chip-count">{perDeck.get(lesson.id) ?? 0}</span>
              </button>
            ) : (
              <button key={lesson.id} type="button" className="chip locked" disabled title="Abre junto com a lição">
                <LockIcon /> {lesson.number} · {lesson.title}
              </button>
            ),
          )}
          <button
            type="button"
            className={`chip${settings.decks.includes(GLOSSARY_DECK) ? ' active' : ''}`}
            aria-pressed={settings.decks.includes(GLOSSARY_DECK)}
            onClick={() => setSettings({ ...settings, decks: toggle(settings.decks, GLOSSARY_DECK) })}
          >
            Glossar · palavras novas <span className="chip-count">{perDeck.get(GLOSSARY_DECK) ?? 0}</span>
          </button>
        </div>
      </fieldset>

      <fieldset className="setup-group">
        <legend>Cartões novos por dia</legend>
        <div className="chips">
          {NEW_LIMITS.map(limit => (
            <button
              key={limit}
              type="button"
              className={`chip${settings.newPerDay === limit ? ' active' : ''}`}
              aria-pressed={settings.newPerDay === limit}
              onClick={() => setSettings({ ...settings, newPerDay: limit })}
            >
              {limit}
            </button>
          ))}
        </div>
        <p className="muted small-note">Hoje você já começou {startedToday}. Cada palavra nova vira dois cartões: o contrário (português → alemão) entra a partir do dia seguinte.</p>
      </fieldset>

      <p className="muted small-note">Atalhos no teclado: espaço mostra a resposta, 1 a 4 avaliam.</p>
    </div>
  )
}
