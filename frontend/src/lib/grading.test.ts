import { describe, expect, it } from 'vitest'
import { grade, worst } from './grading'
import { levenshtein, normalize } from './text'

describe('normalize', () => {
  it('trims, collapses spaces and drops edge punctuation', () => {
    expect(normalize('  Hier   ist eine Hand. ')).toBe('Hier ist eine Hand')
    expect(normalize('„Gute Nacht!“')).toBe('Gute Nacht')
    expect(normalize('Nein ,Paul')).toBe('Nein, Paul')
  })
})

describe('levenshtein', () => {
  it.each([
    ['', '', 0],
    ['vier', 'vier', 0],
    ['vier', 'vir', 1],
    ['neun', 'nuen', 1],
    ['kitten', 'sitting', 3],
    ['', 'abc', 3],
  ])('%s → %s is %i', (a, b, d) => {
    expect(levenshtein(a, b)).toBe(d)
  })
})

describe('grade', () => {
  it('accepts the exact answer ignoring case at the start and punctuation', () => {
    expect(grade('vier', ['vier']).verdict).toBe('correct')
    expect(grade('nein', ['Nein']).verdict).toBe('correct')
    expect(grade('Hier ist eine Hand', ['Hier ist eine Hand.']).verdict).toBe('correct')
  })

  it('accepts ae, oe, ue and ss with a note', () => {
    const result = grade('fuenfunddreissig', ['fünfunddreißig'])
    expect(result.verdict).toBe('correct')
    expect(result.reasons).toContain('umlaut-spelled-out')
    expect(grade('zwoelf', ['zwölf']).verdict).toBe('correct')
  })

  it('says almost when the umlaut is missing', () => {
    expect(grade('funf', ['fünf'])).toMatchObject({ verdict: 'almost', reasons: ['missing-umlaut'] })
  })

  it('says almost for a small typo', () => {
    expect(grade('vir', ['vier'])).toMatchObject({ verdict: 'almost', reasons: ['typo'] })
    expect(grade('Schuhle', ['Schule'])).toMatchObject({ verdict: 'almost', reasons: ['typo'] })
    expect(grade('nuen', ['neun'])).toMatchObject({ verdict: 'almost', reasons: ['typo'] })
  })

  it('does not forgive typos on very short words', () => {
    expect(grade('mak', ['mal']).verdict).toBe('wrong')
  })

  it('flags capitalization of nouns inside the answer', () => {
    const result = grade('die hand', ['die Hand'])
    expect(result.verdict).toBe('correct')
    expect(result.reasons).toContain('capitalization')
  })

  it('explains a wrong article', () => {
    expect(grade('der Hand', ['die Hand'])).toMatchObject({ verdict: 'wrong', reasons: ['article'] })
    expect(grade('das Seite', ['die Seite'])).toMatchObject({ verdict: 'wrong', reasons: ['article'] })
  })

  it('explains word order', () => {
    expect(grade('Hand eine ist hier', ['Hier ist eine Hand.'])).toMatchObject({ verdict: 'wrong', reasons: ['word-order'] })
  })

  it('explains the unit before the ten', () => {
    expect(grade('zwanzigeins', ['einundzwanzig'])).toMatchObject({ verdict: 'wrong', reasons: ['unit-before-ten'] })
    expect(grade('dreißigfünf', ['fünfunddreißig'])).toMatchObject({ verdict: 'wrong', reasons: ['unit-before-ten'] })
  })

  it('explains the shortened sechs and sieben', () => {
    expect(grade('sechszehn', ['sechzehn'])).toMatchObject({ verdict: 'wrong', reasons: ['sechs-loses-s'] })
    expect(grade('siebenzehn', ['siebzehn'])).toMatchObject({ verdict: 'wrong', reasons: ['sieben-loses-en'] })
  })

  it('never calls a different number a typo', () => {
    expect(grade('dreiundzwanzig', ['zweiundzwanzig'])).toMatchObject({ verdict: 'wrong', reasons: ['different-number'], givenNumber: 23 })
    expect(grade('drei', ['zwei'])).toMatchObject({ verdict: 'wrong', givenNumber: 3 })
  })

  it('accepts any equivalent number form', () => {
    expect(grade('einhundert', ['hundert']).verdict).toBe('correct')
  })

  it('grades digits ignoring thousand separators', () => {
    expect(grade('1.990', ['1990'], 'digits').verdict).toBe('correct')
    expect(grade('1980', ['1990'], 'digits')).toMatchObject({ verdict: 'wrong', givenNumber: 1980 })
  })

  it('grades exact choices without tolerance', () => {
    expect(grade('R', ['R'], 'exact').verdict).toBe('correct')
    expect(grade('F', ['R'], 'exact').verdict).toBe('wrong')
    expect(grade('Sie', ['du'], 'exact').verdict).toBe('wrong')
  })

  it('marks an empty answer as wrong', () => {
    expect(grade('  ', ['vier'])).toMatchObject({ verdict: 'wrong', reasons: ['empty'] })
  })

  it('takes the best of several accepted answers', () => {
    expect(grade('Guten Tag', ['Guten Morgen', 'Guten Tag']).verdict).toBe('correct')
  })
})

describe('worst', () => {
  it('returns the weakest verdict', () => {
    expect(worst(['correct', 'almost'])).toBe('almost')
    expect(worst(['correct', 'wrong', 'almost'])).toBe('wrong')
    expect(worst([])).toBe('correct')
  })
})
