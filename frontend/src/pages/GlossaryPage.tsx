import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArticleBadge, ArticleLegend } from '../components/ArticleBadge'
import { SpeakButton } from '../components/SpeakButton'
import { glossary, type VocabEntry } from '../content'

type Direction = 'de' | 'pt'

/** Lower case without accents: "müde" and "mude" match the same search. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').toLowerCase()
}

function letterOf(text: string): string {
  const first = fold(text).trim().charAt(0).toUpperCase()
  return /[A-Z]/.test(first) ? first : '#'
}

function lessonNumbers(entry: VocabEntry): number[] {
  return entry.lessons.map(id => Number(id.replace(/^l/, ''))).sort((a, b) => a - b)
}

function EntryRow({ entry, direction }: { entry: VocabEntry; direction: Direction }) {
  // In the glossary every plural is written "die" (pl. die Ampeln).
  const plural = entry.plural ? `pl. die ${entry.plural}` : null
  const german = (
    <span className="gloss-german">
      {entry.article && <ArticleBadge article={entry.article} />}
      <span className="gloss-word">{entry.de}</span>
      <SpeakButton text={entry.de} label="Ouvir a palavra" small />
    </span>
  )

  return (
    <li className="gloss-row">
      {direction === 'de' ? (
        <>
          <div className="gloss-main">{german}</div>
          <div className="gloss-translation">
            {entry.pt}
            {plural && <span className="gloss-plural"> · {plural}</span>}
          </div>
        </>
      ) : (
        <>
          <div className="gloss-main">
            <span className="gloss-word">{entry.pt}</span>
          </div>
          <div className="gloss-translation">
            {german}
            {plural && <span className="gloss-plural"> · {plural}</span>}
          </div>
        </>
      )}
      {entry.examples?.map(example => (
        <div key={example.de} className="gloss-example">
          {example.de}
          {example.pt && <span className="gloss-example-pt"> — {example.pt}</span>}
        </div>
      ))}
      <div className="gloss-meta">
        {entry.isNew && <span className="gloss-new">novo</span>}
        {lessonNumbers(entry).map(number => (
          <Link key={number} to={`/lessons/${number}/wortschatz`} className="gloss-lesson">
            L{number}
          </Link>
        ))}
      </div>
    </li>
  )
}

export function GlossaryPage() {
  const [direction, setDirection] = useState<Direction>('de')
  const [query, setQuery] = useState('')
  const [onlyNew, setOnlyNew] = useState(false)

  const groups = useMemo(() => {
    const needle = fold(query.trim())
    const matching = glossary.entries.filter(entry => {
      if (onlyNew && !entry.isNew) return false
      if (!needle) return true
      return [entry.de, entry.pt, entry.plural ?? ''].some(text => fold(text).includes(needle))
    })
    const sortKey = (entry: VocabEntry) => (direction === 'de' ? entry.de : entry.pt)
    const sorted = [...matching].sort((a, b) => fold(sortKey(a)).localeCompare(fold(sortKey(b)), direction))
    const byLetter = new Map<string, VocabEntry[]>()
    for (const entry of sorted) {
      const letter = letterOf(sortKey(entry))
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), entry])
    }
    return { total: matching.length, letters: [...byLetter.entries()] }
  }, [direction, query, onlyNew])

  return (
    <div className="page glossary-page">
      <header className="page-header">
        <h1 className="display">Glossar</h1>
        <p className="lead">{glossary.subtitle}</p>
        <p className="intro">{glossary.intro}</p>
        <ArticleLegend />
      </header>

      <div className="chips" role="group" aria-label="Direção">
        <button type="button" className={`chip${direction === 'de' ? ' active' : ''}`} aria-pressed={direction === 'de'} onClick={() => setDirection('de')}>
          Deutsch → Português
        </button>
        <button type="button" className={`chip${direction === 'pt' ? ' active' : ''}`} aria-pressed={direction === 'pt'} onClick={() => setDirection('pt')}>
          Português → Deutsch
        </button>
        <button type="button" className={`chip${onlyNew ? ' active' : ''}`} aria-pressed={onlyNew} onClick={() => setOnlyNew(value => !value)}>
          Só novas
        </button>
      </div>

      <label className="gloss-search-label">
        <span className="muted">Buscar em alemão ou português (acentos não contam)</span>
        <input
          type="search"
          className="gloss-search"
          value={query}
          placeholder={direction === 'de' ? 'z. B. Kuchen, Zimmer, bolo…' : 'ex.: bolo, quarto, sede…'}
          onChange={event => setQuery(event.target.value)}
        />
      </label>

      <p className="muted gloss-count">
        {groups.total} de {glossary.entries.length} palavras
      </p>

      {groups.letters.length > 1 && (
        <nav className="gloss-index" aria-label="Letras">
          {groups.letters.map(([letter]) => (
            <a key={letter} href={`#gl-${letter}`}>
              {letter}
            </a>
          ))}
        </nav>
      )}

      {groups.letters.length === 0 && <p className="muted">Nenhuma palavra encontrada.</p>}

      {groups.letters.map(([letter, entries]) => (
        <section key={letter} className="gloss-letter" id={`gl-${letter}`}>
          <h2 className="gloss-letter-title">{letter}</h2>
          <ul className="gloss-list">
            {entries.map(entry => (
              <EntryRow key={entry.id} entry={entry} direction={direction} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
