import type { Glossary, Lesson, Sentence, TagIndex, TagTarget } from '../../../content/schema/content.ts'
import tagIndex from '../../../content/tags.json'
import glossaryData from '../../../content/glossary.json'

export type * from '../../../content/schema/content.ts'
export { GAP, PERSONS } from '../../../content/schema/content.ts'

const modules = import.meta.glob<Lesson>('../../../content/lesson-*.json', { eager: true, import: 'default' })

export const lessons: Lesson[] = Object.values(modules).sort((a, b) => a.number - b.number)

export const tags = tagIndex as TagIndex

export const glossary = glossaryData as Glossary

export const LESSON_PARTS = [
  { slug: 'lesetext', label: 'Lesetext', hint: 'texto de leitura' },
  { slug: 'wortschatz', label: 'Wortschatz', hint: 'vocabulário' },
  { slug: 'grammatik', label: 'Grammatik', hint: 'gramática' },
  { slug: 'konjugation', label: 'Konjugation', hint: 'conjugação dos verbos' },
  { slug: 'uebungen', label: 'Übungen', hint: 'exercícios' },
  { slug: 'loesungen', label: 'Lösungen', hint: 'respostas e tradução' },
] as const

export type LessonPart = (typeof LESSON_PARTS)[number]['slug']

/** Parts that have content in this lesson: Konjugation only shows when the lesson has verb tables. */
export function lessonParts(lesson: Lesson) {
  return LESSON_PARTS.filter(part => part.slug !== 'konjugation' || (lesson.verbs?.tables.length ?? 0) > 0)
}

export function lessonByNumber(number: number): Lesson | undefined {
  return lessons.find(lesson => lesson.number === number)
}

export function lessonById(id: string): Lesson | undefined {
  return lessons.find(lesson => lesson.id === id)
}

const sentenceIndex = new Map<string, Sentence>(
  lessons.flatMap(lesson => lesson.lesetext.blocks.flatMap(block => block.sentences.map(s => [s.id, s] as const))),
)

export function sentenceById(id: string): Sentence | undefined {
  return sentenceIndex.get(id)
}

export function tagTarget(tag: string): (TagTarget & { href: string }) | undefined {
  const target = tags[tag]
  const lesson = target && lessonById(target.lesson)
  if (!target || !lesson) return undefined
  const part = target.part === 'grammar' ? 'grammatik' : target.part === 'verbs' ? 'konjugation' : 'wortschatz'
  return { ...target, href: `/lessons/${lesson.number}/${part}#${target.anchor}` }
}

export function lessonScope(lesson: Lesson): string {
  return `lesson:${lesson.id}`
}
