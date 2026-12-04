import { describe, expect, it } from 'vitest'
import { lessons } from '../content'
import { computeProgression, PASS_PERCENT } from './progression'

const scope = (n: number, bestPercent: number) => ({ scope: `lesson:${lessons[n - 1].id}`, attempts: 1, bestPercent, lastFinishedAt: '2026-12-03T20:00:00Z' })

describe('computeProgression', () => {
  it('opens only lesson 1 at the start', () => {
    const p = computeProgression(lessons, [])
    expect(p.unlocked).toEqual([lessons[0].id])
    expect(p.completed).toEqual([])
    expect(p.current?.number).toBe(1)
    expect(p.byLesson.get(lessons[1].id)?.status).toBe('locked')
  })

  it('opens the next lesson when the best attempt reaches the pass mark', () => {
    const p = computeProgression(lessons, [scope(1, PASS_PERCENT)])
    expect(p.completed).toEqual([lessons[0].id])
    expect(p.unlocked).toEqual([lessons[0].id, lessons[1].id])
    expect(p.current?.number).toBe(2)
  })

  it('keeps the next lesson closed below the pass mark', () => {
    const p = computeProgression(lessons, [scope(1, PASS_PERCENT - 0.1)])
    expect(p.completed).toEqual([])
    expect(p.byLesson.get(lessons[0].id)?.best).toBe(PASS_PERCENT - 0.1)
    expect(p.byLesson.get(lessons[1].id)?.status).toBe('locked')
  })

  it('does not count a passed lesson that comes after a gap', () => {
    const p = computeProgression(lessons, [scope(1, 90), scope(3, 100)])
    expect(p.completed).toEqual([lessons[0].id])
    expect(p.byLesson.get(lessons[2].id)?.status).toBe('locked')
  })

  it('has no current lesson when all are done', () => {
    const p = computeProgression(lessons, lessons.map((_, i) => scope(i + 1, 100)))
    expect(p.completed).toHaveLength(lessons.length)
    expect(p.current).toBeUndefined()
  })

  it('opens the lessons the admin released, and only those', () => {
    const p = computeProgression(lessons, [], { all: false, lessons: [lessons[4].id] })
    expect(p.unlocked).toEqual([lessons[0].id, lessons[4].id])
    expect(p.byLesson.get(lessons[4].id)).toMatchObject({ status: 'open', released: true })
    expect(p.byLesson.get(lessons[1].id)?.status).toBe('locked')
    expect(p.current?.number).toBe(1)
    expect(p.completed).toEqual([lessons[4].id])
  })

  it('opens every lesson when the admin released all', () => {
    const p = computeProgression(lessons, [scope(1, 100), scope(3, 90)], { all: true, lessons: [] })
    expect(p.unlocked).toHaveLength(lessons.length)
    expect(p.completed).toHaveLength(lessons.length)
    expect(p.byLesson.get(lessons[2].id)?.status).toBe('done')
    expect(p.byLesson.get(lessons[1].id)).toMatchObject({ status: 'open', released: false })
    expect(p.byLesson.get(lessons[3].id)).toMatchObject({ status: 'open', released: true })
    expect(p.current?.number).toBe(2)
  })

  it('does not mark as released a lesson the progression already opened, but lets the Treino use it', () => {
    const p = computeProgression(lessons, [], { all: false, lessons: [lessons[0].id] })
    expect(p.byLesson.get(lessons[0].id)?.released).toBe(false)
    expect(p.completed).toEqual([lessons[0].id])
    expect(p.current?.number).toBe(1)
  })
})
