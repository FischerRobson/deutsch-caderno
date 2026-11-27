import { Link } from 'react-router'
import { Rich } from '../../components/Rich'
import { SpeakButton } from '../../components/SpeakButton'
import { PERSONS, type ConjugationTable, type Lesson, type VerbKind } from '../../content'
import { plainText } from '../../lib/practice'

const KIND_LABEL: Record<VerbKind, string> = {
  regular: 'regular',
  irregular: 'irregular',
  auxiliary: 'auxiliar',
  modal: 'modal',
  separable: 'separável',
  reflexive: 'reflexivo',
}

function VerbCard({ verb }: { verb: ConjugationTable }) {
  return (
    <section id={verb.id} className="verb-card anchor-target">
      <header className="verb-header">
        <h3 className="verb-infinitive de">
          {verb.infinitive} <SpeakButton text={verb.infinitive} small />
        </h3>
        <span className="verb-pt">{verb.pt}</span>
        <span className={`verb-kind verb-kind-${verb.kind}`}>{KIND_LABEL[verb.kind]}</span>
      </header>
      {(verb.participle || verb.auxiliary) && (
        <p className="verb-meta">
          {verb.participle && (
            <>
              Partizip II: <strong className="de">{verb.participle}</strong>
            </>
          )}
          {verb.participle && verb.auxiliary && ' · '}
          {verb.auxiliary && (
            <>
              Perfekt com <strong className="de">{verb.auxiliary}</strong>
            </>
          )}
        </p>
      )}
      <div className="table-wrap">
        <table className="grammar-table verb-table">
          <thead>
            <tr>
              <th>Pessoa</th>
              {verb.tenses.map(tense => (
                <th key={tense.id}>{tense.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERSONS.map((person, index) => (
              <tr key={person}>
                <td className="cell-key de">{person}</td>
                {verb.tenses.map(tense => {
                  const form = tense.forms[index] ?? ''
                  return (
                    <td key={tense.id} className="de">
                      {form ? <Rich text={form} /> : <span className="muted">—</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {verb.note && (
        <div className="callout callout-tip">
          <p>
            <Rich text={verb.note} />
          </p>
        </div>
      )}
      {verb.examples && verb.examples.length > 0 && (
        <ul className="verb-examples">
          {verb.examples.map(example => (
            <li key={example.de}>
              <span className="de">{example.de}</span> <SpeakButton text={plainText(example.de)} small />
              {example.pt && <span className="verb-example-pt">{example.pt}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function KonjugationView({ lesson }: { lesson: Lesson }) {
  const verbs = lesson.verbs
  if (!verbs?.tables.length) return <p className="muted">Esta lição ainda não tem tabelas de conjugação.</p>
  return (
    <div className="konjugation">
      {verbs.intro && (
        <p className="intro">
          <Rich text={verbs.intro} />
        </p>
      )}
      <nav className="verb-index" aria-label="Verbos da lição">
        {verbs.tables.map(verb => (
          <Link key={verb.id} to={{ hash: verb.id }} className="chip de">
            {verb.infinitive}
          </Link>
        ))}
      </nav>
      {verbs.tables.map(verb => (
        <VerbCard key={verb.id} verb={verb} />
      ))}
    </div>
  )
}
