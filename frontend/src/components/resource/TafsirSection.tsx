import { BookMarked, Info } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAsync } from '../../hooks/useAsync'
import { useLang } from '../../hooks/useLang'
import { getTafsir, listTafsirs } from '../../services/resources'
import type { TafsirInfo } from '../../types/resource'
import { isNotFound } from '../../utils/errors'
import ErrorState from '../ui/ErrorState'
import ExpandableText from '../ui/ExpandableText'

const isArabic = (t: TafsirInfo) => t.language?.toLowerCase().startsWith('arab') ?? false

/** Tafsir for one verse, chosen from the sources UmmahAPI lists. Text is shown exactly as provided. */
export default function TafsirSection({ verseKey }: { verseKey: string }) {
  const { t } = useTranslation()
  const { lang } = useLang()
  const tafsirs = useAsync(listTafsirs, [])
  const [chosen, setChosen] = useState<string | null>(null)

  const options = tafsirs.status === 'success' ? tafsirs.data : []
  // Default: the first tafsir in the reader's language.
  const selected = chosen ?? options.find((o) => isArabic(o) === (lang === 'ar'))?.key ?? options[0]?.key ?? null
  const text = useAsync(() => (selected ? getTafsir(verseKey, selected) : Promise.resolve(null)), [verseKey, selected])

  if (tafsirs.status === 'error') return null // optional section: hide if the list itself is unavailable

  return (
    <section aria-labelledby="tafsir-heading" className="space-y-4 rounded-2xl border border-primary/10 bg-surface p-5 sm:p-6">
      <h2 id="tafsir-heading" className="flex items-center gap-2 text-lg font-semibold text-primary">
        <BookMarked className="size-5" aria-hidden /> {t('detail.tafsirTitle')}
      </h2>
      {options.length > 0 && (
        <div role="radiogroup" aria-label={t('detail.tafsirChoose')} className="flex flex-wrap gap-2">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={o.key === selected}
              onClick={() => setChosen(o.key)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                o.key === selected ? 'border-primary bg-primary text-white' : 'border-primary/15 text-ink/70 hover:border-primary/40'
              }`}
            >
              <span lang={isArabic(o) ? 'ar' : 'en'}>{o.name}</span>
              <span> · {t(`detail.tafsirLanguage.${isArabic(o) ? 'arabic' : 'english'}`)}</span>
            </button>
          ))}
        </div>
      )}

      {(tafsirs.status === 'loading' || text.status === 'loading') && (
        <div aria-busy className="space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-primary/8" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-primary/8" />
        </div>
      )}
      {text.status === 'error' &&
        (isNotFound(text.error) ? (
          <p className="text-sm italic text-muted">{t('detail.tafsirUnavailable')}</p>
        ) : (
          <ErrorState onRetry={text.retry} />
        ))}
      {text.status === 'success' && text.data && (
        <div className="space-y-3">
          {text.data.tafsir.author && <p className="text-sm text-muted">{t('detail.tafsirBy', { author: text.data.tafsir.author })}</p>}
          <ExpandableText length={text.data.text.length} lines={6} threshold={900}>
            <p
              dir={isArabic(text.data.tafsir) ? 'rtl' : 'ltr'}
              lang={isArabic(text.data.tafsir) ? 'ar' : 'en'}
              className={`whitespace-pre-line text-start leading-relaxed text-ink/90 ${isArabic(text.data.tafsir) ? 'text-arabic text-lg leading-loose' : ''}`}
            >
              {text.data.text}
            </p>
          </ExpandableText>
          <p className="flex items-start gap-2 text-xs text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {t('detail.tafsirNote')}
          </p>
        </div>
      )}
    </section>
  )
}
