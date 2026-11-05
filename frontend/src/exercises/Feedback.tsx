import { Link } from 'react-router'
import { TagLinks } from '../components/TagLinks'
import { lessons, sentenceById, type Exercise, type ExerciseItem } from '../content'
import type { GradeResult, Verdict } from '../lib/grading'
import { explain, reasonTags } from '../lib/reasons'
import { itemVerdict } from './model'

const LABEL: Record<Verdict, string> = { correct: 'Certo', almost: 'Quase', wrong: 'Errado' }

function lessonNumberOf(sentenceId: string): number | undefined {
  return lessons.find(lesson => sentenceId.startsWith(`${lesson.id}.`))?.number
}

export function Feedback({ exercise, item, results }: { exercise: Exercise; item: ExerciseItem; results: GradeResult[] }) {
  const verdict = itemVerdict(results)
  const messages = [...new Set(results.flatMap(result => result.reasons.map(reason => explain(reason, result))))]
  const showExpected = verdict !== 'correct'
  const sentence = item.ref ? sentenceById(item.ref) : undefined
  const reasons = results.flatMap(r => r.reasons)
  const linkTags = verdict === 'correct' ? [] : [...reasonTags(reasons), ...(item.tags ?? exercise.tags)]

  return (
    <div className={`feedback feedback-${verdict}`} role="status">
      <span className="feedback-verdict">{LABEL[verdict]}</span>
      {showExpected && (
        <span className="feedback-expected">
          Resposta: <strong>{item.answers.map(slot => slot[0]).join(' · ')}</strong>
        </span>
      )}
      {messages.map(message => (
        <span key={message} className="feedback-reason">
          {message}
        </span>
      ))}
      {verdict !== 'correct' && sentence && (
        <span className="feedback-ref">
          No texto:{' '}
          <Link to={`/lessons/${lessonNumberOf(sentence.id)}/lesetext`} className="ref-link">
            {sentence.de}
          </Link>
        </span>
      )}
      <TagLinks tags={linkTags} />
    </div>
  )
}
