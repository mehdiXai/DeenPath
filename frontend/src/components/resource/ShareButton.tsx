import { Share2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useToast } from '../../contexts/ToastContext'
import type { Resource } from '../../types/resource'
import { resourceUrl } from '../../utils/resource'
import ActionButton from './ActionButton'

/** Uses the native share sheet where available (mobile), otherwise copies the link. */
export default function ShareButton({ resource }: { resource: Resource }) {
  const { t } = useTranslation()
  const toast = useToast()

  const share = async () => {
    const url = resourceUrl(resource)
    if (navigator.share) {
      try {
        await navigator.share({ title: `DeenPath — ${resource.reference ?? ''}`, url })
        return
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return
      }
    }
    await navigator.clipboard?.writeText(url)
    toast(t('resource.linkCopied'))
  }

  return <ActionButton icon={Share2} label={t('resource.share')} onClick={share} />
}
