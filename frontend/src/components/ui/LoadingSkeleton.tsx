const Bar = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-md bg-primary/8 ${className}`} />
)

export function ResourceCardSkeleton() {
  return (
    <div aria-hidden className="space-y-4 rounded-2xl border border-primary/10 bg-surface p-5 sm:p-6">
      <Bar className="h-5 w-20 rounded-full" />
      <Bar className="ms-auto h-6 w-11/12" />
      <Bar className="ms-auto h-6 w-3/4" />
      <Bar className="h-4 w-full" />
      <Bar className="h-4 w-2/3" />
      <div className="flex gap-2 pt-2">
        <Bar className="size-9 rounded-full" />
        <Bar className="size-9 rounded-full" />
      </div>
    </div>
  )
}

export function CategoryCardSkeleton() {
  return (
    <div aria-hidden className="space-y-3 rounded-2xl border border-primary/10 bg-surface p-5">
      <Bar className="size-10 rounded-xl" />
      <Bar className="h-5 w-1/2" />
      <Bar className="h-4 w-full" />
    </div>
  )
}

export default function LoadingSkeleton({ count = 3, variant = 'resource' }: { count?: number; variant?: 'resource' | 'category' }) {
  const Item = variant === 'resource' ? ResourceCardSkeleton : CategoryCardSkeleton
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Item key={i} />
      ))}
    </>
  )
}
