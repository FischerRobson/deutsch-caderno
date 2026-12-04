import { describe, expect, it } from 'vitest'
import { Rating } from 'ts-fsrs'
import type { StoredCard } from '../api'
import { glossary, lessons } from '../content'
import {
  afterRating,
  buildQueue,
  cardId,
  deckCards,
  deckEntries,
  formatInterval,
  GLOSSARY_DECK,
  newToday,
  nextCard,
  schedule,
  startSession,
  toReview,
  type FlashCard,
} from './flashcards'

const NOW = new Date(2026, 11, 3, 20, 0, 0)

function stored(id: string, due: Date, firstReview: Date): StoredCard {
  return {
    cardId: id,
    due: due.toISOString(),
    stability: 3,
    difficulty: 5,
    scheduledDays: 1,
    learningSteps: 0,
    reps: 1,
    lapses: 0,
    state: 2,
    lastReview: firstReview.toISOString(),
    firstReview: firstReview.toISOString(),
  }
}

const entries = deckEntries(lessons, glossary)
const cards = deckCards(entries)
const allDecks = [...lessons.map(l => l.id), GLOSSARY_DECK]
const yesterday = new Date(2026, 11, 2, 18, 0, 0)

describe('deck', () => {
  it('has the lesson vocabulary without numbers and each word once', () => {
    expect(entries.length).toBeGreaterThan(50)
    expect(entries.some(e => e.pos === 'number')).toBe(false)
    const keys = entries.map(e => `${e.article ?? ''} ${e.de}`.toLowerCase())
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('makes two cards per word with unique ids', () => {
    expect(cards).toHaveLength(entries.length * 2)
    expect(new Set(cards.map(c => c.id)).size).toBe(cards.length)
  })

  it('puts glossary words in the deck of the first lesson that uses them', () => {
    const fromGlossary = entries.filter(e => e.id.startsWith('g.'))
    expect(fromGlossary.length).toBeGreaterThan(0)
    for (const entry of fromGlossary) {
      const source = glossary.entries.find(g => g.id === entry.id)!
      const first = lessons.find(l => source.lessons.includes(l.id))
      expect(entry.lessonId).toBe(first?.id ?? null)
    }
    expect(entries.filter(e => e.lessonId === null).every(e => e.id.startsWith('g.'))).toBe(true)
  })
})

describe('queue', () => {
  it('starts with German → Portuguese new cards up to the limit', () => {
    const queue = buildQueue(cards, new Map(), allDecks, 10, NOW)
    expect(queue.due).toHaveLength(0)
    expect(queue.fresh).toHaveLength(10)
    expect(queue.fresh.every(c => c.direction === 'de-pt')).toBe(true)
    expect(queue.fresh[0].entry.lessonId).toBe(lessons[0].id)
  })

  it('counts new cards started today against the limit', () => {
    const first = cards.filter(c => c.direction === 'de-pt').slice(0, 4)
    const map = new Map(first.map(c => [c.id, stored(c.id, new Date(NOW.getTime() + 86400e3), new Date(NOW.getTime() - 3600e3))]))
    expect(newToday(map.values(), NOW)).toBe(4)
    expect(buildQueue(cards, map, allDecks, 10, NOW).fresh).toHaveLength(6)
  })

  it('introduces the reverse card only on a later day', () => {
    const card = cards[0]
    const reverse = cardId(card.entry.id, 'pt-de')
    const today = new Map([[card.id, stored(card.id, new Date(NOW.getTime() + 86400e3), new Date(NOW.getTime() - 60e3))]])
    expect(buildQueue(cards, today, allDecks, 50, NOW).fresh.some(c => c.id === reverse)).toBe(false)
    const before = new Map([[card.id, stored(card.id, new Date(NOW.getTime() + 86400e3), yesterday)]])
    expect(buildQueue(cards, before, allDecks, 50, NOW).fresh.some(c => c.id === reverse)).toBe(true)
  })

  it('returns due cards earliest first and only from the chosen decks', () => {
    const [a, b] = cards.filter(c => c.entry.lessonId === lessons[0].id)
    const other = cards.find(c => c.entry.lessonId === lessons[1].id)!
    const map = new Map([
      [a.id, stored(a.id, new Date(NOW.getTime() - 60e3), yesterday)],
      [b.id, stored(b.id, new Date(NOW.getTime() - 3600e3), yesterday)],
      [other.id, stored(other.id, new Date(NOW.getTime() - 3600e3), yesterday)],
    ])
    const queue = buildQueue(cards, map, [lessons[0].id], 0, NOW)
    expect(queue.due.map(c => c.id)).toEqual([b.id, a.id])
  })
})

describe('session', () => {
  const card = (i: number): FlashCard => cards[i]

  it('shows pending cards in order and brings a failed card back', () => {
    let session = startSession({ due: [card(0)], fresh: [card(2)], freshLeft: 0 })
    const first = nextCard(session, NOW)!
    expect(first.card.id).toBe(card(0).id)
    const again = schedule(undefined, Rating.Again, NOW)
    session = afterRating(first.rest, first.card, again, NOW)
    expect(session.later).toHaveLength(1)
    const second = nextCard(session, NOW)!
    expect(second.card.id).toBe(card(2).id)
    // Nothing pending: the learning card is shown ahead of time.
    const third = nextCard(second.rest, NOW)!
    expect(third.card.id).toBe(card(0).id)
    expect(nextCard(third.rest, NOW)).toBeNull()
  })

  it('does not bring back a card scheduled for another day', () => {
    const session = startSession({ due: [], fresh: [card(0)], freshLeft: 0 })
    const first = nextCard(session, NOW)!
    const easy = schedule(undefined, Rating.Easy, NOW)
    expect(easy.due.getTime() - NOW.getTime()).toBeGreaterThan(86400e3)
    expect(afterRating(first.rest, first.card, easy, NOW).later).toHaveLength(0)
  })

  it('turns the FSRS card into the API body', () => {
    const next = schedule(undefined, Rating.Good, NOW)
    const body = toReview(next, Rating.Good)
    expect(body.rating).toBe(3)
    expect(body.reps).toBe(1)
    expect(new Date(body.due).getTime()).toBeGreaterThan(NOW.getTime())
  })
})

describe('formatInterval', () => {
  it('uses minutes, hours, days, months and years', () => {
    expect(formatInterval(30e3)).toBe('1 min')
    expect(formatInterval(10 * 60e3)).toBe('10 min')
    expect(formatInterval(3 * 3600e3)).toBe('3 h')
    expect(formatInterval(86400e3)).toBe('1 dia')
    expect(formatInterval(12 * 86400e3)).toBe('12 dias')
    expect(formatInterval(60 * 86400e3)).toBe('2 meses')
    expect(formatInterval(500 * 86400e3)).toBe('1,4 anos')
  })
})
