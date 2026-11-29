import { SearchX, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export default function EmptyState({
  title,
  text,
  icon: Icon = SearchX,
  action,
}: {
  title: string
  text?: string
  icon?: LucideIcon
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/20 bg-surface/60 px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-primary/8 text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {text && <p className="max-w-md text-muted">{text}</p>}
      {action}
    </div>
  )
}
