export type Article = 'der' | 'die' | 'das'

export type Rich = string

export type PartOfSpeech = 'noun' | 'verb' | 'adj' | 'adv' | 'number' | 'phrase' | 'other'

export type Note = {
  anchor: string
  occurrence?: number
  term: string
  text: string
}

export type Sentence = {
  id: string
  speaker?: string
  de: string
  pt: string
  /** Other German translations accepted in the Treino. */
  altDe?: string[]
  /** Other Portuguese translations accepted in the Treino. */
  altPt?: string[]
  /** false keeps the sentence out of the Treino (too long, dialogue fragment, loose translation). */
  practice?: boolean
  notes: Note[]
  tags: string[]
}

export type TextBlock = {
  id: string
  heading?: string
  sentences: Sentence[]
}

export type Lesetext = {
  intro: string
  blocks: TextBlock[]
}

export type VocabExample = {
  de: string
  pt?: string
}

export type VocabEntry = {
  id: string
  de: string
  article?: Article
  plural?: string | null
  pluralOnly?: boolean
  pos: PartOfSpeech
  pronunciation?: string
  pt: string
  value?: number
  lessons: string[]
  isNew?: boolean
  examples?: VocabExample[]
}

export type SoundRule = {
  letters: string
  text: Rich
}

export type VocabGroup =
  | { id: string; kind: 'entries'; heading?: string; title: string; subtitle?: string; entries: VocabEntry[] }
  | { id: string; kind: 'sounds'; heading?: string; title: string; subtitle?: string; sounds: SoundRule[] }

export type Vocabulary = {
  intro: string
  groups: VocabGroup[]
}

export type GrammarBlock =
  | { type: 'text'; rich: Rich }
  | { type: 'callout'; tone: 'important' | 'tip'; paragraphs: Rich[] }
  | { type: 'table'; columns: string[]; rows: Rich[][]; germanColumns?: number[] }

export type GrammarSection = {
  id: string
  title: string
  blocks: GrammarBlock[]
}

export type Grammar = {
  intro: Rich
  sections: GrammarSection[]
}

/** Persons in table order. Every tense has one form per person, '' when it does not exist. */
export const PERSONS = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'] as const

export type Person = (typeof PERSONS)[number]

export type VerbKind = 'regular' | 'irregular' | 'auxiliary' | 'modal' | 'separable' | 'reflexive'

export type VerbTense = {
  /** Slug unique inside the verb: praesens, praeteritum, perfekt, imperativ... */
  id: string
  /** Label shown in the table header: Präsens, Präteritum, Perfekt... */
  label: string
  /** Six forms in PERSONS order, Rich text: mark irregular parts with [[red]]. */
  forms: Rich[]
}

export type ConjugationTable = {
  /** `${lessonId}.k.${infinitive}`, for example l02.k.sein */
  id: string
  infinitive: string
  pt: string
  kind: VerbKind
  /** Partizip II, for example gewesen */
  participle?: string
  /** haben or sein, for the Perfekt */
  auxiliary?: 'haben' | 'sein'
  note?: Rich
  tenses: VerbTense[]
  examples?: VocabExample[]
  tags: string[]
}

export type Verbs = {
  intro?: Rich
  tables: ConjugationTable[]
}

/** Extra sentences for the Treino, beyond the Lesetext. */
export type PracticeSentence = {
  /** `${lessonId}.p${NN}` */
  id: string
  de: string
  pt: string
  altDe?: string[]
  altPt?: string[]
  /** Words of `de` that may become the gap in "complete a frase". Without it any word of 3+ letters can. */
  gaps?: string[]
  tags: string[]
}

export type Practice = {
  sentences: PracticeSentence[]
}

export type ExerciseKind = 'write' | 'match' | 'truefalse' | 'fill' | 'choice' | 'order' | 'open' | 'translate'

export type ExerciseItem = {
  id: string
  prompt: string
  answers: string[][]
  options?: string[]
  ref?: string
  tags?: string[]
}

export type Exercise = {
  id: string
  letter: string
  title: string
  instruction: string
  kind: ExerciseKind
  tags: string[]
  columns?: string[]
  items: ExerciseItem[]
}

export type Lesson = {
  id: string
  number: number
  title: string
  subtitle: string
  navLabel: string
  goal: string
  /** Pages of the notebook PDF. Lessons written outside the notebook have none. */
  pages?: [number, number]
  lesetext: Lesetext
  vocabulary: Vocabulary
  grammar: Grammar
  /** Conjugation tables, shown in the Konjugation tab and drilled in the Treino. */
  verbs?: Verbs
  /** Sentence bank for the Treino, added to the Lesetext sentences. */
  practice?: Practice
  exercises: Exercise[]
}

/** Consolidated German–Portuguese glossary (notebook pages 114–118), entries use the vocabulary shape with `g.` ids. */
export type Glossary = {
  title: string
  subtitle: string
  intro: string
  pages: [number, number]
  entries: VocabEntry[]
}

export type TagTarget = {
  label: string
  lesson: string
  part: 'vocabulary' | 'grammar' | 'verbs'
  anchor: string
}

export type TagIndex = Record<string, TagTarget>

export const GAP = '___'
