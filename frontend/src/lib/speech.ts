export type SpeechStatus = 'unsupported' | 'loading' | 'ready' | 'no-german'

export type SpeechState = {
  status: SpeechStatus
  voices: SpeechSynthesisVoice[]
  selected: SpeechSynthesisVoice | null
  missingVoiceAttempt: number
}

const STORAGE_KEY = 'deutsch.voice'

const QUALITY = [/natural/i, /online/i, /google/i, /premium|enhanced/i, /neural/i]

const listeners = new Set<() => void>()

let state: SpeechState = {
  status: speechAvailable() ? 'loading' : 'unsupported',
  voices: [],
  selected: null,
  missingVoiceAttempt: 0,
}

function emit(next: Partial<SpeechState>) {
  state = { ...state, ...next }
  listeners.forEach(listener => listener())
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

const isGerman = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace('_', '-').startsWith('de')

function rank(voice: SpeechSynthesisVoice): number {
  let score = 0
  QUALITY.forEach((pattern, index) => {
    if (pattern.test(voice.name)) score += 10 - index
  })
  if (/^de[-_]DE$/i.test(voice.lang)) score += 3
  if (!voice.localService) score += 1
  return score
}

function readStored(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function store(uri: string) {
  try {
    localStorage.setItem(STORAGE_KEY, uri)
  } catch {
    return
  }
}

function loadVoices(final: boolean) {
  const voices = window.speechSynthesis
    .getVoices()
    .filter(isGerman)
    .sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name))
  if (!voices.length) {
    if (final) emit({ status: 'no-german', voices: [], selected: null })
    return
  }
  const stored = readStored()
  const selected = voices.find(v => v.voiceURI === stored) ?? voices[0]
  emit({ status: 'ready', voices, selected })
}

if (speechAvailable()) {
  loadVoices(false)
  window.speechSynthesis.addEventListener('voiceschanged', () => loadVoices(true))
  let tries = 0
  const timer = window.setInterval(() => {
    tries++
    if (state.status === 'ready' || tries >= 15) {
      window.clearInterval(timer)
      if (state.status !== 'ready') loadVoices(true)
      return
    }
    loadVoices(false)
  }, 200)
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getSpeechState(): SpeechState {
  return state
}

export function selectVoice(uri: string) {
  const selected = state.voices.find(v => v.voiceURI === uri)
  if (!selected) return
  store(uri)
  emit({ selected })
}

export function speak(text: string, rate = 0.9): void {
  if (!speechAvailable()) return
  if (!state.selected) {
    if (state.status !== 'loading') emit({ missingVoiceAttempt: state.missingVoiceAttempt + 1 })
    return
  }
  const utterance = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ','))
  utterance.voice = state.selected
  utterance.lang = state.selected.lang
  utterance.rate = rate
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}
