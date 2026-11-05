import { useEffect, useState, useSyncExternalStore } from 'react'
import { getSpeechState, selectVoice, speak, subscribe } from '../lib/speech'

export function useSpeech() {
  return useSyncExternalStore(subscribe, getSpeechState)
}

const SAMPLE = 'Hallo! Ich heiße Anna. Zweiundzwanzig, dreißig, hundert.'

export function VoiceSettings() {
  const speech = useSpeech()
  if (speech.status === 'unsupported') return null
  return (
    <div className="voice-settings">
      <span className="voice-label">Voz alemã</span>
      {speech.status === 'ready' ? (
        <div className="voice-row">
          <select
            className="voice-select"
            value={speech.selected?.voiceURI ?? ''}
            aria-label="Voz alemã"
            onChange={event => selectVoice(event.target.value)}
          >
            {speech.voices.map(voice => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name.replace(/^Microsoft /, '')}
              </option>
            ))}
          </select>
          <button type="button" className="voice-test" onClick={() => speak(SAMPLE)}>
            Testar
          </button>
        </div>
      ) : (
        <span className="voice-missing">{speech.status === 'loading' ? 'Carregando vozes…' : 'Nenhuma voz alemã neste navegador.'}</span>
      )}
    </div>
  )
}

export function MissingVoiceNotice() {
  const speech = useSpeech()
  const [dismissed, setDismissed] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (speech.missingVoiceAttempt > dismissed) setVisible(true)
  }, [speech.missingVoiceAttempt, dismissed])

  if (!visible || speech.status !== 'no-german') return null
  return (
    <div className="voice-notice" role="alert">
      <strong>Este navegador não tem voz alemã</strong>
      <span>
        Sem ela, o áudio sairia com sotaque português, então ele fica desligado. No Windows: Configurações → Hora e idioma →
        Fala → Adicionar vozes → Deutsch (Deutschland). Depois feche e abra o navegador. O Edge já traz vozes alemãs
        naturais (Katja, Conrad) e o Chrome tem a "Google Deutsch".
      </span>
      <button
        type="button"
        className="button small"
        onClick={() => {
          setDismissed(speech.missingVoiceAttempt)
          setVisible(false)
        }}
      >
        Entendi
      </button>
    </div>
  )
}
