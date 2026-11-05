let voice: SpeechSynthesisVoice | null = null

const PREFERRED = [/google deutsch/i, /katja/i, /conrad/i, /anna/i, /hedda/i, /stefan/i]

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('de'))
  if (!voices.length) return null
  for (const pattern of PREFERRED) {
    const found = voices.find(v => pattern.test(v.name))
    if (found) return found
  }
  return voices.find(v => v.lang === 'de-DE') ?? voices[0]
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

if (speechAvailable()) {
  voice = pickVoice()
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    voice = pickVoice()
  })
}

export function speak(text: string, rate = 0.9): void {
  if (!speechAvailable()) return
  const utterance = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ','))
  utterance.lang = 'de-DE'
  utterance.rate = rate
  if (voice) utterance.voice = voice
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}
