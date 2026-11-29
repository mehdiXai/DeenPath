import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { searchPath } from '../utils/search'

export default function SuggestedSearches({ items, title }: { items?: string[]; title?: string }) {
  const { t } = useTranslation()
  const examples = items ?? (t('search.examples', { returnObjects: true }) as string[])
  return (
    <div className="space-y-3">
      <p className="flex items-center justify-center gap-1.5 text-sm font-medium text-muted">
        <Sparkles className="size-4 text-gold" aria-hidden /> {title ?? t('home.tryExamples')}
      </p>
      <ul className="flex flex-wrap justify-center gap-2">
        {examples.map((example) => (
          <li key={example}>
            <Link
              to={searchPath(example)}
              dir="auto"
              className="inline-block rounded-full border border-primary/15 bg-surface px-3.5 py-1.5 text-sm text-ink/80 transition hover:border-primary/40 hover:text-primary"
            >
              {example}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
