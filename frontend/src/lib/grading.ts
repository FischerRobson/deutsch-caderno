import { explainNumberMistake, parseDigits, parseGerman, type NumberMistake } from './numbers'
import { foldUmlauts, hasUmlaut, levenshtein, normalize, stripUmlauts, typoTolerance, wordsOf } from './text'

export type Verdict = 'correct' | 'almost' | 'wrong'

export type Reason =
  | 'umlaut-spelled-out'
  | 'missing-umlaut'
  | 'capitalization'
  | 'article'
  | 'word-order'
  | 'typo'
  | 'missing-accent'
  | 'empty'
  | 'different-number'
  | NumberMistake

export type GradeMode = 'text' | 'exact' | 'digits'

export type GradeResult = {
  verdict: Verdict
  expected: string
  reasons: Reason[]
  givenNumber?: number
}

const ARTICLE = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer)\s+(.+)$/i

const lower = (text: string) => text.toLocaleLowerCase('de-DE')

function sameMultiset(a: string[], b: string[]): boolean {
  if (a.length !== b.length || a.length < 2) return false
  const sorted = (words: string[]) => [...words].map(w => lower(foldUmlauts(w))).sort().join(' ')
  return sorted(a) === sorted(b)
}

function capitalizationMatters(given: string, expected: string): boolean {
  const givenWords = normalize(given).split(' ')
  return normalize(expected)
    .split(' ')
    .some((word, index) => index > 0 && /^\p{Lu}/u.test(word) && givenWords[index] !== undefined && givenWords[index] !== word)
}

function gradeAgainst(given: string, expected: string): GradeResult {
  const g = normalize(given)
  const e = normalize(expected)
  if (g === e) return { verdict: 'correct', expected, reasons: [] }

  if (lower(g) === lower(e)) {
    return { verdict: 'correct', expected, reasons: capitalizationMatters(g, e) ? ['capitalization'] : [] }
  }

  const gFolded = lower(foldUmlauts(g))
  const eFolded = lower(foldUmlauts(e))
  if (gFolded === eFolded) {
    const reasons: Reason[] = hasUmlaut(e) ? ['umlaut-spelled-out'] : []
    if (capitalizationMatters(g, e)) reasons.push('capitalization')
    return { verdict: 'correct', expected, reasons }
  }

  if (hasUmlaut(e) && lower(stripUmlauts(g)) === lower(stripUmlauts(e))) {
    return { verdict: 'almost', expected, reasons: ['missing-umlaut'] }
  }

  const gArticle = ARTICLE.exec(g)
  const eArticle = ARTICLE.exec(e)
  if (gArticle && eArticle && lower(gArticle[1]) !== lower(eArticle[1]) && lower(foldUmlauts(gArticle[2])) === lower(foldUmlauts(eArticle[2]))) {
    return { verdict: 'wrong', expected, reasons: ['article'] }
  }

  if (sameMultiset(wordsOf(g), wordsOf(e))) {
    return { verdict: 'wrong', expected, reasons: ['word-order'] }
  }

  const distance = levenshtein(lower(stripUmlauts(foldUmlauts(g))), lower(stripUmlauts(foldUmlauts(e))))
  if (distance > 0 && distance <= typoTolerance(e)) {
    return { verdict: 'almost', expected, reasons: ['typo'] }
  }

  return { verdict: 'wrong', expected, reasons: [] }
}

const rank: Record<Verdict, number> = { correct: 2, almost: 1, wrong: 0 }

function best(results: GradeResult[]): GradeResult {
  return results.reduce((a, b) => {
    if (rank[b.verdict] !== rank[a.verdict]) return rank[b.verdict] > rank[a.verdict] ? b : a
    return b.reasons.length < a.reasons.length ? b : a
  })
}

function gradeNumberWord(given: string, accepted: string[], result: GradeResult): GradeResult {
  const expectedValue = parseGerman(accepted[0])
  if (expectedValue === null || result.verdict === 'correct') return result
  const givenValue = parseGerman(given)
  if (givenValue !== null && givenValue === expectedValue) return { verdict: 'correct', expected: result.expected, reasons: [] }
  const mistake = explainNumberMistake(given, expectedValue)
  if (mistake) return { verdict: 'wrong', expected: result.expected, reasons: [mistake] }
  if (givenValue !== null) return { verdict: 'wrong', expected: result.expected, reasons: ['different-number'], givenNumber: givenValue }
  return result
}

export function grade(given: string, accepted: string[], mode: GradeMode = 'text'): GradeResult {
  if (accepted.length === 0) throw new Error('no accepted answers')
  if (!normalize(given)) return { verdict: 'wrong', expected: accepted[0], reasons: ['empty'] }

  if (mode === 'exact') {
    const ok = accepted.some(answer => normalize(answer) === normalize(given))
    return { verdict: ok ? 'correct' : 'wrong', expected: accepted[0], reasons: [] }
  }

  if (mode === 'digits') {
    const value = parseDigits(given)
    const expected = accepted.map(parseDigits)
    if (value !== null && expected.includes(value)) return { verdict: 'correct', expected: accepted[0], reasons: [] }
    return { verdict: 'wrong', expected: accepted[0], reasons: value === null ? [] : ['different-number'], givenNumber: value ?? undefined }
  }

  const result = best(accepted.map(answer => gradeAgainst(given, answer)))
  return gradeNumberWord(given, accepted, result)
}

export const verdictScore: Record<Verdict, number> = { correct: 1, almost: 0.5, wrong: 0 }

export function worst(verdicts: Verdict[]): Verdict {
  return verdicts.reduce<Verdict>((a, b) => (rank[b] < rank[a] ? b : a), 'correct')
}
