import { ArticleBadge, ArticleLegend } from '../../components/ArticleBadge'
import { Rich } from '../../components/Rich'
import { SpeakButton } from '../../components/SpeakButton'
import type { Lesson, VocabEntry } from '../../content'

const spoken = (entry: VocabEntry) => (entry.article ? `${entry.article} ${entry.de}` : entry.de).replace(/\?$/, '').replace(/ \/ /g, ', ')

function NumberCard({ entry }: { entry: VocabEntry }) {
  return (
    <li className="number-card">
      <span className="number-digit">{entry.pt}</span>
      <span className="number-word">
        <span className="de-word">{entry.de}</span>
        {entry.pronunciation && <span className="pron">{entry.pronunciation}</span>}
      </span>
      <SpeakButton text={spoken(entry)} small />
    </li>
  )
}

function WordRow({ entry }: { entry: VocabEntry }) {
  return (
    <li className="word-row">
      <div className="word-de">
        <span className="word-head">
          {entry.article && <ArticleBadge article={entry.article} />}
          <span className="de-word">{entry.de}</span>
          <SpeakButton text={spoken(entry)} small />
        </span>
        {entry.pronunciation && <span className="pron">{entry.pronunciation}</span>}
      </div>
      <div className="word-pt">
        <span>{entry.pt}</span>
        {entry.plural && <span className="plural">pl. die {entry.plural}</span>}
        {entry.examples?.map(example => (
          <span key={example.de} className="example">
            {example.de}
            {example.pt && <> · {example.pt}</>}
          </span>
        ))}
      </div>
    </li>
  )
}

export function VocabularyView({ lesson }: { lesson: Lesson }) {
  return (
    <div className="vocabulary">
      <p className="intro">{lesson.vocabulary.intro}</p>
      {lesson.vocabulary.groups.map(group => (
        <section key={group.id} id={group.id} className="vocab-group anchor-target">
          {group.heading && <h3 className="group-heading">{group.heading}</h3>}
          <h4 className="group-title">
            {group.title} {group.subtitle && <span className="group-sub">{group.subtitle}</span>}
          </h4>
          {group.kind === 'sounds' ? (
            <dl className="sounds">
              {group.sounds.map(sound => (
                <div key={sound.letters} className="sound">
                  <dt>{sound.letters}</dt>
                  <dd>
                    <Rich text={sound.text} />
                  </dd>
                </div>
              ))}
            </dl>
          ) : group.entries.every(e => e.pos === 'number') ? (
            <ul className="number-grid">
              {group.entries.map(entry => (
                <NumberCard key={entry.id} entry={entry} />
              ))}
            </ul>
          ) : (
            <>
              <ul className="word-table">
                {group.entries.map(entry => (
                  <WordRow key={entry.id} entry={entry} />
                ))}
              </ul>
              {group.entries.some(e => e.article) && <ArticleLegend />}
            </>
          )}
        </section>
      ))}
    </div>
  )
}
