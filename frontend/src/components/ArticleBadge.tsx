import type { Article } from '../content'

export function ArticleBadge({ article }: { article: Article }) {
  return <span className={`article article-${article}`}>{article}</span>
}

export function ArticleLegend() {
  return (
    <div className="article-legend">
      <span>Cor do artigo nos substantivos:</span>
      <span>
        <ArticleBadge article="der" /> masculino
      </span>
      <span>
        <ArticleBadge article="die" /> feminino e plural
      </span>
      <span>
        <ArticleBadge article="das" /> neutro
      </span>
    </div>
  )
}
