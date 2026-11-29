import { ArrowRight, BookOpenText, HandHeart, ScrollText, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import type { Resource, ResourceType } from '../../types/resource'
import type { Match } from '../../types/search'
import { resourcePath } from '../../utils/resource'
import CopyButton from './CopyButton'
import AddToCollectionButton from './AddToCollectionButton'
import FavoriteButton from './FavoriteButton'
import ShareButton from './ShareButton'

const BADGE: Record<ResourceType, { icon: typeof BookOpenText; className: string }> = {
  quran: { icon: BookOpenText, className: 'bg-primary text-white' },
  dua: { icon: HandHeart, className: 'bg-gold/20 text-gold-ink' },
  hadith: { icon: ScrollText, className: 'bg-primary-light/12 text-primary-light' },
}

export function TypeBadge({ type }: { type: ResourceType }) {
  const { t } = useTranslation()
  const { icon: Icon, className } = BADGE[type]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>
      <Icon className="size-3.5" aria-hidden />
      {t(`resource.types.${type}`)}
    </span>
  )
}

/** Explains why a search result was suggested (deterministic ranking reasons). */
export function MatchLabel({ match }: { match: Match }) {
  const { t } = useTranslation()
  const reason = match.reasons[0]
  if (!reason) return null
  const terms = match.matched_terms.join(', ')
  return (
    <span
      title={terms ? `${t('match.label')}: ${terms}` : t('match.label')}
      className="inline-flex items-center gap-1 rounded-full bg-gold/12 px-2.5 py-1 text-xs font-medium text-gold-ink"
    >
      <Sparkles className="size-3" aria-hidden />
      <span className="sr-only">{t('match.label')}: </span>
      {t(`match.${reason}`)}
      {terms && (
        <span className="font-normal" dir="ltr">
          · {match.matched_terms[0]}
        </span>
      )}
    </span>
  )
}

/** Shared frame for every resource card: type badge, meta line, body, reference footer and actions. */
export default function ResourceCardShell({
  resource,
  meta,
  children,
  footer,
  match,
  showDetailsLink = true,
}: {
  resource: Resource
  meta?: ReactNode
  children: ReactNode
  footer?: ReactNode
  match?: Match
  showDetailsLink?: boolean
}) {
  const { t } = useTranslation()
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-primary/10 bg-surface p-5 shadow-[0_1px_2px_rgba(23,77,58,0.04)] sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={resource.type} />
          {match && <MatchLabel match={match} />}
        </div>
        {meta && <div className="text-sm text-muted">{meta}</div>}
      </header>
      <div className="space-y-4">{children}</div>
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-primary/10 pt-4">
        <div className="min-w-0 text-sm text-muted">{footer}</div>
        <div className="flex items-center gap-2">
          <CopyButton resource={resource} />
          <ShareButton resource={resource} />
          <FavoriteButton resource={resource} />
          <AddToCollectionButton resource={resource} />
          {showDetailsLink && (
            <Link
              to={resourcePath(resource)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5"
            >
              {t('resource.details')}
              <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />
            </Link>
          )}
        </div>
      </footer>
    </article>
  )
}
