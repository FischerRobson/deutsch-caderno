import { useState, type FormEvent } from 'react'
import { api, ApiError, type Language, type TranslationResult } from '../api'
import { SpeakButton } from '../components/SpeakButton'

const LANGUAGE_NAME: Record<Language, string> = { de: 'Deutsch', pt: 'Português' }
const MAX_LENGTH = 1000

export function TranslatePage() {
  const [from, setFrom] = useState<Language>('de')
  const [input, setInput] = useState('')
  const [result, setResult] = useState<TranslationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const to: Language = from === 'de' ? 'pt' : 'de'
  const text = input.trim()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!text || busy) return
    setBusy(true)
    setError(null)
    try {
      setResult(await api.translate(text, from, to))
    } catch (caught) {
      setResult(null)
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível traduzir agora.')
    } finally {
      setBusy(false)
    }
  }

  function changeDirection(next: Language) {
    setFrom(next)
    setResult(null)
    setError(null)
  }

  function swap() {
    const previous = result?.translation
    setFrom(to)
    if (previous) setInput(previous)
    setResult(null)
    setError(null)
  }

  return (
    <div className="page translate-page">
      <header className="page-header">
        <h1 className="display">Übersetzer</h1>
        <p className="lead">Tradução livre com o Amazon Translate. Ele traduz frases e textos, mas não explica a gramática: para isso use o caderno e o Glossar.</p>
      </header>

      <div className="chips" role="group" aria-label="Direção da tradução">
        {(['de', 'pt'] as const).map(option => (
          <button
            key={option}
            type="button"
            className={`chip${from === option ? ' active' : ''}`}
            aria-pressed={from === option}
            onClick={() => changeDirection(option)}
          >
            {LANGUAGE_NAME[option]} → {LANGUAGE_NAME[option === 'de' ? 'pt' : 'de']}
          </button>
        ))}
      </div>

      <form className="translate-form" onSubmit={submit}>
        <label className="translate-label">
          <span className="muted">Texto em {LANGUAGE_NAME[from]}</span>
          <textarea
            className="translate-input"
            value={input}
            maxLength={MAX_LENGTH}
            rows={5}
            placeholder={from === 'de' ? 'Ich möchte einen Kaffee, bitte.' : 'Eu gostaria de um café, por favor.'}
            onChange={event => setInput(event.target.value)}
          />
        </label>
        <div className="translate-actions">
          <span className="muted">
            {input.length}/{MAX_LENGTH}
          </span>
          <button type="button" className="button ghost small" onClick={swap} disabled={busy}>
            Inverter
          </button>
          <button type="submit" className="button primary" disabled={!text || busy}>
            {busy ? 'Traduzindo…' : 'Traduzir'}
          </button>
        </div>
      </form>

      {error && <p className="error-text" role="alert">{error}</p>}

      {result && (
        <section className="result-card translate-result" aria-live="polite">
          <span className="muted">Em {LANGUAGE_NAME[result.to]}</span>
          <p className="translate-output" lang={result.to}>
            {result.translation}
            {result.to === 'de' && <SpeakButton text={result.translation} label="Ouvir a tradução" />}
          </p>
        </section>
      )}
    </div>
  )
}
