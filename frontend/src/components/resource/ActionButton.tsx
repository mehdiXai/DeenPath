import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

/** Round icon button with an accessible label and tooltip, used in resource card toolbars. */
export default function ActionButton({
  icon: Icon,
  label,
  active = false,
  ...props
}: { icon: LucideIcon; label: string; active?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 place-items-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-primary ${
        active ? 'border-gold bg-gold/15 text-gold' : 'border-primary/15 text-muted hover:border-primary/40 hover:text-primary'
      }`}
      {...props}
    >
      <Icon className="size-4" aria-hidden fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
