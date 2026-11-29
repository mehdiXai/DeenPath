/** Renders original Arabic text exactly as provided by the source — never modified or translated. */
export default function ArabicText({
  text,
  variant = 'general',
  size = 'lg',
  className = '',
}: {
  text: string
  variant?: 'quran' | 'general'
  size?: 'md' | 'lg' | 'xl'
  className?: string
}) {
  const sizes = { md: 'text-xl leading-loose', lg: 'text-2xl leading-loose', xl: 'text-3xl leading-[2.4]' }
  return (
    <p
      dir="rtl"
      lang="ar"
      className={`${variant === 'quran' ? 'text-quran' : 'text-arabic'} ${sizes[size]} text-start text-ink ${className}`}
    >
      {text}
    </p>
  )
}
