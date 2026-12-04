// Lesson progression: lesson 1 is open; each next lesson opens when the one before is completed,
// that is, when its best attempt in the exercises reached PASS_PERCENT. A lower attempt later does not close it again.
// The admin can also release lessons for a user (all or some): those are open whatever the progression says, and the
// Treino can use them.

import type { ScopeProgress, Unlocks } from '../api'
import type { Lesson } from '../content'

export const PASS_PERCENT = 80

export type LessonStatus = 'done' | 'open' | 'locked'

export type LessonProgress = {
  lessonId: string
  status: LessonStatus
  /** Best percent in the lesson exercises, undefined before the first attempt. */
  best?: number
  attempts: number
  /** Open because the admin released it, not because of the progression. */
  released: boolean
}

export type Progression = {
  byLesson: Map<string, LessonProgress>
  /** Lessons completed in order, plus the ones the admin released (the Treino draws from these). */
  completed: string[]
  /** Completed lessons plus the one being studied now (lessons and flashcards). */
  unlocked: string[]
  /** The first lesson of the progression not completed yet, if any. */
  current?: Lesson
}

export const NO_UNLOCKS: Unlocks = { all: false, lessons: [] }

export function computeProgression(lessons: Lesson[], scopes: ScopeProgress[], unlocks: Unlocks = NO_UNLOCKS): Progression {
  const releasedIds = new Set(unlocks.lessons)
  const best = new Map(scopes.map(s => [s.scope, s]))
  const byLesson = new Map<string, LessonProgress>()
  const completed: string[] = []
  const unlocked: string[] = []
  let current: Lesson | undefined
  let open = true
  for (const lesson of [...lessons].sort((a, b) => a.number - b.number)) {
    const progress = best.get(`lesson:${lesson.id}`)
    const passed = (progress?.bestPercent ?? 0) >= PASS_PERCENT
    const inOrder = open
    const granted = unlocks.all || releasedIds.has(lesson.id)
    const released = !inOrder && granted
    const status: LessonStatus = !inOrder && !released ? 'locked' : passed ? 'done' : 'open'
    byLesson.set(lesson.id, { lessonId: lesson.id, status, best: progress?.bestPercent, attempts: progress?.attempts ?? 0, released })
    if (status !== 'locked') unlocked.push(lesson.id)
    if (status === 'done' || granted) completed.push(lesson.id)
    if (inOrder && status === 'open') {
      current = lesson
      open = false
    }
  }
  return { byLesson, completed, unlocked, current }
}

/** Before the progress loads (or when it cannot load) nothing is locked: studying offline beats a closed door. */
export function openProgression(lessons: Lesson[]): Progression {
  return {
    byLesson: new Map(lessons.map(l => [l.id, { lessonId: l.id, status: 'open' as const, attempts: 0, released: false }])),
    completed: lessons.map(l => l.id),
    unlocked: lessons.map(l => l.id),
  }
}
