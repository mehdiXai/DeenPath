import { useLang } from '../../hooks/useLang'
import type { QuranResource } from '../../types/resource'
import type { Match } from '../../types/search'
import { surahLabel } from '../../utils/resource'
import ArabicText from '../ui/ArabicText'
import AudioPlayer from './AudioPlayer'
import ResourceCardShell from './ResourceCardShell'
import TranslationBlock from './TranslationBlock'
import Transliteration from './Transliteration'

export default function QuranCard({ resource: r, showDetailsLink, match }: { resource: QuranResource; showDetailsLink?: boolean; match?: Match }) {
  const { lang } = useLang()
  return (
    <ResourceCardShell
      resource={r}
      showDetailsLink={showDetailsLink}
      match={match}
      meta={
        <span>
          {surahLabel(r, lang)} · <span dir="ltr">{r.verse_key}</span>
        </span>
      }
      footer={
        <span>
          {r.reference}
          {r.surah.name_translation && <span> · {r.surah.name_translation}</span>}
        </span>
      }
    >
      <ArabicText text={r.arabic} variant="quran" size="lg" />
      <Transliteration text={r.transliteration} />
      <TranslationBlock text={r.translation} source={r.translation_source} />
      <AudioPlayer src={r.audio_url} />
    </ResourceCardShell>
  )
}
