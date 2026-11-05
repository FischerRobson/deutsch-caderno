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
  pages: [number, number]
  lesetext: Lesetext
  vocabulary: Vocabulary
  grammar: Grammar
  exercises: Exercise[]
}

export type TagTarget = {
  label: string
  lesson: string
  part: 'vocabulary' | 'grammar'
  anchor: string
}

export type TagIndex = Record<string, TagTarget>

export const GAP = '___'
