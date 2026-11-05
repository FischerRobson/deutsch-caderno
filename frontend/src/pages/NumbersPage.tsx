import { useEffect, useRef, useState } from 'react'
import { api, ApiError, type AnswerRecord, type AttemptSummary } from '../api'
import { SpeakButton } from '../components/SpeakButton'
import { TagLinks } from '../components/TagLinks'
import { percent } from '../lib/format'
import { grade, verdictScore, type GradeResult } from '../lib/grading'
import { acceptedGerman, formatDigits, isYearStyle, NUMBER_RANGES, randomNumber, toGerman, type NumberRange } from '../lib/numbers'
import { explain, reasonTags } from '../lib/reasons'
import { speak, speechAvailable } from '../lib/speech'

type Mode = 'to-words' | 'to-digits' | 'listen'

const MODES: { id: Mode; label: string }[] = [
  { id: 'to-words', label: 'Algarismos → extenso' },
  { id: 'to-digits', label: 'Extenso → algarismos' },
  { id: 'listen', label: 'Ouvir → algarismos' },
]

const SCOPE = 'numbers'

function numberTags(n: number, range: NumberRange): string[] {
  if (range.style === 'year' && isYearStyle(n)) return ['anos']
  if (n <= 12) return ['numeros-0-12']
  if (n < 20) return ['numeros-13-19']
  if (n < 100) return n % 10 === 0 ? ['dezenas'] : ['dezenas', 'unidade-antes-dezena']
  return ['centenas-milhares']
}

export function NumbersPage() {
  const [mode, setMode] = useState<Mode>('to-words')
  const [range, setRange] = useState<NumberRange>(NUMBER_RANGES[1])
  const [n, setN] = useState(() => randomNumber(NUMBER_RANGES[1]))
  const [given, setGiven] = useState('')
  const [result, setResult] = useState<GradeResult | null>(null)
  const [records, setRecords] = useState<AnswerRecord[]>([])
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [streak, setStreak] = useState(0)
  const [saved, setSaved] = useState<AttemptSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const style = range.style ?? 'default'
  const word = toGerman(n, style)

  useEffect(() => {
    if (mode === 'listen') speak(word)
    inputRef.current?.focus()
  }, [n, mode, word])

  const next = (nextRange = range) => {
    let value = randomNumber(nextRange)
    if (value === n && nextRange.max > nextRange.min) value = randomNumber(nextRange)
    setN(value)
    setGiven('')
    setResult(null)
  }

  const check = () => {
    if (result) {
      next()
      return
    }
    if (!given.trim()) return
    const graded = mode === 'to-words' ? grade(given, acceptedGerman(n, style)) : grade(given, [String(n)], 'digits')
    setResult(graded)
    setStreak(s => (graded.verdict === 'wrong' ? 0 : s + 1))
    setRecords(list => [
      ...list,
      {
        itemId: `numbers.${mode}.${n}`,
        exerciseId: `numbers.${mode}`,
        tags: [...new Set([...numberTags(n, range), ...reasonTags(graded.reasons)])],
        given: [given],
        expected: [mode === 'to-words' ? word : String(n)],
        verdict: graded.verdict,
        reasons: graded.reasons,
        score: verdictScore[graded.verdict],
        trackMistake: false,
      },
    ])
  }

  const save = async () => {
    setError(null)
    try {
      const summary = await api.saveAttempt({
        scope: SCOPE,
        title: 'Zahlen-Trainer',
        startedAt,
        finishedAt: new Date().toISOString(),
        answers: records,
      })
      setSaved(summary)
      setRecords([])
      setStreak(0)
      setStartedAt(new Date().toISOString())
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar a sessão.')
    }
  }

  const correct = records.filter(r => r.verdict === 'correct').length
  const sessionPercent = records.length ? (records.reduce((s, r) => s + r.score, 0) / records.length) * 100 : 0
  const prompt = mode === 'to-words' ? formatDigits(n) : mode === 'to-digits' ? word : '?'

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="display">Zahlen-Trainer</h1>
        <p className="lead">Números sorteados sem fim, seguindo as regras da Lição 1.</p>
      </header>

      <div className="chips" role="group" aria-label="Modo">
        {MODES.filter(m => m.id !== 'listen' || speechAvailable()).map(m => (
          <button key={m.id} type="button" className={`chip${mode === m.id ? ' active' : ''}`} onClick={() => { setMode(m.id); next() }}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Faixa">
        {NUMBER_RANGES.map(r => (
          <button key={r.id} type="button" className={`chip${range.id === r.id ? ' active' : ''}`} onClick={() => { setRange(r); next(r) }}>
            {r.label}
          </button>
        ))}
      </div>

      <section className="drill">
        <div className={`drill-prompt${mode === 'to-digits' ? ' de' : ''}`}>
          {mode === 'listen' ? (
            <button type="button" className="button" onClick={() => speak(word)}>
              Ouvir de novo
            </button>
          ) : (
            prompt
          )}
          {mode === 'to-digits' && <SpeakButton text={word} />}
        </div>
        <form
          className="drill-form"
          onSubmit={event => {
            event.preventDefault()
            check()
          }}
        >
          <input
            ref={inputRef}
            className="drill-input"
            value={given}
            disabled={result !== null}
            inputMode={mode === 'to-words' ? 'text' : 'numeric'}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            lang={mode === 'to-words' ? 'de' : 'pt-BR'}
            placeholder={mode === 'to-words' ? 'por extenso, em alemão' : 'em algarismos'}
            onChange={event => setGiven(event.target.value)}
          />
          <button type="submit" className="button primary">
            {result ? 'Próximo' : 'Verificar'}
          </button>
        </form>

        {result && (
          <div className={`feedback feedback-${result.verdict}`} role="status">
            <span className="feedback-verdict">{result.verdict === 'correct' ? 'Certo' : result.verdict === 'almost' ? 'Quase' : 'Errado'}</span>
            <span className="feedback-expected">
              {formatDigits(n)} = <strong className="de">{word}</strong> <SpeakButton text={word} small />
            </span>
            {result.reasons.map(reason => (
              <span key={reason} className="feedback-reason">
                {explain(reason, result)}
              </span>
            ))}
            {result.verdict !== 'correct' && <TagLinks tags={[...reasonTags(result.reasons), ...numberTags(n, range)]} />}
          </div>
        )}
      </section>

      {error && <p className="error-text">{error}</p>}

      <div className="finish-bar">
        <span>
          Sessão: {correct}/{records.length} certos · {percent(sessionPercent)} · sequência {streak}
        </span>
        {saved && !records.length && <span className="muted">Sessão salva: {percent(saved.percent)} em {saved.items} números.</span>}
        <button type="button" className="button" disabled={!records.length} onClick={save}>
          Salvar sessão
        </button>
      </div>
    </div>
  )
}
