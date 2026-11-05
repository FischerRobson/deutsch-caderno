import { Fragment, useState, type KeyboardEvent } from 'react'
import { GAP, type Exercise, type ExerciseItem } from '../content'
import { Feedback } from './Feedback'
import { gradeItem, itemVerdict, slotCount, type ExerciseState, type ItemState } from './model'

type Props = {
  exercise: Exercise
  state: ExerciseState
  onChange: (itemId: string, next: ItemState) => void
}

const empty = (item: ExerciseItem): ItemState => ({ given: Array(slotCount(item)).fill(''), results: null })

function verdictClass(state: ItemState | undefined): string {
  if (!state?.results) return ''
  return ` item-${itemVerdict(state.results)}`
}

function TextItem({ exercise, item, state, onChange }: { exercise: Exercise; item: ExerciseItem; state: ItemState; onChange: Props['onChange'] }) {
  const locked = state.results !== null
  const check = () => {
    if (locked || state.given.every(g => !g.trim())) return
    onChange(item.id, { ...state, results: gradeItem(exercise, item, state.given) })
  }
  const setSlot = (slot: number, value: string) => {
    const given = [...state.given]
    given[slot] = value
    onChange(item.id, { ...state, given })
  }
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      check()
    }
  }
  const digits = item.answers.flat().every(a => /^[\d.]+$/.test(a))
  const input = (slot: number) => (
    <input
      key={slot}
      className="gap-input"
      value={state.given[slot] ?? ''}
      disabled={locked}
      inputMode={digits ? 'numeric' : 'text'}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      lang="de"
      enterKeyHint="done"
      aria-label={`Resposta ${slot + 1}`}
      onChange={event => setSlot(slot, event.target.value)}
      onKeyDown={onKey}
    />
  )

  const parts = item.prompt.split(GAP)
  return (
    <li className={`item${exercise.kind === 'fill' ? ' item-fill' : ''}${verdictClass(state)}`}>
      <div className="item-line">
        {exercise.kind === 'fill' ? (
          <span className="item-prompt de">
            {parts.map((part, index) => (
              <Fragment key={index}>
                {part}
                {index < parts.length - 1 && input(index)}
              </Fragment>
            ))}
          </span>
        ) : (
          <>
            <span className={`item-prompt${digits ? ' de' : ' prompt-number'}`}>{item.prompt}</span>
            {input(0)}
          </>
        )}
        {!locked && (
          <button type="button" className="button small" onClick={check}>
            Verificar
          </button>
        )}
      </div>
      {state.results && <Feedback exercise={exercise} item={item} results={state.results} />}
    </li>
  )
}

function OptionItem({ exercise, item, state, onChange, options }: { exercise: Exercise; item: ExerciseItem; state: ItemState; onChange: Props['onChange']; options: string[] }) {
  const locked = state.results !== null
  const choose = (option: string) => {
    if (locked) return
    onChange(item.id, { given: [option], results: gradeItem(exercise, item, [option]) })
  }
  return (
    <li className={`item${verdictClass(state)}`}>
      <div className="item-line">
        <span className="item-prompt de">{item.prompt}</span>
        <span className="options">
          {options.map(option => (
            <button
              key={option}
              type="button"
              className={`option${state.given[0] === option ? ' chosen' : ''}`}
              disabled={locked}
              onClick={() => choose(option)}
            >
              {option}
            </button>
          ))}
        </span>
      </div>
      {state.results && <Feedback exercise={exercise} item={item} results={state.results} />}
    </li>
  )
}

function MatchExercise({ exercise, state, onChange }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const columns = exercise.columns ?? []
  const used = new Set(exercise.items.map(item => state[item.id]?.given[0]).filter(Boolean))

  const connect = (option: string) => {
    if (!selected) return
    const item = exercise.items.find(i => i.id === selected)!
    onChange(item.id, { given: [option], results: gradeItem(exercise, item, [option]) })
    setSelected(null)
  }

  return (
    <>
      <div className="match">
        <ul className="match-left">
          {exercise.items.map(item => {
            const current = state[item.id]
            const locked = Boolean(current?.results)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`match-cell de${selected === item.id ? ' selected' : ''}${verdictClass(current)}`}
                  disabled={locked}
                  onClick={() => setSelected(selected === item.id ? null : item.id)}
                >
                  {item.prompt}
                  {locked && <span className="match-pair"> = {current!.given[0]}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <ul className="match-right">
          {columns.map(option => (
            <li key={option}>
              <button
                type="button"
                className={`match-cell prompt-number${used.has(option) ? ' used' : ''}`}
                disabled={used.has(option)}
                onClick={() => connect(option)}
              >
                {option}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="hint">{selected ? 'Agora toque no par.' : 'Toque numa palavra e depois no par dela.'}</p>
      <ul className="items">
        {exercise.items
          .filter(item => state[item.id]?.results && itemVerdict(state[item.id].results!) !== 'correct')
          .map(item => (
            <li key={item.id} className="item">
              <Feedback exercise={exercise} item={item} results={state[item.id].results!} />
            </li>
          ))}
      </ul>
    </>
  )
}

function OrderExercise({ exercise, state, onChange }: Props) {
  const positions = exercise.items.map((_, index) => String(index + 1))
  const locked = exercise.items.every(item => state[item.id]?.results)
  const complete = exercise.items.every(item => state[item.id]?.given[0])
  const checkAll = () =>
    exercise.items.forEach(item => {
      const given = state[item.id]?.given ?? ['']
      onChange(item.id, { given, results: gradeItem(exercise, item, given) })
    })
  return (
    <>
      <ul className="items">
        {exercise.items.map(item => {
          const current = state[item.id] ?? empty(item)
          return (
            <li key={item.id} className={`item${verdictClass(current)}`}>
              <div className="item-line">
                <select
                  className="order-select"
                  value={current.given[0]}
                  disabled={locked}
                  aria-label={`Posição de ${item.prompt}`}
                  onChange={event => onChange(item.id, { given: [event.target.value], results: null })}
                >
                  <option value="">–</option>
                  {positions.map(p => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <span className="item-prompt de">{item.prompt}</span>
              </div>
              {current.results && itemVerdict(current.results) !== 'correct' && <Feedback exercise={exercise} item={item} results={current.results} />}
            </li>
          )
        })}
      </ul>
      {!locked && (
        <button type="button" className="button small" disabled={!complete} onClick={checkAll}>
          Verificar ordem
        </button>
      )}
    </>
  )
}

function OpenExercise({ exercise, state, onChange }: Props) {
  return (
    <ul className="items">
      {exercise.items.map(item => {
        const current = state[item.id] ?? empty(item)
        return (
          <li key={item.id} className="item">
            <label className="open-item">
              <span className="item-prompt de">{item.prompt.replace(/___/g, '…')}</span>
              <textarea
                lang="de"
                rows={2}
                value={current.given[0] ?? ''}
                onChange={event => onChange(item.id, { given: [event.target.value], results: null })}
              />
            </label>
          </li>
        )
      })}
      <p className="hint">Resposta pessoal, sem gabarito: não entra na nota.</p>
    </ul>
  )
}

export function ExerciseCard({ exercise, state, onChange }: Props) {
  const done = exercise.items.filter(item => state[item.id]?.results).length
  let body
  if (exercise.kind === 'match') body = <MatchExercise exercise={exercise} state={state} onChange={onChange} />
  else if (exercise.kind === 'order') body = <OrderExercise exercise={exercise} state={state} onChange={onChange} />
  else if (exercise.kind === 'open') body = <OpenExercise exercise={exercise} state={state} onChange={onChange} />
  else
    body = (
      <ul className="items">
        {exercise.items.map(item => {
          const current = state[item.id] ?? empty(item)
          if (exercise.kind === 'truefalse')
            return <OptionItem key={item.id} exercise={exercise} item={item} state={current} onChange={onChange} options={['R', 'F']} />
          if (exercise.kind === 'choice')
            return <OptionItem key={item.id} exercise={exercise} item={item} state={current} onChange={onChange} options={item.options ?? []} />
          return <TextItem key={item.id} exercise={exercise} item={item} state={current} onChange={onChange} />
        })}
      </ul>
    )

  return (
    <section className="exercise" id={exercise.id}>
      <header className="exercise-head">
        <h3>
          {exercise.letter}. {exercise.title}
        </h3>
        <span className="exercise-instruction">{exercise.instruction}</span>
        {exercise.kind !== 'open' && (
          <span className="exercise-count">
            {done}/{exercise.items.length}
          </span>
        )}
      </header>
      <div className="exercise-body">{body}</div>
    </section>
  )
}
