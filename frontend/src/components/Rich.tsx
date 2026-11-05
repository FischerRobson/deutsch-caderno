import { Fragment } from 'react'

const TOKEN = /(\*\*[^*]+\*\*|\[\[[^\]]+\]\]|==[^=]+==)/g

export function Rich({ text }: { text: string }) {
  const parts = text.split(TOKEN).filter(Boolean)
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
        if (part.startsWith('[[')) return <span key={index} className="rich-red">{part.slice(2, -2)}</span>
        if (part.startsWith('==')) return <mark key={index} className="rich-mark">{part.slice(2, -2)}</mark>
        return <Fragment key={index}>{part}</Fragment>
      })}
    </>
  )
}
