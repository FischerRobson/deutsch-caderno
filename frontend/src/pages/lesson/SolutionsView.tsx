import type { Lesson } from '../../content'

const answerText = (answers: string[][]) => answers.map(slot => slot.join(' / ')).join(', ')

export function SolutionsView({ lesson }: { lesson: Lesson }) {
  return (
    <div className="solutions">
      <div className="solution-grid">
        {lesson.exercises.map(exercise => (
          <section key={exercise.id} className="solution">
            <h3 className="solution-title">
              {exercise.letter}. {exercise.title}
            </h3>
            {exercise.kind === 'open' ? (
              <p className="muted">Resposta pessoal.</p>
            ) : (
              <ol className="solution-list">
                {exercise.items.map(item => (
                  <li key={item.id}>
                    <span className="muted">{item.prompt.replace(/___/g, '…')}</span> → <strong>{answerText(item.answers)}</strong>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>

      <h3 className="section-title">Übersetzung do Lesetext</h3>
      <div className="table-wrap">
        <table className="grammar-table translation-table">
          <thead>
            <tr>
              <th>Deutsch</th>
              <th>Português</th>
            </tr>
          </thead>
          <tbody>
            {lesson.lesetext.blocks.map(block =>
              block.sentences.map(sentence => (
                <tr key={sentence.id}>
                  <td className="de">
                    {sentence.speaker && `${sentence.speaker}: `}
                    {sentence.de}
                  </td>
                  <td>
                    {sentence.speaker && `${sentence.speaker}: `}
                    {sentence.pt}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
