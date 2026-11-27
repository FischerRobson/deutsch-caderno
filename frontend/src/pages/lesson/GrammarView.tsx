import { Rich } from '../../components/Rich'
import type { GrammarBlock, Lesson } from '../../content'

function Block({ block }: { block: GrammarBlock }) {
  if (block.type === 'text')
    return (
      <p>
        <Rich text={block.rich} />
      </p>
    )
  if (block.type === 'callout')
    return (
      <div className={`callout callout-${block.tone}`}>
        {block.paragraphs.map(paragraph => (
          <p key={paragraph}>
            <Rich text={paragraph} />
          </p>
        ))}
      </div>
    )
  return (
    <div className="table-wrap">
      <table className="grammar-table">
        <thead>
          <tr>
            {block.columns.map((column, index) => (
              <th key={index}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className={cellIndex === 0 ? 'cell-key' : block.germanColumns?.includes(cellIndex) ? 'de' : undefined}>
                  <Rich text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function GrammarView({ lesson }: { lesson: Lesson }) {
  return (
    <div className="grammar">
      <p className="intro">
        <Rich text={lesson.grammar.intro} />
      </p>
      {lesson.grammar.sections.map(section => (
        <section key={section.id} id={section.id} className="grammar-section anchor-target">
          <h3 className="section-title">{section.title}</h3>
          {section.blocks.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </section>
      ))}
    </div>
  )
}
