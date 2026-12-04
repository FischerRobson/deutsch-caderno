// Treino: builds Duolingo-style tasks from the lessons (sentences, vocabulary, verb tables),
// draws a session weighted by past mistakes and grades the answers.

import type { AnswerRecord } from '../api'
import { GAP, PERSONS, tags as tagIndex, type Lesson, type VocabEntry } from '../content'
import { grade, verdictScore, type GradeResult, type Reason } from './grading'
import { reasonTags } from './reasons'
import { wordsOf } from './text'

export type Rng = () => number

export type Difficulty = 'easy' | 'hard'

export type Direction = 'de-pt' | 'pt-de'

export type TaskKind = 'translate' | 'gap' | 'article' | 'word' | 'conjugate'

export type Lang = 'de' | 'pt'

export type InputMode = 'tiles' | 'options' | 'type'

export type Task = {
  /** Stable item id, used for the mistake list: `${sourceId}.${variant}` */
  id: string
  exerciseId: string
  kind: TaskKind
  lessonId: string
  tags: string[]
  /** Lesetext sentence the task comes from, for the "no texto" link. */
  ref?: string
  instruction: string
  prompt: string
  promptLang: Lang
  /** Help shown under the prompt: the translation of a gap sentence, the meaning of a noun... */
  hint?: string
  answerLang: Lang
  /** Accepted answers, the first one is shown as the solution. */
  accepted: string[]
  input: InputMode
  /** Word tiles (input tiles) or options (input options), already shuffled. */
  choices?: string[]
  /** German text the speaker button reads. */
  audio?: string
}

export type Candidate = {
  id: string
  kind: TaskKind
  lessonId: string
  /** Tasks with the same source (both directions of one sentence...) are not drawn twice in a session. */
  source: string
  /** Same tags as the built task, to filter before the draw (weak-spots training). */
  tags: string[]
  build: (rng: Rng) => Task
}

export type PracticeSettings = {
  lessonIds: string[]
  difficulty: Difficulty
  directions: Direction[]
  kinds: TaskKind[]
  size: number
}

export const TASK_KINDS: { id: TaskKind; label: string; hint: string }[] = [
  { id: 'translate', label: 'Traduzir frases', hint: 'alemão ⇄ português' },
  { id: 'gap', label: 'Completar frases', hint: 'a palavra que falta' },
  { id: 'word', label: 'Vocabulário', hint: 'palavra por palavra' },
  { id: 'article', label: 'der, die, das', hint: 'o artigo do substantivo' },
  { id: 'conjugate', label: 'Conjugação', hint: 'a forma do verbo' },
]

export const PRACTICE_SCOPE = 'practice'

const ARTICLES = ['der', 'die', 'das']

/** Small closed word classes: a gap on one of them gets distractors from the same class. */
const CLOSED_CLASSES = [
  ['der', 'die', 'das', 'den', 'dem', 'des'],
  ['ein', 'eine', 'einen', 'einem', 'einer', 'eines'],
  ['kein', 'keine', 'keinen', 'keinem', 'keiner'],
  ['mein', 'meine', 'dein', 'deine', 'sein', 'seine', 'ihr', 'ihre', 'unser', 'unsere'],
  ['ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'Sie'],
  ['bin', 'bist', 'ist', 'sind', 'seid'],
  ['habe', 'hast', 'hat', 'haben', 'habt'],
  ['in', 'an', 'auf', 'mit', 'von', 'zu', 'aus', 'bei', 'nach', 'für'],
  ['nicht', 'nein', 'kein', 'ja', 'doch'],
]

// ---------- text helpers ----------

/** Rich text without its marks. */
export function plainText(text: string): string {
  return text.replace(/\*\*|\[\[|\]\]|==/g, '')
}

export function tokens(text: string): string[] {
  return wordsOf(plainText(text))
}

const lower = (text: string) => text.toLocaleLowerCase('de-DE')

export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
}

/** Portuguese meaning without the explanation in parentheses: "dedo (da mão)" → "dedo". */
export function ptShort(pt: string): string {
  return plainText(pt).replace(/\s*\([^)]*\)/g, '').trim() || plainText(pt).trim()
}

/** Portuguese meanings: "dedo (da mão)" accepts "dedo"; "é, igual a" and "Oi! / Olá!" accept each part. */
export function ptAlternatives(pt: string): string[] {
  const short = ptShort(pt)
  const parts = short.split(/\s*[,;]\s*|\s+\/\s+/).filter(Boolean)
  return [...new Set([plainText(pt).trim(), short, ...parts])]
}

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function pick<T>(items: T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]
}

/** Up to `count` distinct items from `pool` that are not in `exclude` (case-insensitive). */
function distractors(pool: string[], exclude: string[], count: number, rng: Rng): string[] {
  const banned = new Set(exclude.map(lower))
  const unique = [...new Map(pool.filter(w => !banned.has(lower(w))).map(w => [lower(w), w])).values()]
  return shuffle(unique, rng).slice(0, count)
}

// ---------- sources ----------

type SentenceSource = {
  id: string
  lessonId: string
  de: string
  pt: string
  altDe: string[]
  altPt: string[]
  gaps?: string[]
  tags: string[]
  ref?: string
}

export function sentenceSources(lessons: Lesson[]): SentenceSource[] {
  return lessons.flatMap(lesson => [
    ...lesson.lesetext.blocks.flatMap(block =>
      block.sentences
        .filter(s => s.practice !== false)
        .map(s => ({ id: s.id, lessonId: lesson.id, de: s.de, pt: s.pt, altDe: s.altDe ?? [], altPt: s.altPt ?? [], tags: s.tags, ref: s.id })),
    ),
    ...(lesson.practice?.sentences ?? []).map(s => ({
      id: s.id,
      lessonId: lesson.id,
      de: s.de,
      pt: s.pt,
      altDe: s.altDe ?? [],
      altPt: s.altPt ?? [],
      gaps: s.gaps,
      tags: s.tags,
    })),
  ])
}

type VocabSource = VocabEntry & { lessonId: string; tags: string[] }

/** Tags in tags.json that point to this vocabulary group. */
function groupTags(lessonId: string, groupId: string): string[] {
  return Object.entries(tagIndex)
    .filter(([, target]) => target.lesson === lessonId && target.part === 'vocabulary' && target.anchor === groupId)
    .map(([tag]) => tag)
}

export function vocabSources(lessons: Lesson[]): VocabSource[] {
  return lessons.flatMap(lesson =>
    lesson.vocabulary.groups.flatMap(group =>
      group.kind === 'entries' ? group.entries.map(entry => ({ ...entry, lessonId: lesson.id, tags: groupTags(lesson.id, group.id) })) : [],
    ),
  )
}

const withArticle = (entry: VocabEntry) => (entry.article ? `${entry.article} ${entry.de}` : entry.de)

/** Numbers stay in the Zahlen-Trainer; "ja / nein" style pairs are not one word. */
const wordEligible = (entry: VocabEntry) => entry.pos !== 'number' && !entry.de.includes('/')

// ---------- task builders ----------

const DIRECTION_TEXT: Record<Direction, string> = { 'de-pt': 'Traduza para o português', 'pt-de': 'Traduza para o alemão' }

function translateCandidates(src: SentenceSource, all: SentenceSource[], settings: PracticeSettings): Candidate[] {
  return settings.directions.map(direction => ({
    id: `${src.id}.tr-${direction}`,
    kind: 'translate' as const,
    lessonId: src.lessonId,
    source: src.id,
    tags: src.tags,
    build: rng => {
      const toPt = direction === 'de-pt'
      const accepted = toPt ? [src.pt, ...src.altPt] : [src.de, ...src.altDe]
      const answerTokens = tokens(accepted[0])
      let choices: string[] | undefined
      if (settings.difficulty === 'easy') {
        const pool = all.filter(other => other.id !== src.id).flatMap(other => tokens(toPt ? other.pt : other.de))
        const extra = Math.min(5, Math.max(2, Math.ceil(answerTokens.length / 2)))
        choices = shuffle([...answerTokens, ...distractors(pool, answerTokens, extra, rng)], rng)
      }
      return {
        id: `${src.id}.tr-${direction}`,
        exerciseId: `practice.translate-${direction}`,
        kind: 'translate',
        lessonId: src.lessonId,
        tags: src.tags,
        ref: src.ref,
        instruction: DIRECTION_TEXT[direction],
        prompt: plainText(toPt ? src.de : src.pt),
        promptLang: toPt ? 'de' : 'pt',
        answerLang: toPt ? 'pt' : 'de',
        accepted: accepted.map(plainText),
        input: settings.difficulty === 'easy' ? 'tiles' : 'type',
        choices,
        audio: plainText(src.de),
      }
    },
  }))
}

function gapWords(src: SentenceSource): string[] {
  const sentenceTokens = tokens(src.de)
  if (src.gaps?.length) return src.gaps.filter(gap => sentenceTokens.some(t => lower(t) === lower(gap)))
  return sentenceTokens.filter(t => t.length >= 3 && !/^\d+$/.test(t))
}

/** Replaces the first whole-word occurrence of `word` with the gap marker. */
export function blankWord(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return sentence.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u'), `$1${GAP}`)
}

function gapDistractors(word: string, pool: string[], rng: Rng): string[] {
  const closed = CLOSED_CLASSES.find(group => group.some(w => lower(w) === lower(word)))
  if (closed) {
    const fromClass = distractors(closed, [word], 3, rng)
    // Keep the capitalization of the sentence: "Die" at the start gets "Der", "Das".
    const capital = /^\p{Lu}/u.test(word)
    return fromClass.map(w => (capital ? w[0].toUpperCase() + w.slice(1) : w))
  }
  const capital = /^\p{Lu}/u.test(word)
  const sameShape = pool.filter(w => /^\p{Lu}/u.test(w) === capital && w.length >= 3 && !/^\d+$/.test(w))
  return distractors(sameShape, [word], 3, rng)
}

function gapCandidate(src: SentenceSource, all: SentenceSource[], settings: PracticeSettings): Candidate[] {
  if (gapWords(src).length === 0) return []
  return [
    {
      id: `${src.id}.gap`,
      kind: 'gap',
      lessonId: src.lessonId,
      source: src.id,
      tags: src.tags,
      build: rng => {
        const plain = plainText(src.de)
        const word = pick(gapWords(src), rng)
        const pool = all.flatMap(other => tokens(other.de))
        return {
          id: `${src.id}.gap`,
          exerciseId: 'practice.gap',
          kind: 'gap',
          lessonId: src.lessonId,
          tags: src.tags,
          ref: src.ref,
          instruction: 'Complete a frase',
          prompt: blankWord(plain, word),
          promptLang: 'de',
          hint: plainText(src.pt),
          answerLang: 'de',
          accepted: [word],
          input: settings.difficulty === 'easy' ? 'options' : 'type',
          choices: settings.difficulty === 'easy' ? shuffle([word, ...gapDistractors(word, pool, rng)], rng) : undefined,
          audio: plain,
        }
      },
    },
  ]
}

function articleCandidate(entry: VocabSource): Candidate[] {
  if (entry.pos !== 'noun' || !entry.article) return []
  return [
    {
      id: `${entry.id}.art`,
      kind: 'article',
      lessonId: entry.lessonId,
      source: entry.id,
      tags: ['artigos', ...entry.tags],
      build: () => ({
        id: `${entry.id}.art`,
        exerciseId: 'practice.article',
        kind: 'article',
        lessonId: entry.lessonId,
        tags: ['artigos', ...entry.tags],
        instruction: 'Qual é o artigo?',
        prompt: `${GAP} ${entry.de}`,
        promptLang: 'de',
        hint: plainText(entry.pt),
        answerLang: 'de',
        accepted: [entry.article!],
        input: 'options',
        choices: ARTICLES,
        audio: withArticle(entry),
      }),
    },
  ]
}

function wordCandidates(entry: VocabSource, all: VocabSource[], settings: PracticeSettings): Candidate[] {
  if (!wordEligible(entry)) return []
  return settings.directions.map(direction => ({
    id: `${entry.id}.w-${direction}`,
    kind: 'word' as const,
    lessonId: entry.lessonId,
    source: entry.id,
    tags: entry.article ? ['artigos', ...entry.tags] : entry.tags,
    build: rng => {
      const toPt = direction === 'de-pt'
      const accepted = toPt ? ptAlternatives(entry.pt) : [withArticle(entry)]
      const others = all.filter(other => other.id !== entry.id && wordEligible(other))
      const pool = toPt ? others.map(o => ptShort(o.pt)) : others.map(withArticle)
      const shown = toPt ? ptShort(entry.pt) : withArticle(entry)
      return {
        id: `${entry.id}.w-${direction}`,
        exerciseId: `practice.word-${direction}`,
        kind: 'word',
        lessonId: entry.lessonId,
        tags: entry.article ? ['artigos', ...entry.tags] : entry.tags,
        instruction: toPt ? 'O que significa?' : entry.article ? 'Como se diz em alemão? (com o artigo)' : 'Como se diz em alemão?',
        prompt: toPt ? withArticle(entry) : plainText(entry.pt),
        promptLang: toPt ? 'de' : 'pt',
        answerLang: toPt ? 'pt' : 'de',
        accepted,
        input: settings.difficulty === 'easy' ? 'options' : 'type',
        choices: settings.difficulty === 'easy' ? shuffle([shown, ...distractors(pool, accepted, 3, rng)], rng) : undefined,
        audio: withArticle(entry),
      }
    },
  }))
}

function conjugateCandidates(lesson: Lesson, settings: PracticeSettings): Candidate[] {
  return (lesson.verbs?.tables ?? []).flatMap(verb =>
    verb.tenses.flatMap(tense =>
      tense.forms.flatMap((form, index) => {
        const answer = plainText(form).trim()
        if (!answer) return []
        const person = PERSONS[index]
        const id = `${verb.id}.${tense.id}.${index + 1}`
        return [
          {
            id,
            kind: 'conjugate' as const,
            lessonId: lesson.id,
            source: id,
            tags: verb.tags,
            build: (rng: Rng): Task => {
              const otherForms = tense.forms.map(f => plainText(f).trim()).filter(f => f && f !== answer)
              return {
                id,
                exerciseId: 'practice.conjugate',
                kind: 'conjugate',
                lessonId: lesson.id,
                tags: verb.tags,
                instruction: `Conjugue ${verb.infinitive} (${verb.pt}) no ${tense.label}`,
                prompt: `${person} ${GAP}`,
                promptLang: 'de',
                answerLang: 'de',
                accepted: [answer],
                input: settings.difficulty === 'easy' ? 'options' : 'type',
                choices: settings.difficulty === 'easy' ? shuffle([answer, ...distractors(otherForms, [answer], 3, rng)], rng) : undefined,
                audio: `${person.split('/')[0]} ${answer}`,
              }
            },
          },
        ]
      }),
    ),
  )
}

/** Every task the settings allow, before the draw. */
export function buildCandidates(lessons: Lesson[], settings: PracticeSettings): Candidate[] {
  const chosen = lessons.filter(lesson => settings.lessonIds.includes(lesson.id))
  const sentences = sentenceSources(chosen)
  const vocab = vocabSources(chosen)
  const kinds = new Set(settings.kinds)
  return [
    ...(kinds.has('translate') ? sentences.flatMap(s => translateCandidates(s, sentences, settings)) : []),
    ...(kinds.has('gap') ? sentences.flatMap(s => gapCandidate(s, sentences, settings)) : []),
    ...(kinds.has('word') ? vocab.flatMap(v => wordCandidates(v, vocab, settings)) : []),
    ...(kinds.has('article') ? vocab.flatMap(articleCandidate) : []),
    ...(kinds.has('conjugate') ? chosen.flatMap(lesson => conjugateCandidates(lesson, settings)) : []),
  ]
}

/** Every task of every lesson, both directions and all kinds: used to find a task by id or by tag. */
export function allCandidates(lessons: Lesson[], difficulty: Difficulty): Candidate[] {
  return buildCandidates(lessons, {
    lessonIds: lessons.map(l => l.id),
    difficulty,
    directions: ['de-pt', 'pt-de'],
    kinds: TASK_KINDS.map(k => k.id),
    size: 0,
  })
}

/** Treino focus: only the items in the mistake list, or only the items about one tag. */
export type Focus = { kind: 'mistakes' } | { kind: 'tag'; tag: string }

export function focusCandidates(candidates: Candidate[], focus: Focus, mistakes: Map<string, number>): Candidate[] {
  if (focus.kind === 'mistakes') return candidates.filter(c => mistakes.has(c.id))
  return candidates.filter(c => c.tags.includes(focus.tag))
}

// ---------- draw ----------

/** Extra weight per past mistake on the same item, capped so one item cannot take over. */
export function mistakeWeight(count: number): number {
  return 1 + 2 * Math.min(Math.max(count, 0), 3)
}

/**
 * Draws `size` candidates without replacement.
 * Each kind gets the same share of the draw (so 200 vocabulary words do not drown 10 sentences),
 * items answered wrong before weigh more, and one source is used once while others are left.
 */
export function drawSession(candidates: Candidate[], size: number, mistakes: Map<string, number>, rng: Rng): Candidate[] {
  const remaining = [...candidates]
  const usedSources = new Set<string>()
  const drawn: Candidate[] = []
  while (drawn.length < size && remaining.length) {
    const fresh = remaining.filter(c => !usedSources.has(c.source))
    const pool = fresh.length ? fresh : remaining
    // Shares are recomputed on what is left, so a kind keeps its share while it still has items.
    const perKind = new Map<TaskKind, number>()
    for (const c of pool) perKind.set(c.kind, (perKind.get(c.kind) ?? 0) + 1)
    const weightOf = (c: Candidate) => mistakeWeight(mistakes.get(c.id) ?? 0) / (perKind.get(c.kind) ?? 1)
    const total = pool.reduce((sum, c) => sum + weightOf(c), 0)
    let target = rng() * total
    let chosen = pool[pool.length - 1]
    for (const c of pool) {
      target -= weightOf(c)
      if (target < 0) {
        chosen = c
        break
      }
    }
    drawn.push(chosen)
    usedSources.add(chosen.source)
    remaining.splice(remaining.indexOf(chosen), 1)
  }
  return drawn
}

// ---------- grading ----------

const tokenKey = (text: string) => tokens(text).map(t => lower(t))

/** Tiles: the exact words in the exact order. Same words in another order is a word-order mistake. */
function gradeTiles(given: string, accepted: string[]): GradeResult {
  const g = tokenKey(given)
  if (!g.length) return { verdict: 'wrong', expected: accepted[0], reasons: ['empty'] }
  for (const answer of accepted) if (tokenKey(answer).join(' ') === g.join(' ')) return { verdict: 'correct', expected: accepted[0], reasons: [] }
  const sorted = (list: string[]) => [...list].sort().join(' ')
  const sameWords = accepted.some(answer => sorted(tokenKey(answer)) === sorted(g))
  return { verdict: 'wrong', expected: accepted[0], reasons: sameWords ? ['word-order'] : [] }
}

/** Typed sentences ignore inner punctuation; Portuguese also accepts missing accents. */
function gradeTyped(given: string, accepted: string[], lang: Lang): GradeResult {
  const clean = (text: string) => tokens(text).join(' ')
  const cleaned = accepted.map(clean)
  const result = grade(clean(given), cleaned, 'text')
  const shown = { ...result, expected: accepted[0] }
  if (lang !== 'pt' || result.verdict === 'correct') return shown
  const folded = lower(stripAccents(clean(given)))
  if (cleaned.some(answer => lower(stripAccents(answer)) === folded))
    return { verdict: 'correct', expected: accepted[0], reasons: ['missing-accent'] satisfies Reason[] }
  return shown
}

export function gradeTask(task: Task, given: string): GradeResult {
  if (task.input === 'options') return grade(given, task.accepted, 'exact')
  if (task.input === 'tiles') return gradeTiles(given, task.accepted)
  return gradeTyped(given, task.accepted, task.answerLang)
}

export function toRecord(task: Task, given: string, result: GradeResult): AnswerRecord {
  return {
    itemId: task.id,
    exerciseId: task.exerciseId,
    tags: [...new Set([...task.tags, ...reasonTags(result.reasons)])].slice(0, 20),
    given: [given],
    expected: [task.accepted[0]],
    verdict: result.verdict,
    reasons: result.reasons,
    score: verdictScore[result.verdict],
    trackMistake: true,
  }
}
