import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api'
import { lessons } from '../content'
import { computeProgression, NO_UNLOCKS, openProgression, type Progression } from '../lib/progression'

type Value = {
  progression: Progression
  /** False until the first answer from the API: pages that lock content wait for it. */
  loaded: boolean
  /** Reloads after an attempt is saved; resolves with the new progression. */
  refresh: () => Promise<Progression>
}

const ProgressionContext = createContext<Value | null>(null)

export function ProgressionProvider({ children }: { children: ReactNode }) {
  const [progression, setProgression] = useState(() => openProgression(lessons))
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    let next: Progression
    try {
      // Unlocks are a bonus: if they fail to load, the normal progression still applies.
      const [scopes, unlocks] = await Promise.all([api.progressScopes(), api.unlocks().catch(() => NO_UNLOCKS)])
      next = computeProgression(lessons, scopes, unlocks)
    } catch {
      next = openProgression(lessons)
    }
    setProgression(next)
    setLoaded(true)
    return next
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return <ProgressionContext.Provider value={{ progression, loaded, refresh }}>{children}</ProgressionContext.Provider>
}

export function useProgression(): Value {
  const value = useContext(ProgressionContext)
  if (!value) throw new Error('useProgression outside ProgressionProvider')
  return value
}
