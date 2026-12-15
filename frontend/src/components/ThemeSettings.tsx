import { useSyncExternalStore } from 'react'
import { setThemeChoice, subscribeTheme, themeChoice, type ThemeChoice } from '../lib/theme'

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

export function ThemeSettings() {
  const choice = useSyncExternalStore(subscribeTheme, themeChoice)
  return (
    <div className="theme-settings" role="group" aria-label="Tema">
      <span className="voice-label">Tema</span>
      <div className="theme-options">
        {OPTIONS.map(option => (
          <button
            key={option.value}
            type="button"
            className={`theme-option${choice === option.value ? ' active' : ''}`}
            aria-pressed={choice === option.value}
            onClick={() => setThemeChoice(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
