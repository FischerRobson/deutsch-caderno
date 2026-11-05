const EDGE_PUNCTUATION = /^[\s.,!?;:"„“”'‚‘’«»()-]+|[\s.,!?;:"„“”'‚‘’«»()-]+$/g

export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[„“”«»]/g, '"')
    .replace(/[‚‘’]/g, "'")
    .replace(/\s*([,;:!?])\s*/g, '$1 ')
    .replace(/\s+/g, ' ')
    .replace(EDGE_PUNCTUATION, '')
    .trim()
}

export function foldUmlauts(text: string): string {
  return text
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
}

export function stripUmlauts(text: string): string {
  return text
    .replace(/[äÄ]/g, m => (m === 'ä' ? 'a' : 'A'))
    .replace(/[öÖ]/g, m => (m === 'ö' ? 'o' : 'O'))
    .replace(/[üÜ]/g, m => (m === 'ü' ? 'u' : 'U'))
    .replace(/ß/g, 's')
}

export function hasUmlaut(text: string): boolean {
  return /[äöüÄÖÜß]/.test(text)
}

export function wordsOf(text: string): string[] {
  return normalize(text)
    .replace(/[.,!?;:"']/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

export function typoTolerance(expected: string): number {
  const length = expected.replace(/\s/g, '').length
  if (length <= 3) return 0
  if (length <= 5) return 1
  return 2
}
