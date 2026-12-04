// Flashcards with spaced repetition (FSRS, via ts-fsrs). The browser schedules; the API only stores each card's
// state. One vocabulary entry gives two cards: German → Portuguese and Portuguese → German.

import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs'
import type { CardReview, StoredCard } from '../api'
import type { Article, Glossary, Lesson, PartOfSpeech, VocabExample } from '../content'
import { plainText, ptShort } from './practice'

export type CardDirection = 'de-pt' | 'pt-de'

export type DeckEntry = {
  id: string
  de: string
  article?: Article
  plural?: string | null
  pos: PartOfSpeech
  pt: string
  examples: VocabExample[]
  /** Lesson the word belongs to (for glossary words, the first lesson that uses it); "novo" words have none. */
  lessonId: string | null
}

export type FlashCard = {
  id: string
  entry: DeckEntry
  direction: CardDirection
}

export const GLOSSARY_DECK = 'glossar'

/** Learning cards due within this window are shown again in the same session instead of ending it. */
export const LEARN_AHEAD_MS = 20 * 60 * 1000

export const scheduler = fsrs(generatorParameters({ enable_fuzz: true }))

export const GRADES: { rating: Grade; label: string; key: string }[] = [
  { rating: Rating.Again, label: 'Errei', key: '1' },
  { rating: Rating.Hard, label: 'Difícil', key: '2' },
  { rating: Rating.Good, label: 'Bom', key: '3' },
  { rating: Rating.Easy, label: 'Fácil', key: '4' },
]

const lower = (text: string) => text.toLocaleLowerCase('de-DE')

/** Numbers stay in the Zahlen-Trainer; "ja / nein" style pairs are not one word. */
const eligible = (entry: { pos: PartOfSpeech; de: string }) => entry.pos !== 'number' && !entry.de.includes('/')

const entryKey = (entry: { de: string; article?: string }) => lower(`${entry.article ?? ''} ${plainText(entry.de)}`.trim())

/**
 * Lesson vocabulary in lesson order, then glossary words that are not already in a lesson's Wortschatz.
 * A glossary word joins the deck of the first lesson it appears in, so it unlocks with that lesson.
 */
export function deckEntries(lessons: Lesson[], glossary: Glossary): DeckEntry[] {
  const seen = new Set<string>()
  const entries: DeckEntry[] = []
  for (const lesson of lessons) {
    for (const group of lesson.vocabulary.groups) {
      if (group.kind !== 'entries') continue
      for (const entry of group.entries) {
        if (!eligible(entry) || seen.has(entryKey(entry))) continue
        seen.add(entryKey(entry))
        entries.push({ ...entry, examples: entry.examples ?? [], lessonId: lesson.id })
      }
    }
  }
  const order = new Map(lessons.map(l => [l.id, l.number]))
  for (const entry of glossary.entries) {
    if (!eligible(entry) || seen.has(entryKey(entry))) continue
    seen.add(entryKey(entry))
    const first = entry.lessons.filter(id => order.has(id)).sort((a, b) => order.get(a)! - order.get(b)!)[0]
    entries.push({ ...entry, examples: entry.examples ?? [], lessonId: first ?? null })
  }
  return entries
}

export const cardId = (entryId: string, direction: CardDirection) => `${entryId}.fc-${direction}`

export function deckCards(entries: DeckEntry[]): FlashCard[] {
  return entries.flatMap(entry => (['de-pt', 'pt-de'] as const).map(direction => ({ id: cardId(entry.id, direction), entry, direction })))
}

/** Which deck an entry belongs to: its lesson id, or the glossary. */
export const deckOf = (entry: DeckEntry) => entry.lessonId ?? GLOSSARY_DECK

export const withArticle = (entry: DeckEntry) => plainText(entry.article ? `${entry.article} ${entry.de}` : entry.de)

export function cardFront(card: FlashCard): string {
  return card.direction === 'de-pt' ? withArticle(card.entry) : ptShort(card.entry.pt)
}

// ---------- state ----------

export function toFsrs(stored: StoredCard): Card {
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    scheduled_days: stored.scheduledDays,
    learning_steps: stored.learningSteps,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state as State,
    last_review: new Date(stored.lastReview),
  }
}

export function toReview(card: Card, rating: Grade): CardReview {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: (card.last_review ?? new Date()).toISOString(),
    rating,
  }
}

export function startOfDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** New cards already started today (first review since local midnight). */
export function newToday(stored: Iterable<StoredCard>, now: Date): number {
  const midnight = startOfDay(now).getTime()
  let count = 0
  for (const card of stored) if (new Date(card.firstReview).getTime() >= midnight) count++
  return count
}

// ---------- queue ----------

export type Queue = {
  /** Cards already studied whose review is due, earliest first. */
  due: FlashCard[]
  /** New cards for today, in deck order. */
  fresh: FlashCard[]
  /** New cards left in the chosen decks, beyond today's limit. */
  freshLeft: number
}

/**
 * Builds today's queue for the chosen decks.
 * New cards come in deck order; a Portuguese → German card is only introduced on a later day than its
 * German → Portuguese sibling, so the same word is not asked both ways on its first day.
 */
export function buildQueue(cards: FlashCard[], stored: Map<string, StoredCard>, decks: string[], newLimit: number, now: Date): Queue {
  const chosen = new Set(decks)
  const inDeck = cards.filter(card => chosen.has(deckOf(card.entry)))
  const due = inDeck
    .filter(card => stored.has(card.id) && new Date(stored.get(card.id)!.due).getTime() <= now.getTime())
    .sort((a, b) => stored.get(a.id)!.due.localeCompare(stored.get(b.id)!.due))
  const midnight = startOfDay(now).getTime()
  const unseen = inDeck.filter(card => !stored.has(card.id))
  const ready = unseen.filter(card => {
    if (card.direction === 'de-pt') return true
    const sibling = stored.get(cardId(card.entry.id, 'de-pt'))
    return sibling !== undefined && new Date(sibling.firstReview).getTime() < midnight
  })
  const room = Math.max(0, newLimit - newToday(stored.values(), now))
  const fresh = ready.slice(0, room)
  return { due, fresh, freshLeft: unseen.length - fresh.length }
}

// ---------- session ----------

export type Session = {
  /** Cards not shown yet, in order: due reviews first, then new cards. */
  pending: FlashCard[]
  /** Cards rated in this session that are still learning, with their next due time. */
  later: { card: FlashCard; due: number }[]
}

export function startSession(queue: Queue): Session {
  return { pending: [...queue.due, ...queue.fresh], later: [] }
}

/** The next card to show, and the session without it; null when the session is over. */
export function nextCard(session: Session, now: Date): { card: FlashCard; rest: Session } | null {
  const t = now.getTime()
  const later = [...session.later].sort((a, b) => a.due - b.due)
  if (later.length && later[0].due <= t) return { card: later[0].card, rest: { pending: session.pending, later: later.slice(1) } }
  if (session.pending.length) return { card: session.pending[0], rest: { pending: session.pending.slice(1), later } }
  if (later.length && later[0].due <= t + LEARN_AHEAD_MS) return { card: later[0].card, rest: { pending: [], later: later.slice(1) } }
  return null
}

/** After a rating: a card due again soon (learning steps) comes back in this session. */
export function afterRating(session: Session, card: FlashCard, next: Card, now: Date): Session {
  const due = next.due.getTime()
  if (due - now.getTime() > LEARN_AHEAD_MS) return session
  return { ...session, later: [...session.later.filter(l => l.card.id !== card.id), { card, due }] }
}

export function schedule(stored: StoredCard | undefined, rating: Grade, now: Date): Card {
  const current = stored ? toFsrs(stored) : createEmptyCard(now)
  return scheduler.next(current, now, rating).card
}

/** Next interval for every rating, for the buttons. */
export function previewIntervals(stored: StoredCard | undefined, now: Date): Record<Grade, string> {
  const current = stored ? toFsrs(stored) : createEmptyCard(now)
  const preview = scheduler.repeat(current, now)
  const out = {} as Record<Grade, string>
  for (const { rating } of GRADES) out[rating] = formatInterval(preview[rating].card.due.getTime() - now.getTime())
  return out
}

export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(hours / 24)
  if (days < 31) return days === 1 ? '1 dia' : `${days} dias`
  const months = Math.round(days / 30)
  if (months < 12) return months === 1 ? '1 mês' : `${months} meses`
  const years = Math.round((days / 365) * 10) / 10
  return years === 1 ? '1 ano' : `${String(years).replace('.', ',')} anos`
}
