import { forwardRef, type InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }

const FormField = forwardRef<HTMLInputElement, Props>(({ label, error, id, ...props }, ref) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-sm font-medium text-ink">
      {label}
    </label>
    <input
      ref={ref}
      id={id}
      aria-invalid={!!error}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-ink focus:outline-none focus:ring-4 ${
        error ? 'border-red-300 focus:ring-red-100' : 'border-primary/15 focus:border-primary/50 focus:ring-primary/10'
      }`}
      {...props}
    />
    {error && (
      <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
        {error}
      </p>
    )}
  </div>
))
FormField.displayName = 'FormField'
export default FormField
