import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { api, ApiError, type AdminUser, type CostReport, type MetricValue, type Unlocks } from '../api'
import { useProgression } from '../components/ProgressionContext'
import { lessons } from '../content'
import { dateTime } from '../lib/format'
import { PASS_PERCENT } from '../lib/progression'

const TABS = [
  { id: 'usuarios', label: 'Usuários' },
  { id: 'uso', label: 'Uso' },
  { id: 'custos', label: 'Custos' },
] as const

type Tab = (typeof TABS)[number]['id']

const message = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount)

const monthName = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const DAY = 86_400_000

export function userState(user: AdminUser): { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral' } {
  if (!user.enabled) return { label: 'Desativado', tone: 'bad' }
  if (user.status === 'FORCE_CHANGE_PASSWORD') return { label: 'Convite pendente', tone: 'warn' }
  if (user.status === 'CONFIRMED') return { label: 'Ativo', tone: 'good' }
  if (user.status === 'LOCAL') return { label: 'Local', tone: 'neutral' }
  return { label: user.status, tone: 'neutral' }
}

function plural(n: number, one: string, many: string) {
  return `${integer.format(n)} ${n === 1 ? one : many}`
}

const lessonNumber = (id: string) => lessons.find(l => l.id === id)?.number

export function unlockSummary(unlocks: Unlocks): string {
  if (unlocks.all) return 'Todos os módulos liberados'
  const numbers = unlocks.lessons.map(lessonNumber).filter((n): n is number => n !== undefined).sort((a, b) => a - b)
  if (numbers.length === 0) return `Ordem normal: cada lição abre quando a anterior chega a ${PASS_PERCENT}%`
  return `${numbers.length === 1 ? 'Liberada a lição' : 'Liberadas as lições'} ${numbers.join(', ')}, além da ordem normal`
}

function UnlockEditor({ user, onSaved }: { user: AdminUser; onSaved: (note: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [all, setAll] = useState(user.unlocks.all)
  const [chosen, setChosen] = useState(() => new Set(user.unlocks.lessons))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { refresh } = useProgression()
  const name = user.you ? 'você' : (user.email ?? user.username)

  const open = () => {
    setAll(user.unlocks.all)
    setChosen(new Set(user.unlocks.lessons))
    setError(null)
    setEditing(true)
  }

  const save = async (next: Unlocks) => {
    if (!user.userId) return
    setSaving(true)
    setError(null)
    try {
      const stored = await api.admin.setUnlocks(user.userId, next)
      setEditing(false)
      if (user.you) await refresh()
      onSaved(stored.all || stored.lessons.length > 0 ? `Módulos atualizados para ${name}.` : `${name} voltou à ordem normal das lições.`)
    } catch (e) {
      setError(message(e, 'Não foi possível salvar.'))
    } finally {
      setSaving(false)
    }
  }

  const toggle = (id: string) =>
    setChosen(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const released = user.unlocks.all || user.unlocks.lessons.length > 0

  return (
    <div className="admin-unlocks">
      <div className="admin-unlocks-head">
        <span className={`admin-unlocks-summary${released ? ' admin-unlocks-on' : ''}`}>{unlockSummary(user.unlocks)}</span>
        {!editing && user.userId && (
          <button type="button" className="button small ghost" onClick={open}>
            Liberar módulos
          </button>
        )}
      </div>
      {editing && (
        <div className="admin-unlocks-editor">
          <label className="admin-check admin-check-all">
            <input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />
            <span>Todos os módulos, inclusive os que forem criados depois</span>
          </label>
          <ul className="admin-lessons">
            {lessons.map(lesson => (
              <li key={lesson.id}>
                <label className={`admin-check${all ? ' admin-check-disabled' : ''}`}>
                  <input type="checkbox" disabled={all} checked={all || chosen.has(lesson.id)} onChange={() => toggle(lesson.id)} />
                  <span>
                    <strong>{lesson.number}</strong> · {lesson.title}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="muted admin-hint">
            Lições liberadas abrem na hora, entram nos Flashcards e no Treino. As outras seguem a ordem normal.
          </p>
          <div className="admin-user-actions">
            <button
              type="button"
              className="button small primary"
              disabled={saving}
              onClick={() => save({ all, lessons: all ? [] : lessons.filter(l => chosen.has(l.id)).map(l => l.id) })}
            >
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
            {!all && (
              <button type="button" className="button small ghost" disabled={saving} onClick={() => setChosen(new Set(lessons.map(l => l.id)))}>
                Marcar todas
              </button>
            )}
            {released && (
              <button type="button" className="button small ghost" disabled={saving} onClick={() => save({ all: false, lessons: [] })}>
                Voltar à ordem normal
              </button>
            )}
            <button type="button" className="button small ghost" disabled={saving} onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}

function UserCard({ user, onChanged }: { user: AdminUser; onChanged: (note: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const state = userState(user)
  const name = user.email ?? user.username

  const act = async (action: () => Promise<void>, note: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged(note)
    } catch (e) {
      setError(message(e, 'Não foi possível concluir.'))
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    if (!window.confirm(`Excluir o login de ${name}? A pessoa não consegue mais entrar. O progresso dela fica guardado.`)) return
    act(() => api.admin.remove(user.username), `${name} foi excluído.`)
  }

  return (
    <li className="admin-user">
      <div className="admin-user-head">
        <span className="admin-user-email">{name}</span>
        <span className="admin-badges">
          {user.admin && <span className="admin-badge admin-badge-admin">Admin</span>}
          {user.you && <span className="admin-badge">Você</span>}
          <span className={`admin-badge admin-badge-${state.tone}`}>{state.label}</span>
        </span>
      </div>
      <p className="admin-user-meta">
        {user.lastSeen ? <>Último acesso {dateTime(user.lastSeen)}</> : 'Nunca entrou'}
        {user.created && <> · convidado em {new Date(user.created).toLocaleDateString('pt-BR')}</>}
      </p>
      {(user.attempts > 0 || user.reviews > 0 || user.translations > 0) && (
        <p className="admin-user-meta">
          {plural(user.attempts, 'exercício salvo', 'exercícios salvos')} · {plural(user.reviews, 'revisão', 'revisões')} de flashcard ·{' '}
          {plural(user.translations, 'tradução', 'traduções')}
        </p>
      )}
      <UnlockEditor user={user} onSaved={onChanged} />
      {!user.admin && user.status !== 'LOCAL' && (
        <div className="admin-user-actions">
          {user.status === 'FORCE_CHANGE_PASSWORD' && user.enabled && (
            <button type="button" className="button small" disabled={busy} onClick={() => act(() => api.admin.resend(user.username), `Convite reenviado para ${name}.`)}>
              Reenviar convite
            </button>
          )}
          <button
            type="button"
            className="button small ghost"
            disabled={busy}
            onClick={() =>
              act(() => api.admin.setEnabled(user.username, !user.enabled), user.enabled ? `${name} foi desativado.` : `${name} foi reativado.`)
            }
          >
            {user.enabled ? 'Desativar' : 'Reativar'}
          </button>
          <button type="button" className="button small ghost admin-danger" disabled={busy} onClick={remove}>
            Excluir
          </button>
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
    </li>
  )
}

function UsersTab() {
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(() => {
    api.admin.users().then(
      list => {
        setUsers(list)
        setError(null)
      },
      e => {
        setError(message(e, 'Não foi possível carregar os usuários.'))
        setUsers(current => current ?? [])
      },
    )
  }, [])

  useEffect(load, [load])

  const changed = (text: string) => {
    setNote(text)
    load()
  }

  const invite = async (event: FormEvent) => {
    event.preventDefault()
    const address = email.trim()
    if (!address) return
    setSending(true)
    setNote(null)
    setError(null)
    try {
      const created = await api.admin.invite(address)
      setEmail('')
      changed(`Convite enviado para ${created.email}. A senha temporária vale 7 dias; no primeiro acesso a pessoa cria a senha dela.`)
    } catch (e) {
      setError(message(e, 'Não foi possível enviar o convite.'))
    } finally {
      setSending(false)
    }
  }

  const now = Date.now()
  const activeWeek = (users ?? []).filter(u => u.lastSeen && now - new Date(u.lastSeen).getTime() < 7 * DAY).length
  const pending = (users ?? []).filter(u => u.status === 'FORCE_CHANGE_PASSWORD' && u.enabled).length

  return (
    <section>
      <form className="admin-invite" onSubmit={invite}>
        <label htmlFor="invite-email" className="admin-invite-label">
          Convidar alguém
        </label>
        <div className="admin-invite-row">
          <input
            id="invite-email"
            type="email"
            className="admin-input"
            placeholder="email@exemplo.com"
            autoComplete="off"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
          <button type="submit" className="button primary" disabled={sending || !email.trim()}>
            {sending ? 'Enviando…' : 'Enviar convite'}
          </button>
        </div>
        <p className="muted admin-hint">O Cognito manda um email com o link do site e uma senha temporária. Cada pessoa tem o próprio progresso.</p>
      </form>

      {note && <p className="admin-note">{note}</p>}
      {error && <p className="error-text">{error}</p>}
      {users === null && <p className="muted">Carregando…</p>}

      {users && users.length > 0 && (
        <>
          <p className="admin-summary">
            {plural(users.length, 'usuário', 'usuários')} · {integer.format(activeWeek)} entraram nos últimos 7 dias
            {pending > 0 && <> · {plural(pending, 'convite pendente', 'convites pendentes')}</>}
          </p>
          <ul className="admin-users">
            {users.map(user => (
              <UserCard key={user.username} user={user} onChanged={changed} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function formatMetric(metric: MetricValue) {
  if (metric.unit === 'ms') return metric.value >= 1000 ? `${decimal.format(metric.value / 1000)} s` : `${integer.format(metric.value)} ms`
  return integer.format(metric.value)
}

function UsageTab() {
  const [days, setDays] = useState(7)
  const [metrics, setMetrics] = useState<MetricValue[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setMetrics(null)
    setError(null)
    api.admin.metrics(days).then(setMetrics, e => {
      setError(message(e, 'Não foi possível carregar as métricas.'))
      setMetrics([])
    })
  }, [days])

  return (
    <section>
      <div className="toolbar" role="group" aria-label="Período">
        {[1, 7, 30].map(d => (
          <button key={d} type="button" className={`button small${d === days ? ' primary' : ' ghost'}`} onClick={() => setDays(d)}>
            {d === 1 ? 'Últimas 24 h' : `Últimos ${d} dias`}
          </button>
        ))}
      </div>
      {error && <p className="error-text">{error}</p>}
      {metrics === null && <p className="muted">Carregando…</p>}
      {metrics && metrics.length > 0 && (
        <ul className="admin-metrics">
          {metrics.map(metric => (
            <li key={metric.id} className={`admin-metric${metric.id === 'errors' && metric.value > 0 ? ' admin-metric-bad' : ''}`}>
              <span className="admin-metric-value">{formatMetric(metric)}</span>
              <span className="admin-metric-label">{metric.label}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted admin-hint">
        Do CloudWatch, só deste app: a função da API e a tabela do DynamoDB. Pedidos sem login são barrados antes e não entram na conta. O uso por
        pessoa está na aba Usuários.
      </p>
    </section>
  )
}

function CostsTab() {
  const [report, setReport] = useState<CostReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback((refresh: boolean) => {
    setLoading(true)
    setError(null)
    api.admin
      .costs(refresh)
      .then(setReport, e => setError(message(e, 'Não foi possível carregar os custos.')))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => load(false), [load])

  const months = report ? [...report.months].reverse() : []

  return (
    <section>
      {error && <p className="error-text">{error}</p>}
      {loading && !report && <p className="muted">Carregando…</p>}
      {months.map(month => {
        const top = month.services[0]?.amount ?? 0
        return (
          <div key={month.month} className="admin-cost-month">
            <div className="admin-cost-head">
              <h2 className="section-title">
                {monthName(month.month)}
                {month.estimated && <span className="part-hint"> · até agora</span>}
              </h2>
              <span className="admin-cost-total">{money(month.total, month.currency)}</span>
            </div>
            {month.services.length === 0 ? (
              <p className="muted">Nenhum custo.</p>
            ) : (
              <ul className="admin-costs">
                {month.services.map(service => (
                  <li key={service.service} className="admin-cost">
                    <span className="admin-cost-name">{service.service}</span>
                    <span className="admin-cost-bar" aria-hidden="true">
                      <span style={{ width: `${top > 0 ? Math.max(2, (service.amount / top) * 100) : 0}%` }} />
                    </span>
                    <span className="admin-cost-amount">{money(service.amount, month.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
      {report && (
        <div className="admin-cost-foot">
          <p className="muted admin-hint">
            Custos da conta AWS inteira, não só deste app, por serviço (Cost Explorer). Atualizado em {dateTime(report.fetchedAt)}; a AWS fecha os
            números com algumas horas de atraso. Cada consulta ao Cost Explorer custa US$ 0,01, por isso o resultado fica guardado por 6 horas.
          </p>
          <button type="button" className="button small" disabled={loading} onClick={() => load(true)}>
            {loading ? 'Atualizando…' : 'Atualizar agora'}
          </button>
        </div>
      )}
    </section>
  )
}

export function AdminPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.some(t => t.id === params.get('aba')) ? (params.get('aba') as Tab) : 'usuarios'

  return (
    <div className="page admin-page">
      <header className="page-header">
        <h1 className="display">Configurações</h1>
        <p className="lead">Só o administrador vê esta página: quem usa o site, que módulos cada um tem liberados, quanto o site é usado e quanto custa.</p>
      </header>
      <nav className="part-tabs" aria-label="Seções">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            className={`part-tab${t.id === tab ? ' active' : ''}`}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => setParams(t.id === 'usuarios' ? {} : { aba: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <div className="part">
        {tab === 'usuarios' && <UsersTab />}
        {tab === 'uso' && <UsageTab />}
        {tab === 'custos' && <CostsTab />}
      </div>
    </div>
  )
}
