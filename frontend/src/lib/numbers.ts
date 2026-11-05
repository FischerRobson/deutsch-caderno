export const MAX_NUMBER = 1_000_000

const UNITS = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf']
const TEENS: Record<number, string> = {
  13: 'dreizehn',
  14: 'vierzehn',
  15: 'fünfzehn',
  16: 'sechzehn',
  17: 'siebzehn',
  18: 'achtzehn',
  19: 'neunzehn',
}
const TENS: Record<number, string> = {
  2: 'zwanzig',
  3: 'dreißig',
  4: 'vierzig',
  5: 'fünfzig',
  6: 'sechzig',
  7: 'siebzig',
  8: 'achtzig',
  9: 'neunzig',
}
const UNIT_PREFIX = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun']

export type NumberStyle = 'default' | 'year'

function below100(n: number): string {
  if (n <= 12) return UNITS[n]
  if (n < 20) return TEENS[n]
  const ten = Math.floor(n / 10)
  const unit = n % 10
  return unit === 0 ? TENS[ten] : `${UNIT_PREFIX[unit]}und${TENS[ten]}`
}

function below1000(n: number, withOne: boolean): string {
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  const head = hundreds === 0 ? '' : `${hundreds === 1 ? (withOne ? 'ein' : '') : UNIT_PREFIX[hundreds]}hundert`
  if (rest === 0) return head
  return head + below100(rest)
}

function compose(n: number, oneBeforeHundred: boolean, oneBeforeThousand: boolean): string {
  if (n === MAX_NUMBER) return 'eine Million'
  if (n < 100) return below100(n)
  const thousands = Math.floor(n / 1000)
  const rest = n % 1000
  let head = ''
  if (thousands > 0) {
    const prefix = thousands === 1 ? (oneBeforeThousand ? 'ein' : '') : below1000(thousands, oneBeforeHundred).replace(/eins$/, 'ein')
    head = `${prefix}tausend`
  }
  if (rest === 0) return head
  return head + below1000(rest, oneBeforeHundred)
}

export function isYearStyle(n: number): boolean {
  return n >= 1100 && n <= 1999
}

export function toGerman(n: number, style: NumberStyle = 'default'): string {
  if (!Number.isInteger(n) || n < 0 || n > MAX_NUMBER) throw new RangeError(`out of range: ${n}`)
  if (style === 'year' && isYearStyle(n)) {
    const century = Math.floor(n / 100)
    const rest = n % 100
    return `${below100(century)}hundert${rest === 0 ? '' : below100(rest)}`
  }
  return compose(n, false, false)
}

export function acceptedGerman(n: number, style: NumberStyle = 'default'): string[] {
  if (style === 'year' && isYearStyle(n)) return [toGerman(n, 'year')]
  const forms = new Set<string>()
  for (const hundred of [false, true]) for (const thousand of [false, true]) forms.add(compose(n, hundred, thousand))
  return [...forms]
}

const UNIT_VALUES = new Map<string, number>(UNITS.map((word, value) => [word, value]))
const TEEN_VALUES = new Map<string, number>(Object.entries(TEENS).map(([value, word]) => [word, Number(value)]))
const TEN_VALUES = new Map<string, number>(Object.entries(TENS).map(([ten, word]) => [word, Number(ten) * 10]))
const PREFIX_VALUES = new Map<string, number>(UNIT_PREFIX.map((word, value) => [word, value]).filter(([w]) => w) as [string, number][])

function parseBelow100(s: string, allowZero: boolean): number | null {
  if (s === 'null') return allowZero ? 0 : null
  if (UNIT_VALUES.has(s)) return UNIT_VALUES.get(s)!
  if (TEEN_VALUES.has(s)) return TEEN_VALUES.get(s)!
  if (TEN_VALUES.has(s)) return TEN_VALUES.get(s)!
  const match = /^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(.+)$/.exec(s)
  if (match && TEN_VALUES.has(match[2])) return PREFIX_VALUES.get(match[1])! + TEN_VALUES.get(match[2])!
  return null
}

function parseBelow1000(s: string): number | null {
  const index = s.indexOf('hundert')
  if (index === -1) return parseBelow100(s, false)
  const left = s.slice(0, index)
  const right = s.slice(index + 'hundert'.length)
  const hundreds = left === '' ? 1 : PREFIX_VALUES.get(left)
  if (hundreds === undefined) return null
  if (right === '') return hundreds * 100
  const rest = parseBelow100(right, false)
  return rest === null ? null : hundreds * 100 + rest
}

export function parseGerman(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ').replace(/ss/g, 'ß').replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü')
  if (s === 'eine million') return MAX_NUMBER
  if (s.includes(' ')) return null
  if (s === 'null') return 0
  const index = s.indexOf('tausend')
  if (index === -1) {
    const year = /^(elf|zwölf|dreizehn|vierzehn|fünfzehn|sechzehn|siebzehn|achtzehn|neunzehn)hundert(.*)$/.exec(s)
    if (year) {
      const century = TEEN_VALUES.get(year[1]) ?? UNIT_VALUES.get(year[1])!
      if (year[2] === '') return century * 100
      const rest = parseBelow100(year[2], false)
      return rest === null ? null : century * 100 + rest
    }
    return parseBelow1000(s)
  }
  const left = s.slice(0, index)
  const right = s.slice(index + 'tausend'.length)
  let thousands: number | null
  if (left === '' || left === 'ein') thousands = 1
  else if (left.endsWith('eins')) thousands = null
  else thousands = parseBelow1000(left.endsWith('ein') ? `${left}s` : left)
  if (thousands === null || thousands === 0) return null
  if (right === '') return thousands * 1000
  const rest = parseBelow1000(right)
  return rest === null ? null : thousands * 1000 + rest
}

export function parseDigits(input: string): number | null {
  const cleaned = input.trim().replace(/[.\s]/g, '')
  if (!/^\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  return value <= MAX_NUMBER ? value : null
}

export type NumberMistake =
  | 'unit-before-ten'
  | 'sechs-loses-s'
  | 'sieben-loses-en'
  | 'dreissig'
  | 'eins-becomes-ein'
  | 'one-word'
  | 'million-article'

export function explainNumberMistake(given: string, expected: number): NumberMistake | null {
  const s = given.trim().toLowerCase().replace(/ss/g, 'ß')
  const target = toGerman(expected)
  if (expected === MAX_NUMBER && /^ein\s*million$/.test(s)) return 'million-article'
  if (expected < MAX_NUMBER && /\s/.test(s) && parseGerman(s.replace(/\s+/g, '')) === expected) return 'one-word'
  if (/sechs(zehn|zig)/.test(s) && /sech(zehn|zig)/.test(target)) return 'sechs-loses-s'
  if (/sieben(zehn|zig)/.test(s) && /sieb(zehn|zig)/.test(target)) return 'sieben-loses-en'
  if (/dreizig/.test(s) && target.includes('dreißig')) return 'dreissig'
  if (/einsund|einshundert|einstausend/.test(s)) return 'eins-becomes-ein'
  const swapped = /(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)(und)?(eins|ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)$/.exec(s)
  if (swapped) {
    const tens = TEN_VALUES.get(swapped[1])!
    const unit = swapped[3] === 'ein' ? 1 : UNIT_VALUES.get(swapped[3])!
    if (expected % 100 === tens + unit) return 'unit-before-ten'
  }
  return null
}

export type NumberRange = { id: string; label: string; min: number; max: number; style?: NumberStyle }

export const NUMBER_RANGES: NumberRange[] = [
  { id: 'units', label: '0 a 12', min: 0, max: 12 },
  { id: 'tens', label: '13 a 99', min: 13, max: 99 },
  { id: 'hundreds', label: '100 a 999', min: 100, max: 999 },
  { id: 'thousands', label: '1.000 a 999.999', min: 1000, max: 999_999 },
  { id: 'all', label: '0 a 1.000.000', min: 0, max: MAX_NUMBER },
  { id: 'years', label: 'Anos (1100 a 2099)', min: 1100, max: 2099, style: 'year' },
]

export function randomNumber(range: NumberRange, random: () => number = Math.random): number {
  if (range.id === 'all') {
    const magnitude = Math.floor(random() * 7)
    if (magnitude === 6) return random() < 0.15 ? MAX_NUMBER : Math.floor(random() * 900_000) + 100_000
    const min = magnitude === 0 ? 0 : 10 ** magnitude
    const max = 10 ** (magnitude + 1) - 1
    return Math.floor(random() * (max - min + 1)) + min
  }
  return Math.floor(random() * (range.max - range.min + 1)) + range.min
}

export function formatDigits(n: number): string {
  return n.toLocaleString('pt-BR')
}
