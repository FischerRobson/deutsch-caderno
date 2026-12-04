import { authorizedFetch } from './auth'
import type { Verdict } from './lib/grading'

export type AnswerRecord = {
  itemId: string
  exerciseId: string
  tags: string[]
  given: string[]
  expected: string[]
  verdict: Verdict
  reasons: string[]
  score: number
  trackMistake: boolean
}

export type AttemptInput = {
  scope: string
  title: string
  startedAt: string
  finishedAt: string
  answers: AnswerRecord[]
}

export type ExerciseSummary = {
  exerciseId: string
  items: number
  score: number
  percent: number
}

export type AttemptSummary = {
  id: string
  scope: string
  title: string
  startedAt: string
  finishedAt: string
  items: number
  score: number
  percent: number
  exercises: ExerciseSummary[]
}

export type Attempt = AttemptSummary & { answers: AnswerRecord[] }

export type TimelinePoint = {
  attemptId: string
  scope: string
  title: string
  finishedAt: string
  percent: number
}

export type Mistake = {
  itemId: string
  exerciseId: string
  scope: string
  tags: string[]
  given: string[]
  expected: string[]
  reasons: string[]
  count: number
  lastSeen: string
}

export type ScopeProgress = {
  scope: string
  attempts: number
  bestPercent: number
  lastFinishedAt: string
}

export type TagStat = {
  tag: string
  seen: number
  wrong: number
  almost: number
  /** Percent, "quase" counts half. */
  errorRate: number
  lastSeen: string
}

/** FSRS state of a flashcard, as the API stores it. */
export type StoredCard = {
  cardId: string
  due: string
  stability: number
  difficulty: number
  scheduledDays: number
  learningSteps: number
  reps: number
  lapses: number
  state: number
  lastReview: string
  firstReview: string
}

export type CardReview = Omit<StoredCard, 'cardId' | 'firstReview'> & { rating: number }

export type Language = 'de' | 'pt'

export type TranslationResult = {
  text: string
  from: Language
  to: Language
  translation: string
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await authorizedFetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
  } catch {
    throw new ApiError(0, 'Sem conexão com a API.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(response.status, body?.message ?? `Erro ${response.status}`)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

const query = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : ''
}

export const api = {
  version: () => request<{ version: string }>('/api/version'),
  saveAttempt: (input: AttemptInput) => request<AttemptSummary>('/api/attempts', { method: 'POST', body: JSON.stringify(input) }),
  attempts: (scope?: string, limit?: number) => request<AttemptSummary[]>(`/api/attempts${query({ scope, limit })}`),
  attempt: (id: string) => request<Attempt>(`/api/attempts/${encodeURIComponent(id)}`),
  mistakes: (tag?: string) => request<Mistake[]>(`/api/mistakes${query({ tag })}`),
  dismissMistake: (itemId: string) => request<void>(`/api/mistakes/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
  progressScopes: () => request<ScopeProgress[]>('/api/progress/scopes'),
  tagStats: () => request<TagStat[]>('/api/stats/tags'),
  cards: () => request<StoredCard[]>('/api/cards'),
  reviewCard: (cardId: string, review: CardReview) =>
    request<StoredCard>(`/api/cards/${encodeURIComponent(cardId)}`, { method: 'PUT', body: JSON.stringify(review) }),
  resetCard: (cardId: string) => request<void>(`/api/cards/${encodeURIComponent(cardId)}`, { method: 'DELETE' }),
  timeline: (scope?: string) => request<TimelinePoint[]>(`/api/progress/timeline${query({ scope })}`),
  translate: (text: string, from: Language, to: Language) =>
    request<TranslationResult>('/api/translate', { method: 'POST', body: JSON.stringify({ text, from, to }) }),
}
