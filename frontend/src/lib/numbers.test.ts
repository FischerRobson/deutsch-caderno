import { describe, expect, it } from 'vitest'
import { acceptedGerman, explainNumberMistake, MAX_NUMBER, NUMBER_RANGES, parseDigits, parseGerman, randomNumber, toGerman } from './numbers'

describe('toGerman', () => {
  it.each([
    [0, 'null'],
    [1, 'eins'],
    [12, 'zwölf'],
    [13, 'dreizehn'],
    [16, 'sechzehn'],
    [17, 'siebzehn'],
    [21, 'einundzwanzig'],
    [30, 'dreißig'],
    [35, 'fünfunddreißig'],
    [58, 'achtundfünfzig'],
    [60, 'sechzig'],
    [70, 'siebzig'],
    [81, 'einundachtzig'],
    [99, 'neunundneunzig'],
    [100, 'hundert'],
    [101, 'hunderteins'],
    [115, 'hundertfünfzehn'],
    [230, 'zweihundertdreißig'],
    [312, 'dreihundertzwölf'],
    [345, 'dreihundertfünfundvierzig'],
    [1000, 'tausend'],
    [1001, 'tausendeins'],
    [2026, 'zweitausendsechsundzwanzig'],
    [10_000, 'zehntausend'],
    [21_000, 'einundzwanzigtausend'],
    [100_000, 'hunderttausend'],
    [101_000, 'hunderteintausend'],
    [999_999, 'neunhundertneunundneunzigtausendneunhundertneunundneunzig'],
    [MAX_NUMBER, 'eine Million'],
  ])('%i is %s', (n, word) => {
    expect(toGerman(n)).toBe(word)
  })

  it('says years up to 1999 in hundreds', () => {
    expect(toGerman(1989, 'year')).toBe('neunzehnhundertneunundachtzig')
    expect(toGerman(1990, 'year')).toBe('neunzehnhundertneunzig')
    expect(toGerman(1900, 'year')).toBe('neunzehnhundert')
    expect(toGerman(2026, 'year')).toBe('zweitausendsechsundzwanzig')
  })

  it('rejects numbers out of range', () => {
    expect(() => toGerman(-1)).toThrow(RangeError)
    expect(() => toGerman(MAX_NUMBER + 1)).toThrow(RangeError)
    expect(() => toGerman(1.5)).toThrow(RangeError)
  })
})

describe('acceptedGerman', () => {
  it('accepts einhundert and eintausend', () => {
    expect(acceptedGerman(100)).toEqual(expect.arrayContaining(['hundert', 'einhundert']))
    expect(acceptedGerman(1000)).toEqual(expect.arrayContaining(['tausend', 'eintausend']))
    expect(acceptedGerman(1100)).toEqual(expect.arrayContaining(['tausendhundert', 'tausendeinhundert', 'eintausendeinhundert']))
    expect(acceptedGerman(35)).toEqual(['fünfunddreißig'])
  })
})

describe('parseGerman', () => {
  it('round-trips every number from 0 to 1.000.000 with every accepted form', () => {
    for (let n = 0; n <= MAX_NUMBER; n++) {
      for (const form of acceptedGerman(n)) {
        if (parseGerman(form) !== n) throw new Error(`${form} parsed as ${parseGerman(form)}, expected ${n}`)
      }
    }
  })

  it('reads years in hundreds', () => {
    expect(parseGerman('neunzehnhundertneunzig')).toBe(1990)
    expect(parseGerman('elfhundert')).toBe(1100)
  })

  it('accepts ae, oe, ue and ss', () => {
    expect(parseGerman('fuenfunddreissig')).toBe(35)
    expect(parseGerman('zwoelf')).toBe(12)
  })

  it.each(['zwanzigeins', 'einsundzwanzig', 'sechszehn', 'siebenzig', 'dreizig', 'ein', 'einstausend', 'hundert tausend', 'abc', ''])(
    'rejects %s',
    word => {
      expect(parseGerman(word)).toBeNull()
    },
  )
})

describe('parseDigits', () => {
  it('ignores thousand separators', () => {
    expect(parseDigits('1.990')).toBe(1990)
    expect(parseDigits('1 000 000')).toBe(MAX_NUMBER)
    expect(parseDigits('12a')).toBeNull()
    expect(parseDigits('1000001')).toBeNull()
  })
})

describe('explainNumberMistake', () => {
  it.each([
    ['zwanzigeins', 21, 'unit-before-ten'],
    ['dreißigundfünf', 35, 'unit-before-ten'],
    ['hundertzwanzigdrei', 123, 'unit-before-ten'],
    ['sechszehn', 16, 'sechs-loses-s'],
    ['sechszig', 60, 'sechs-loses-s'],
    ['siebenzehn', 17, 'sieben-loses-en'],
    ['dreizig', 30, 'dreissig'],
    ['einsundzwanzig', 21, 'eins-becomes-ein'],
    ['ein Million', MAX_NUMBER, 'million-article'],
    ['zwei hundert', 200, 'one-word'],
  ])('%s for %i is %s', (given, expected, mistake) => {
    expect(explainNumberMistake(given, expected)).toBe(mistake)
  })

  it('returns null when there is no known pattern', () => {
    expect(explainNumberMistake('vier', 5)).toBeNull()
  })
})

describe('randomNumber', () => {
  it('stays inside each range', () => {
    for (const range of NUMBER_RANGES) {
      for (let i = 0; i < 2000; i++) {
        const n = randomNumber(range)
        expect(n).toBeGreaterThanOrEqual(range.min)
        expect(n).toBeLessThanOrEqual(range.max)
      }
    }
  })

  it('can draw the edges', () => {
    const units = NUMBER_RANGES.find(r => r.id === 'units')!
    expect(randomNumber(units, () => 0)).toBe(0)
    expect(randomNumber(units, () => 0.9999)).toBe(12)
  })
})
