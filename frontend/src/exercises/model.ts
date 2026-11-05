import type { AnswerRecord } from '../api'
import type { Exercise, ExerciseItem } from '../content'
import { grade, verdictScore, worst, type GradeMode, type GradeResult, type Verdict } from '../lib/grading'
import { reasonTags } from '../lib/reasons'

export type ItemState = { given: string[]; results: GradeResult[] | null }

export type ExerciseState = Record<string, ItemState>

export const graded = (exercise: Exercise) => exercise.kind !== 'open'

export function slotCount(item: ExerciseItem): number {
  return Math.max(1, item.answers.length)
}

export function gradeMode(exercise: Exercise, item: ExerciseItem): GradeMode {
  if (['truefalse', 'choice', 'match', 'order'].includes(exercise.kind)) return 'exact'
  return item.answers.flat().every(answer => /^[\d.]+$/.test(answer)) ? 'digits' : 'text'
}

export function gradeItem(exercise: Exercise, item: ExerciseItem, given: string[]): GradeResult[] {
  const mode = gradeMode(exercise, item)
  return item.answers.map((accepted, slot) => grade(given[slot] ?? '', accepted, mode))
}

export function itemVerdict(results: GradeResult[]): Verdict {
  return worst(results.map(r => r.verdict))
}

export function itemScore(results: GradeResult[]): number {
  if (!results.length) return 0
  return results.reduce((sum, r) => sum + verdictScore[r.verdict], 0) / results.length
}

export function toRecords(exercises: Exercise[], state: ExerciseState): AnswerRecord[] {
  return exercises.filter(graded).flatMap(exercise =>
    exercise.items.map(item => {
      const current = state[item.id]
      const given = current?.given ?? []
      const results = current?.results ?? gradeItem(exercise, item, given)
      const reasons = [...new Set(results.flatMap(r => r.reasons))]
      return {
        itemId: item.id,
        exerciseId: exercise.id,
        tags: [...new Set([...(item.tags ?? exercise.tags), ...reasonTags(reasons)])],
        given: item.answers.map((_, slot) => given[slot] ?? ''),
        expected: item.answers.map(slot => slot[0]),
        verdict: itemVerdict(results),
        reasons,
        score: itemScore(results),
        trackMistake: true,
      }
    }),
  )
}
