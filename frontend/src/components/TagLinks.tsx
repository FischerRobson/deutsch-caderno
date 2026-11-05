import { Link } from 'react-router'
import { tagTarget } from '../content'

export function TagLinks({ tags }: { tags: string[] }) {
  const targets = [...new Set(tags)].map(tagTarget).filter(t => t !== undefined)
  if (!targets.length) return null
  return (
    <span className="tag-links">
      Revisar:
      {targets.map(target => (
        <Link key={target.label} to={target.href} className="tag-link">
          {target.label}
        </Link>
      ))}
    </span>
  )
}
