import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { LockIcon } from '../components/LockIcon'
import { Link, useSearchParams } from 'react-router'
import { api, ApiError, type AnswerRecord, type AttemptSummary } from '../api'
import { useProgression } from '../components/ProgressionContext'
import { SpeakButton } from '../components/SpeakButton'
import { TagLinks } from '../components/TagLinks'
import { GAP, lessons, tags as tagIndex } from '../content'
import { percent } from '../lib/format'
import type { GradeResult } from '../lib/grading'
import {
  allCandidates,
  buildCandidates,
  drawSession,
  focusCandidates,
  gradeTask,
  PRACTICE_SCOPE,
  TASK_KINDS,
  toRecord,
  type Difficulty,
  type Direction,
  type Focus,
  type PracticeSettings,
  type Task,
} from '../lib/practice'
import { PASS_PERCENT } from '../lib/progression'
import { explain, reasonTags } from '../lib/reasons'

const STORAGE_KEY = 'deutsch.practice'
const SIZES = [10, 15, 20]

const DIRECTIONS: { id: string; label: string; value: Direction[] }[] = [
  { id: 'both', label: 'As duas', value: ['de-pt', 'pt-de'] },
  { id: 'de-pt', label: 'Alemão → português', value: ['de-pt'] },
  { id: 'pt-de', label: 'Português → alemão', value: ['pt-de'] },
]

const DIFFICULTIES: { id: Difficulty; label: string; hint: string }[] = [
  { id: 'easy', label: 'Fácil', hint: 'monte a frase com palavras sugeridas e escolha entre opções' },
  { id: 'hard', label: 'Difícil', hint: 'digite tudo' },
]

const VERDICT_LABEL = { correct: 'Certo!', almost: 'Quase!', wrong: 'Errado' } as const

function defaultSettings(lessonParam: string | null): PracticeSettings {
  const base: PracticeSettings = {
    lessonIds: lessons.map(l => l.id),
    difficulty: 'easy',
    directions: ['de-pt', 'pt-de'],
    kinds: TASK_KINDS.map(k => k.id),
    size: 10,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<PracticeSettings> | null
    if (saved) Object.assign(base, saved)
  } catch {
    // ignore broken storage
  }
  const fromUrl = lessonParam?.split(',').filter(id => lessons.some(l => l.id === id))
  if (fromUrl?.length) base.lessonIds = fromUrl
  base.lessonIds = base.lessonIds.filter(id => lessons.some(l => l.id === id))
  if (!base.lessonIds.length) base.lessonIds = lessons.map(l => l.id)
  return base
}

/** `?foco=erros` trains only the mistake list, `?tema=<tag>` only one grammar tag (from Pontos fracos). */
function focusFrom(params: URLSearchParams): Focus | null {
  if (params.get('foco') === 'erros') return { kind: 'mistakes' }
  const tag = params.get('tema')
  return tag ? { kind: 'tag', tag } : null
}

export function focusLabel(focus: Focus): string {
  return focus.kind === 'mistakes' ? 'Só os seus erros do Treino' : `Só o tema: ${tagIndex[focus.tag]?.label ?? focus.tag}`
}

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value])

// ---------- setup ----------

type SetupProps = {
  settings: PracticeSettings
  onChange: (s: PracticeSettings) => void
  onStart: () => void
  focus: Focus | null
  focusCount: number
  onClearFocus: () => void
  /** Lessons already completed: only these can be trained. */
  allowed: string[]
}

function Setup({ settings, onChange, onStart, focus, focusCount, onClearFocus, allowed }: SetupProps) {
  const available = useMemo(() => {
    const all = buildCandidates(lessons, { ...settings, kinds: TASK_KINDS.map(k => k.id) })
    return new Map(TASK_KINDS.map(k => [k.id, all.filter(c => c.kind === k.id).length]))
  }, [settings])
  const total = focus ? focusCount : settings.kinds.reduce((sum, kind) => sum + (available.get(kind) ?? 0), 0)
  const direction = DIRECTIONS.find(d => d.value.join() === settings.directions.join()) ?? DIRECTIONS[0]

  return (
    <div className="practice-setup">
      {focus && (
        <div className="focus-banner">
          <span>
            <strong>{focusLabel(focus)}</strong>
            <span className="muted"> · todas as lições, as duas direções e todos os tipos</span>
          </span>
          <button type="button" className="button small ghost" onClick={onClearFocus}>
            Treinar tudo
          </button>
        </div>
      )}

      {!focus && (
      <>
      <fieldset className="setup-group">
        <legend>Lições</legend>
        <div className="chips">
          {lessons.map(lesson =>
            allowed.includes(lesson.id) ? (
              <button
                key={lesson.id}
                type="button"
                className={`chip${settings.lessonIds.includes(lesson.id) ? ' active' : ''}`}
                aria-pressed={settings.lessonIds.includes(lesson.id)}
                onClick={() => onChange({ ...settings, lessonIds: toggle(settings.lessonIds, lesson.id) })}
              >
                {lesson.number} · {lesson.title}
              </button>
            ) : (
              <button key={lesson.id} type="button" className="chip locked" disabled title={`Conclua a lição ${lesson.number} com ${PASS_PERCENT}% para treinar`}>
                <LockIcon /> {lesson.number} · {lesson.title}
              </button>
            ),
          )}
        </div>
      </fieldset>

      </>
      )}

      <fieldset className="setup-group">
        <legend>Nível</legend>
        <div className="level-options">
          {DIFFICULTIES.map(d => (
            <button
              key={d.id}
              type="button"
              className={`level-option${settings.difficulty === d.id ? ' active' : ''}`}
              aria-pressed={settings.difficulty === d.id}
              onClick={() => onChange({ ...settings, difficulty: d.id })}
            >
              <span className="level-label">{d.label}</span>
              <span className="level-hint">{d.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {!focus && (
      <>
      <fieldset className="setup-group">
        <legend>Direção da tradução</legend>
        <div className="chips">
          {DIRECTIONS.map(d => (
            <button
              key={d.id}
              type="button"
              className={`chip${direction.id === d.id ? ' active' : ''}`}
              aria-pressed={direction.id === d.id}
              onClick={() => onChange({ ...settings, directions: d.value })}
            >
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="setup-group">
        <legend>Tipos de exercício</legend>
        <div className="kind-options">
          {TASK_KINDS.map(kind => {
            const count = available.get(kind.id) ?? 0
            const on = settings.kinds.includes(kind.id)
            return (
              <label key={kind.id} className={`kind-option${count === 0 ? ' disabled' : ''}`}>
                <input type="checkbox" checked={on && count > 0} disabled={count === 0} onChange={() => onChange({ ...settings, kinds: toggle(settings.kinds, kind.id) })} />
                <span className="kind-label">{kind.label}</span>
                <span className="kind-hint">{count === 0 ? 'sem conteúdo nas lições escolhidas' : `${kind.hint} · ${count}`}</span>
              </label>
            )
          })}
        </div>
      </fieldset>
      </>
      )}

      <fieldset className="setup-group">
        <legend>Tamanho</legend>
        <div className="chips">
          {SIZES.map(size => (
            <button key={size} type="button" className={`chip${settings.size === size ? ' active' : ''}`} aria-pressed={settings.size === size} onClick={() => onChange({ ...settings, size })}>
              {size} exercícios
            </button>
          ))}
        </div>
      </fieldset>

      <div className="setup-start">
        <button type="button" className="button primary big" disabled={total === 0} onClick={onStart}>
          Começar
        </button>
        <span className="muted">
          {total > 0
            ? `${total} exercícios possíveis`
            : focus?.kind === 'mistakes'
              ? 'Nenhum erro do Treino na lista. Muito bem!'
              : focus
                ? 'Nenhum exercício do Treino sobre este tema.'
                : 'Escolha ao menos uma lição e um tipo com conteúdo.'}
        </span>
      </div>
    </div>
  )
}

// ---------- one task ----------

function Prompt({ task }: { task: Task }) {
  const german = task.promptLang === 'de'
  const parts = task.prompt.split(GAP)
  return (
    <div className="task-prompt-wrap">
      <p className={`task-prompt${german ? ' de' : ''}`} lang={german ? 'de' : 'pt-BR'}>
        {parts.map((part, index) => (
          <Fragment key={index}>
            {part}
            {index < parts.length - 1 && <span className="task-gap" aria-label="lacuna" />}
          </Fragment>
        ))}
        {german && task.kind === 'translate' && task.audio && (
          <>
            {' '}
            <SpeakButton text={task.audio} small />
          </>
        )}
      </p>
      {task.hint && <p className="task-hint">{task.hint}</p>}
    </div>
  )
}

type AnswerProps = { task: Task; value: string; onChange: (value: string) => void; locked: boolean; onSubmit: () => void }

function TilesAnswer({ task, onChange, locked }: AnswerProps) {
  const [picked, setPicked] = useState<number[]>([])
  const choices = task.choices ?? []
  const update = (next: number[]) => {
    setPicked(next)
    onChange(next.map(i => choices[i]).join(' '))
  }
  return (
    <div className="tiles">
      <div className="tiles-answer" aria-label="Sua resposta">
        {picked.length === 0 && <span className="tiles-placeholder">Toque nas palavras abaixo</span>}
        {picked.map(i => (
          <button key={i} type="button" className="tile" disabled={locked} onClick={() => update(picked.filter(p => p !== i))}>
            {choices[i]}
          </button>
        ))}
      </div>
      <div className="tiles-bank" lang={task.answerLang === 'de' ? 'de' : 'pt-BR'}>
        {choices.map((word, i) => (
          <button key={i} type="button" className={`tile${picked.includes(i) ? ' used' : ''}`} disabled={locked || picked.includes(i)} onClick={() => update([...picked, i])}>
            {word}
          </button>
        ))}
      </div>
    </div>
  )
}

function OptionsAnswer({ task, value, onChange, locked }: AnswerProps) {
  return (
    <div className="practice-options" role="radiogroup">
      {(task.choices ?? []).map((option, index) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          className={`practice-option${value === option ? ' active' : ''}${task.answerLang === 'de' ? ' de' : ''}`}
          disabled={locked}
          onClick={() => onChange(option)}
        >
          <span className="option-key">{index + 1}</span>
          {option}
        </button>
      ))}
    </div>
  )
}

function TypeAnswer({ task, value, onChange, locked }: AnswerProps) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => ref.current?.focus(), [task.id])
  const german = task.answerLang === 'de'
  return (
    <textarea
      ref={ref}
      className="type-answer"
      rows={task.kind === 'translate' ? 3 : 1}
      value={value}
      readOnly={locked}
      lang={german ? 'de' : 'pt-BR'}
      autoCapitalize="sentences"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="go"
      placeholder={german ? 'Escreva em alemão' : 'Escreva em português'}
      onChange={event => onChange(event.target.value)}
    />
  )
}

function TaskFeedback({ task, result }: { task: Task; result: GradeResult }) {
  const lesson = lessons.find(l => l.id === task.lessonId)
  const messages = [...new Set(result.reasons.map(reason => explain(reason, result)))]
  const germanAnswer = task.answerLang === 'de'
  // The audio line is only useful when it says more than the answer itself (gap, article, Portuguese answer).
  const showAudio = task.audio && task.audio !== task.accepted[0]
  return (
    <div className={`practice-feedback feedback-${result.verdict}`} role="status">
      <span className="feedback-verdict">{VERDICT_LABEL[result.verdict]}</span>
      {result.verdict !== 'correct' && (
        <span className="feedback-expected">
          Resposta: <strong className={germanAnswer ? 'de' : undefined}>{task.accepted[0]}</strong>
          {germanAnswer && !showAudio && (
            <>
              {' '}
              <SpeakButton text={task.accepted[0]} small />
            </>
          )}
        </span>
      )}
      {messages.map(message => (
        <span key={message} className="feedback-reason">
          {message}
        </span>
      ))}
      {showAudio && (
        <span className="feedback-audio">
          <span className="de">{task.audio}</span> <SpeakButton text={task.audio!} small />
        </span>
      )}
      {result.verdict !== 'correct' && task.ref && lesson && (
        <Link to={`/lessons/${lesson.number}/lesetext`} className="feedback-ref ref-link">
          Ver no Lesetext
        </Link>
      )}
      {result.verdict !== 'correct' && <TagLinks tags={[...reasonTags(result.reasons), ...task.tags]} />}
    </div>
  )
}

// ---------- session ----------

type Step = { task: Task; retry: boolean }

type Answered = { task: Task; record: AnswerRecord }

function Session({ steps: initial, onFinish, onQuit }: { steps: Step[]; onFinish: (answered: Answered[], startedAt: string) => void; onQuit: () => void }) {
  const [steps, setSteps] = useState(initial)
  const [index, setIndex] = useState(0)
  const [value, setValue] = useState('')
  const [result, setResult] = useState<GradeResult | null>(null)
  const [answered, setAnswered] = useState<Answered[]>([])
  const [startedAt] = useState(() => new Date().toISOString())
  const step = steps[index]
  const task = step.task

  const check = () => {
    if (result) {
      if (index + 1 >= steps.length) onFinish(answered, startedAt)
      else {
        setIndex(index + 1)
        setValue('')
        setResult(null)
      }
      return
    }
    if (!value.trim()) return
    const graded = gradeTask(task, value)
    setResult(graded)
    // Only the first answer counts; a wrong item comes back once at the end, like in Duolingo.
    if (!step.retry) {
      setAnswered(list => [...list, { task, record: toRecord(task, value, graded) }])
      if (graded.verdict === 'wrong') setSteps(list => [...list, { task, retry: true }])
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        check()
        return
      }
      if (!typing && !result && task.input === 'options' && /^[1-9]$/.test(event.key)) {
        const option = task.choices?.[Number(event.key) - 1]
        if (option) setValue(option)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const answerProps: AnswerProps = { task, value, onChange: setValue, locked: result !== null, onSubmit: check }
  const progress = (index + (result ? 1 : 0)) / steps.length

  return (
    <div className="practice-session">
      <div className="session-top">
        <button type="button" className="session-quit" aria-label="Sair do treino" onClick={onQuit}>
          ×
        </button>
        <div className="session-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index + (result ? 1 : 0)}>
          <span style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="session-count">
          {index + 1}/{steps.length}
        </span>
      </div>

      <section className="task-card" key={`${task.id}-${index}`}>
        <p className="task-instruction">
          {step.retry && <span className="retry-badge">De novo</span>}
          {task.instruction}
        </p>
        <Prompt task={task} />
        {task.input === 'tiles' && <TilesAnswer {...answerProps} />}
        {task.input === 'options' && <OptionsAnswer {...answerProps} />}
        {task.input === 'type' && <TypeAnswer {...answerProps} />}
      </section>

      <div className={`session-bar${result ? ` session-bar-${result.verdict}` : ''}`}>
        {result && <TaskFeedback task={task} result={result} />}
        <button type="button" className="button primary big" disabled={!result && !value.trim()} onClick={check}>
          {result ? 'Continuar' : 'Verificar'}
        </button>
      </div>
    </div>
  )
}

// ---------- summary ----------

function Summary({ answered, saved, error, onAgain, onSetup }: { answered: Answered[]; saved: AttemptSummary | null; error: string | null; onAgain: () => void; onSetup: () => void }) {
  const records = answered.map(a => a.record)
  const score = records.length ? (records.reduce((s, r) => s + r.score, 0) / records.length) * 100 : 0
  const count = (verdict: string) => records.filter(r => r.verdict === verdict).length
  const missed = answered.filter(a => a.record.verdict !== 'correct')
  return (
    <div className="practice-summary">
      <p className="summary-score">{percent(score)}</p>
      <p className="summary-counts">
        {count('correct')} certos · {count('almost')} quase · {count('wrong')} errados
      </p>
      {saved && <p className="muted">Sessão salva no progresso.</p>}
      {error && <p className="error-text">{error}</p>}
      {missed.length > 0 && (
        <section>
          <h2 className="section-title">Para revisar</h2>
          <ul className="summary-missed">
            {missed.map(({ task, record }) => (
              <li key={record.itemId}>
                <span className="missed-prompt">
                  {task.instruction}: <span className={task.promptLang === 'de' ? 'de' : undefined}>{task.prompt.replace(GAP, '___')}</span>
                </span>
                <span className="missed-given">{record.given[0] || '—'}</span>
                <span className="missed-expected">{record.expected[0]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="setup-start">
        <button type="button" className="button primary big" onClick={onAgain}>
          Treinar de novo
        </button>
        <button type="button" className="button" onClick={onSetup}>
          Mudar configurações
        </button>
      </div>
    </div>
  )
}

// ---------- page ----------

type Phase = { name: 'setup' } | { name: 'run'; steps: Step[]; key: number } | { name: 'done'; answered: Answered[] }

export function PracticePage() {
  const [params, setParams] = useSearchParams()
  const focus = useMemo(() => focusFrom(params), [params])
  const [mistakesVersion, setMistakesVersion] = useState(0)
  const [stored, setSettings] = useState(() => defaultSettings(params.get('lessons')))
  const { progression, loaded } = useProgression()
  const allowed = progression.completed
  const allowedLessons = useMemo(() => lessons.filter(l => allowed.includes(l.id)), [allowed])
  // Only completed lessons count; with none of the chosen ones completed, all completed lessons are used.
  const settings = useMemo(() => {
    const chosen = stored.lessonIds.filter(id => allowed.includes(id))
    return { ...stored, lessonIds: chosen.length ? chosen : allowed }
  }, [stored, allowed])
  const [phase, setPhase] = useState<Phase>({ name: 'setup' })
  const [saved, setSaved] = useState<AttemptSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const mistakes = useRef(new Map<string, number>())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  }, [stored])

  useEffect(() => {
    api.mistakes().then(
      list => {
        mistakes.current = new Map(list.map(m => [m.itemId, m.count]))
        setMistakesVersion(v => v + 1)
      },
      () => undefined,
    )
  }, [])

  const focusCount = useMemo(
    () => (focus ? focusCandidates(allCandidates(allowedLessons, settings.difficulty), focus, mistakes.current).length : 0),
    // mistakesVersion: the mistake list lives in a ref and changes after loading and after each session.
    [focus, settings.difficulty, mistakesVersion, allowedLessons],
  )

  const start = () => {
    const candidates = focus ? focusCandidates(allCandidates(allowedLessons, settings.difficulty), focus, mistakes.current) : buildCandidates(allowedLessons, settings)
    const drawn = drawSession(candidates, settings.size, mistakes.current, Math.random)
    if (!drawn.length) return
    setSaved(null)
    setError(null)
    setPhase({ name: 'run', steps: drawn.map(c => ({ task: c.build(Math.random), retry: false })), key: Date.now() })
  }

  const finish = async (answered: Answered[], startedAt: string) => {
    setPhase({ name: 'done', answered })
    const records = answered.map(a => a.record)
    if (!records.length) return
    // Same rule as the API: a wrong answer adds to the mistake list, a correct one takes the item off it.
    for (const r of records) {
      if (r.verdict === 'wrong') mistakes.current.set(r.itemId, (mistakes.current.get(r.itemId) ?? 0) + 1)
      else if (r.verdict === 'correct') mistakes.current.delete(r.itemId)
    }
    setMistakesVersion(v => v + 1)
    try {
      const level = DIFFICULTIES.find(d => d.id === settings.difficulty)?.label ?? ''
      const title = focus ? `Treino · ${level} · ${focus.kind === 'mistakes' ? 'erros' : (tagIndex[focus.tag]?.label ?? focus.tag)}` : `Treino · ${level}`
      setSaved(await api.saveAttempt({ scope: PRACTICE_SCOPE, title: title.slice(0, 120), startedAt, finishedAt: new Date().toISOString(), answers: records }))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar a sessão.')
    }
  }

  return (
    <div className="page practice-page">
      {phase.name === 'setup' && (
        <header className="page-header">
          <h1 className="display">Treino</h1>
          <p className="lead">
            Frases e palavras das lições para traduzir e completar. O sorteio puxa mais o que você já errou.
          </p>
        </header>
      )}
      {phase.name === 'setup' && !loaded && <p className="muted">Carregando…</p>}
      {phase.name === 'setup' && loaded && allowed.length === 0 && (
        <div className="focus-banner">
          <span>
            <LockIcon /> O Treino usa as lições que você já concluiu. Conclua a lição 1 com pelo menos {PASS_PERCENT}% nos exercícios para
            começar.
          </span>
          <Link to="/lessons/1/uebungen" className="button small primary">
            Ir para a lição 1
          </Link>
        </div>
      )}
      {phase.name === 'setup' && loaded && allowed.length > 0 && (
        <Setup
          settings={settings}
          onChange={setSettings}
          onStart={start}
          focus={focus}
          focusCount={focusCount}
          onClearFocus={() => setParams({})}
          allowed={allowed}
        />
      )}
      {phase.name === 'run' && <Session key={phase.key} steps={phase.steps} onFinish={finish} onQuit={() => setPhase({ name: 'setup' })} />}
      {phase.name === 'done' && <Summary answered={phase.answered} saved={saved} error={error} onAgain={start} onSetup={() => setPhase({ name: 'setup' })} />}
    </div>
  )
}
