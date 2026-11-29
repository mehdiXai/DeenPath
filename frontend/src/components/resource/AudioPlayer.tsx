import { Pause, Play, Volume2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Compact player for a recitation URL provided by the source. Renders nothing without a URL.
 *  Media icons (play/pause) are intentionally not mirrored in RTL, per platform conventions. */
export default function AudioPlayer({ src, label }: { src: string | null; label?: string }) {
  const { t } = useTranslation()
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState(false)

  if (!src) return null

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (el.paused) void el.play().catch(() => setFailed(true))
    else el.pause()
  }

  return (
    <div className="flex items-center gap-3 rounded-full border border-primary/10 bg-background px-2 py-1.5">
      <button
        type="button"
        onClick={toggle}
        disabled={failed}
        aria-label={playing ? t('resource.audio.pause') : t('resource.audio.play')}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-white transition hover:bg-primary-light disabled:opacity-40"
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted">
        <Volume2 className="size-3.5 shrink-0" aria-hidden />
        {failed ? (
          <span>{t('resource.audio.error')}</span>
        ) : (
          <>
            {label && <span className="truncate">{label}</span>}
            <div className="h-1 min-w-12 flex-1 overflow-hidden rounded-full bg-primary/10" aria-hidden>
              <div className="h-full bg-primary-light transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </>
        )}
      </div>
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setProgress(0)
        }}
        onError={() => setFailed(true)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration) setProgress((el.currentTime / el.duration) * 100)
        }}
      />
    </div>
  )
}
