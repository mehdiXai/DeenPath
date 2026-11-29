import { Copy } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useToast } from '../../contexts/ToastContext'
import type { Resource } from '../../types/resource'
import { resourceToText } from '../../utils/resource'
import ActionButton from './ActionButton'

export default function CopyButton({ resource }: { resource: Resource }) {
  const { t } = useTranslation()
  const toast = useToast()
  return (
    <ActionButton
      icon={Copy}
      label={t('resource.copy')}
      onClick={async () => {
        await navigator.clipboard?.writeText(resourceToText(resource))
        toast(t('resource.copied'))
      }}
    />
  )
}
