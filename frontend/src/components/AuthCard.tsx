import type { ReactNode } from 'react'

export default function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-12 sm:py-16">
      <div className="space-y-2 text-center">
        <img src="/favicon.svg" alt="" className="mx-auto size-12" />
        <h1 className="text-2xl font-bold text-primary">{title}</h1>
        <p className="text-muted">{subtitle}</p>
      </div>
      <div className="rounded-2xl border border-primary/10 bg-surface p-6 shadow-sm sm:p-8">{children}</div>
    </div>
  )
}
