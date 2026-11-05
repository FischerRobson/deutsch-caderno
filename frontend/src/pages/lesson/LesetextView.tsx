import { useEffect, useState } from 'react'
import { SpeakButton } from '../../components/SpeakButton'
import type { Lesson, Note, Sentence } from '../../content'

type Segment = { text: string; note?: Note; key: string }

function segments(sentence: Sentence): Segment[] {
  const placed: { start: number; end: number; note: Note }[] = []
  for (const note of sentence.notes) {
    let start = -1
    for (let n = 0; n < (note.occurrence ?? 1); n++) start = sentence.de.indexOf(note.anchor, start + 1)
    if (start === -1) continue
    const end = start + note.anchor.length
    if (placed.some(p => start < p.end && end > p.start)) continue
    placed.push({ start, end, note })
  }
  placed.sort((a, b) => a.start - b.start)
  const result: Segment[] = []
  let cursor = 0
  placed.forEach((p, index) => {
    if (p.start > cursor) result.push({ text: sentence.de.slice(cursor, p.start), key: `t${index}` })
    result.push({ text: sentence.de.slice(p.start, p.end), note: p.note, key: `n${index}` })
    cursor = p.end
  })
  if (cursor < sentence.de.length) result.push({ text: sentence.de.slice(cursor), key: 'end' })
  return result
}

const canHover = () => window.matchMedia('(hover: hover)').matches

function SentenceText({ sentence, open, setOpen }: { sentence: Sentence; open: string | null; setOpen: (key: string | null) => void }) {
  return (
    <>
      {segments(sentence).map(segment => {
        if (!segment.note) return <span key={segment.key}>{segment.text}</span>
        const key = `${sentence.id}:${segment.key}`
        const isOpen = open === key
        return (
          <span key={segment.key} className="note-anchor">
            <button
              type="button"
              className={`note-word${isOpen ? ' open' : ''}`}
              aria-expanded={isOpen}
              onMouseEnter={() => canHover() && setOpen(key)}
              onMouseLeave={() => canHover() && setOpen(null)}
              onClick={event => {
                event.stopPropagation()
                setOpen(isOpen ? null : key)
              }}
            >
              {segment.text}
            </button>
            {isOpen && (
              <span className="note-pop" role="tooltip" onClick={event => event.stopPropagation()}>
                <span className="note-term">
                  {segment.note.term} <SpeakButton text={segment.note.term.replace(/\?$/, '')} small />
                </span>
                <span className="note-text">{segment.note.text}</span>
              </span>
            )}
          </span>
        )
      })}
    </>
  )
}

export function LesetextView({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState<string | null>(null)
  const [translated, setTranslated] = useState<Set<string>>(new Set())
  const allShown = lesson.lesetext.blocks.every(b => translated.has(b.id))

  useEffect(() => {
    const close = () => setOpen(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const toggle = (id: string) =>
    setTranslated(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="lesetext">
      <p className="intro">{lesson.lesetext.intro}</p>
      <div className="toolbar">
        <button type="button" className="button ghost" onClick={() => setTranslated(allShown ? new Set() : new Set(lesson.lesetext.blocks.map(b => b.id)))}>
          {allShown ? 'Esconder tradução' : 'Mostrar toda a tradução'}
        </button>
      </div>

      {lesson.lesetext.blocks.map(block => {
        const shown = translated.has(block.id)
        const fullText = block.sentences.map(s => s.de).join(' ')
        return (
          <article key={block.id} className="text-block">
            {block.heading && <h3 className="block-heading">{block.heading}</h3>}
            <div className="text-block-actions">
              <SpeakButton text={fullText} label="Ouvir o trecho" />
              <button type="button" className="button small ghost" onClick={() => toggle(block.id)} aria-pressed={shown}>
                {shown ? 'Esconder tradução' : 'Tradução'}
              </button>
            </div>
            {shown ? (
              <ol className="pairs">
                {block.sentences.map(sentence => (
                  <li key={sentence.id} className="pair">
                    <p className="de">
                      {sentence.speaker && <span className="speaker">{sentence.speaker}</span>}
                      <SentenceText sentence={sentence} open={open} setOpen={setOpen} />
                      <SpeakButton text={sentence.de} small />
                    </p>
                    <p className="pt">{sentence.pt}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="de flow">
                {block.sentences.map(sentence => (
                  <span key={sentence.id} className="sentence">
                    {sentence.speaker && <span className="speaker">{sentence.speaker}</span>}
                    <SentenceText sentence={sentence} open={open} setOpen={setOpen} />{' '}
                  </span>
                ))}
              </p>
            )}
          </article>
        )
      })}
    </div>
  )
}
