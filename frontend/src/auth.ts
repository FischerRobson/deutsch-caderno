type AuthConfig = { clientId: string; domain: string }

export type AuthState = { enabled: boolean; signedIn: boolean; email: string; error: string | null }

const REFRESH_KEY = 'deutsch.auth.refresh'
const EMAIL_KEY = 'deutsch.auth.email'
const PKCE_KEY = 'deutsch.auth.pkce'
const RETURN_KEY = 'deutsch.auth.return'
const CALLBACK_PATH = '/auth/callback'

let config: AuthConfig | null = null
let accessToken: string | null = null
let tokenExp = 0
let refreshing: Promise<void> | null = null
let starting: Promise<AuthState> | null = null

const storage = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key) ?? ''
    } catch {
      return ''
    }
  },
  set: (key: string, value: string) => {
    try {
      if (value) localStorage.setItem(key, value)
      else localStorage.removeItem(key)
    } catch {
      return
    }
  },
}

const session = {
  get: (key: string) => {
    try {
      return sessionStorage.getItem(key) ?? ''
    } catch {
      return ''
    }
  },
  set: (key: string, value: string) => {
    try {
      if (value) sessionStorage.setItem(key, value)
      else sessionStorage.removeItem(key)
    } catch {
      return
    }
  },
}

const redirectUri = () => `${location.origin}${CALLBACK_PATH}`

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const randomString = (size: number) => b64url(crypto.getRandomValues(new Uint8Array(size)))

function jwtPayload(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))))
  } catch {
    return {}
  }
}

async function loadConfig(): Promise<AuthConfig | null> {
  try {
    const response = await fetch('/auth.json', { cache: 'no-cache' })
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null
    const data = await response.json()
    return data?.clientId && data?.domain ? { clientId: data.clientId, domain: data.domain } : null
  } catch {
    return null
  }
}

async function tokenRequest(params: Record<string, string>) {
  const response = await fetch(`${config!.domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config!.clientId, ...params }),
  })
  if (!response.ok) throw new Error(`token ${response.status}`)
  const tokens = await response.json()
  accessToken = tokens.access_token
  tokenExp = Date.now() + (tokens.expires_in ?? 3600) * 1000
  if (tokens.refresh_token) storage.set(REFRESH_KEY, tokens.refresh_token)
  if (tokens.id_token) storage.set(EMAIL_KEY, String(jwtPayload(tokens.id_token).email ?? ''))
}

async function refreshTokens() {
  const refreshToken = storage.get(REFRESH_KEY)
  if (!refreshToken) {
    accessToken = null
    return
  }
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken })
    .catch(() => {
      accessToken = null
      storage.set(REFRESH_KEY, '')
    })
    .finally(() => {
      refreshing = null
    })
  await refreshing
}

export async function login() {
  if (!config) return
  const verifier = randomString(48)
  const state = randomString(16)
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  session.set(PKCE_KEY, JSON.stringify({ verifier, state }))
  if (location.pathname !== CALLBACK_PATH) session.set(RETURN_KEY, location.pathname + location.search + location.hash)
  location.assign(
    `${config.domain}/oauth2/authorize?${new URLSearchParams({
      response_type: 'code',
      client_id: config.clientId,
      redirect_uri: redirectUri(),
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })}`,
  )
}

export function logout() {
  storage.set(REFRESH_KEY, '')
  storage.set(EMAIL_KEY, '')
  accessToken = null
  if (!config) return
  location.assign(`${config.domain}/logout?${new URLSearchParams({ client_id: config.clientId, logout_uri: `${location.origin}/` })}`)
}

async function start(): Promise<AuthState> {
  config = await loadConfig()
  if (!config) return { enabled: false, signedIn: true, email: '', error: null }
  let error: string | null = null
  if (location.pathname === CALLBACK_PATH) {
    const params = new URLSearchParams(location.search)
    const code = params.get('code')
    const saved = JSON.parse(session.get(PKCE_KEY) || '{}')
    session.set(PKCE_KEY, '')
    const back = session.get(RETURN_KEY) || '/'
    session.set(RETURN_KEY, '')
    history.replaceState(null, '', back)
    if (code && saved.verifier && saved.state === params.get('state')) {
      try {
        await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: saved.verifier })
      } catch {
        error = 'Não foi possível concluir o login. Tente de novo.'
      }
    } else if (params.get('error')) {
      error = 'Login cancelado.'
    }
  }
  if (!accessToken && !error) await refreshTokens()
  return { enabled: true, signedIn: Boolean(accessToken), email: storage.get(EMAIL_KEY), error }
}

export function startAuth(): Promise<AuthState> {
  starting ??= start()
  return starting
}

export async function authorizedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await startAuth()
  if (!config) return fetch(input, init)
  if (!accessToken || Date.now() > tokenExp - 60_000) await refreshTokens()
  const send = () => fetch(input, { ...init, headers: { ...init.headers, ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) } })
  const response = await send()
  if (response.status !== 401) return response
  await refreshTokens()
  if (accessToken) return send()
  login()
  return response
}
