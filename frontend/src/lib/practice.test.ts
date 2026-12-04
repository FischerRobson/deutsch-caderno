import { describe, expect, it } from 'vitest'
import type { Lesson } from '../content'
import {
  blankWord,
  allCandidates,
  buildCandidates,
  drawSession,
  focusCandidates,
  gradeTask,
  ptAlternatives,
  type Candidate,
  type PracticeSettings,
  type Rng,
} from './practice'

/** mulberry32: small seeds still give well spread first values. */
function seeded(seed = 1): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const lesson: Lesson = {
  id: 'l99',
  number: 99,
  title: 'Test',
  subtitle: '',
  navLabel: '',
  goal: '',
  pages: [1, 1],
  lesetext: {
    intro: '',
    blocks: [
      {
        id: 'l99.b1',
        sentences: [
          { id: 'l99.s01', de: 'Die Hand hat Finger.', pt: 'A mão tem dedos.', notes: [], tags: ['artigos'] },
          { id: 'l99.s02', de: 'Das ist ein Buch.', pt: 'Isto é um livro.', altPt: ['Isso é um livro.'], notes: [], tags: [] },
          { id: 'l99.s03', de: 'Hier.', pt: 'Aqui.', practice: false, notes: [], tags: [] },
        ],
      },
    ],
  },
  vocabulary: {
    intro: '',
    groups: [
      {
        id: 'substantivos',
        kind: 'entries',
        title: '',
        entries: [
          { id: 'v.hand', de: 'Hand', article: 'die', pos: 'noun', pt: 'mão', lessons: ['l99'] },
          { id: 'v.buch', de: 'Buch', article: 'das', pos: 'noun', pt: 'livro', lessons: ['l99'] },
          { id: 'v.finger', de: 'Finger', article: 'der', pos: 'noun', pt: 'dedo (da mão)', lessons: ['l99'] },
          { id: 'v.schule', de: 'Schule', article: 'die', pos: 'noun', pt: 'escola', lessons: ['l99'] },
          { id: 'v.eins', de: 'eins', pos: 'number', pt: '1', lessons: ['l99'] },
        ],
      },
    ],
  },
  grammar: { intro: '', sections: [] },
  verbs: {
    tables: [
      {
        id: 'l99.k.sein',
        infinitive: 'sein',
        pt: 'ser, estar',
        kind: 'irregular',
        tenses: [{ id: 'praesens', label: 'Präsens', forms: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'] }],
        tags: [],
      },
    ],
  },
  practice: { sentences: [{ id: 'l99.p01', de: 'Ich bin hier.', pt: 'Eu estou aqui.', gaps: ['bin'], tags: [] }] },
  exercises: [],
}

const settings = (over: Partial<PracticeSettings> = {}): PracticeSettings => ({
  lessonIds: ['l99'],
  difficulty: 'easy',
  directions: ['de-pt', 'pt-de'],
  kinds: ['translate', 'gap', 'word', 'article', 'conjugate'],
  size: 10,
  ...over,
})

const byId = (candidates: Candidate[], id: string) => {
  const found = candidates.find(c => c.id === id)
  if (!found) throw new Error(`no candidate ${id}`)
  return found
}

describe('buildCandidates', () => {
  const all = buildCandidates([lesson], settings())

  it('uses Lesetext and practice sentences, skipping practice: false', () => {
    expect(all.some(c => c.id === 'l99.s01.tr-de-pt')).toBe(true)
    expect(all.some(c => c.id === 'l99.p01.tr-pt-de')).toBe(true)
    expect(all.some(c => c.source === 'l99.s03')).toBe(false)
  })

  it('keeps numbers out of vocabulary tasks and only nouns get article tasks', () => {
    expect(all.some(c => c.source === 'v.eins')).toBe(false)
    expect(all.filter(c => c.kind === 'article').map(c => c.source).sort()).toEqual(['v.buch', 'v.finger', 'v.hand', 'v.schule'])
  })

  it('makes one conjugation task per form', () => {
    expect(all.filter(c => c.kind === 'conjugate')).toHaveLength(6)
  })

  it('respects the chosen kinds and directions', () => {
    const only = buildCandidates([lesson], settings({ kinds: ['translate'], directions: ['pt-de'] }))
    expect(only.every(c => c.kind === 'translate' && c.id.endsWith('pt-de'))).toBe(true)
  })

  it('ignores lessons that were not chosen', () => {
    expect(buildCandidates([lesson], settings({ lessonIds: ['l01'] }))).toEqual([])
  })
})

describe('focusCandidates', () => {
  const all = allCandidates([lesson], 'easy')

  it('keeps candidate tags equal to the built task tags', () => {
    for (const c of all) expect(c.build(seeded()).tags).toEqual(c.tags)
  })

  it('keeps only items in the mistake list', () => {
    const mistakes = new Map([
      ['l99.s01.tr-de-pt', 2],
      ['lesson-only-item', 1],
    ])
    expect(focusCandidates(all, { kind: 'mistakes' }, mistakes).map(c => c.id)).toEqual(['l99.s01.tr-de-pt'])
  })

  it('keeps only items about one tag', () => {
    const articles = focusCandidates(all, { kind: 'tag', tag: 'artigos' }, new Map())
    expect(articles.length).toBeGreaterThan(0)
    expect(articles.every(c => c.tags.includes('artigos'))).toBe(true)
    expect(articles.some(c => c.kind === 'article')).toBe(true)
  })
})

describe('task builders', () => {
  it('easy translation offers every answer word among the tiles', () => {
    const task = byId(buildCandidates([lesson], settings()), 'l99.s01.tr-pt-de').build(seeded())
    expect(task.input).toBe('tiles')
    for (const word of ['Die', 'Hand', 'hat', 'Finger']) expect(task.choices).toContain(word)
    expect(task.choices!.length).toBeGreaterThan(4)
  })

  it('hard translation is typed', () => {
    const task = byId(buildCandidates([lesson], settings({ difficulty: 'hard' })), 'l99.s01.tr-de-pt').build(seeded())
    expect(task.input).toBe('type')
    expect(task.choices).toBeUndefined()
    expect(task.accepted[0]).toBe('A mão tem dedos.')
  })

  it('gap uses the listed gap words and offers same-class options', () => {
    const task = byId(buildCandidates([lesson], settings()), 'l99.p01.gap').build(seeded())
    expect(task.prompt).toBe('Ich ___ hier.')
    expect(task.accepted).toEqual(['bin'])
    expect(task.choices).toContain('bin')
    expect(task.choices).toHaveLength(4)
  })

  it('conjugation options are other forms of the same tense', () => {
    const task = byId(buildCandidates([lesson], settings()), 'l99.k.sein.praesens.2').build(seeded())
    expect(task.prompt).toBe('du ___')
    expect(task.accepted).toEqual(['bist'])
    expect(new Set(task.choices).size).toBe(task.choices!.length)
    expect(task.choices!.every(c => ['bin', 'bist', 'ist', 'sind', 'seid'].includes(c))).toBe(true)
  })

  it('German word answers carry the article', () => {
    const task = byId(buildCandidates([lesson], settings({ difficulty: 'hard' })), 'v.hand.w-pt-de').build(seeded())
    expect(task.accepted).toEqual(['die Hand'])
  })
})

describe('blankWord', () => {
  it('replaces a whole word only', () => {
    expect(blankWord('Das ist das Buch.', 'das')).toBe('Das ist ___ Buch.')
    expect(blankWord('Finger und Fingernagel', 'Finger')).toBe('___ und Fingernagel')
  })
})

describe('ptAlternatives', () => {
  it('drops explanations and splits meanings', () => {
    expect(ptAlternatives('dedo (da mão)')).toEqual(['dedo (da mão)', 'dedo'])
    expect(ptAlternatives('é, igual a')).toEqual(['é, igual a', 'é', 'igual a'])
    expect(ptAlternatives('Oi! / Olá! (informal)')).toEqual(['Oi! / Olá! (informal)', 'Oi! / Olá!', 'Oi!', 'Olá!'])
    expect(ptAlternatives('Muito obrigado(a)!')).toEqual(['Muito obrigado(a)!', 'Muito obrigado!'])
  })
})

describe('gradeTask', () => {
  const easy = buildCandidates([lesson], settings())
  const hard = buildCandidates([lesson], settings({ difficulty: 'hard' }))

  it('tiles must match the words and the order', () => {
    const task = byId(easy, 'l99.s01.tr-pt-de').build(seeded())
    expect(gradeTask(task, 'Die Hand hat Finger').verdict).toBe('correct')
    const swapped = gradeTask(task, 'Hand die hat Finger')
    expect(swapped.verdict).toBe('wrong')
    expect(swapped.reasons).toContain('word-order')
    expect(gradeTask(task, 'Der Hand hat Finger').verdict).toBe('wrong')
  })

  it('typed translation accepts alternatives, missing accents and no punctuation', () => {
    const task = byId(hard, 'l99.s02.tr-de-pt').build(seeded())
    expect(gradeTask(task, 'isso é um livro').verdict).toBe('correct')
    const noAccent = gradeTask(task, 'Isto e um livro')
    expect(noAccent.verdict).toBe('correct')
    expect(noAccent.reasons).toContain('missing-accent')
  })

  it('typed German keeps the umlaut and article rules', () => {
    const task = byId(hard, 'v.hand.w-pt-de').build(seeded())
    expect(gradeTask(task, 'der Hand').reasons).toContain('article')
  })

  it('options are exact', () => {
    const task = byId(easy, 'v.hand.art').build(seeded())
    expect(gradeTask(task, 'die').verdict).toBe('correct')
    expect(gradeTask(task, 'der').verdict).toBe('wrong')
  })
})

describe('drawSession', () => {
  const all = buildCandidates([lesson], settings())

  it('draws the requested size without repeating items', () => {
    const drawn = drawSession(all, 10, new Map(), seeded(3))
    expect(drawn).toHaveLength(10)
    expect(new Set(drawn.map(c => c.id)).size).toBe(10)
  })

  it('uses each source once while fresh sources remain', () => {
    const sources = new Set(all.map(c => c.source)).size
    const drawn = drawSession(all, sources, new Map(), seeded(5))
    expect(new Set(drawn.map(c => c.source)).size).toBe(sources)
  })

  it('stops when the pool runs out', () => {
    expect(drawSession(all.slice(0, 3), 10, new Map(), seeded())).toHaveLength(3)
  })

  it('gives every kind a similar share', () => {
    const counts = new Map<string, number>()
    for (let seed = 1; seed <= 300; seed++)
      for (const c of drawSession(all, 5, new Map(), seeded(seed))) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1)
    const values = [...counts.values()]
    expect(counts.size).toBe(5)
    expect(Math.max(...values) / Math.min(...values)).toBeLessThan(1.6)
  })

  it('favours items answered wrong before', () => {
    const target = 'v.hand.art'
    const hits = (mistakes: Map<string, number>) => {
      let n = 0
      for (let seed = 1; seed <= 400; seed++) if (drawSession(all, 3, mistakes, seeded(seed)).some(c => c.id === target)) n++
      return n
    }
    expect(hits(new Map([[target, 3]]))).toBeGreaterThan(hits(new Map()) * 2)
  })
})
