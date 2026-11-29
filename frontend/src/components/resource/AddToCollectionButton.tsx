import { FolderPlus, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { addCollectionItem, createCollection, listCollections } from '../../services/account'
import type { Resource } from '../../types/resource'
import type { Collection } from '../../types/user'
import { errorMessage } from '../../utils/errors'
import ActionButton from './ActionButton'

/** Menu to add a resource to one of the user's collections (or a new one). Signed-in users only. */
export default function AddToCollectionButton({ resource }: { resource: Pick<Resource, 'type' | 'id'> }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [collections, setCollections] = useState<Collection[] | null>(null)
  const [name, setName] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) return null

  const toggleMenu = async () => {
    const next = !open
    setOpen(next)
    if (next) {
      try {
        setCollections(await listCollections())
      } catch (err) {
        toast(errorMessage(t, err))
        setOpen(false)
      }
    }
  }

  const addTo = async (c: Collection) => {
    try {
      await addCollectionItem(c.id, { resource_type: resource.type, external_resource_id: resource.id })
      toast(t('collections.added', { name: c.name }))
      setOpen(false)
    } catch (err) {
      toast(errorMessage(t, err))
    }
  }

  const createAndAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    try {
      const c = await createCollection(name.trim())
      setName('')
      await addTo(c)
    } catch (err) {
      toast(errorMessage(t, err))
    }
  }

  return (
    <div ref={ref} className="relative">
      <ActionButton icon={FolderPlus} label={t('collections.addTo')} aria-expanded={open} aria-haspopup="menu" onClick={toggleMenu} />
      {open && (
        <div role="menu" className="absolute bottom-11 end-0 z-20 w-64 rounded-xl border border-primary/15 bg-surface p-2 shadow-lg">
          <p className="px-2 pb-1 pt-1 text-xs font-semibold text-muted">{t('collections.addTo')}</p>
          {collections === null ? (
            <p className="px-2 py-2 text-sm text-muted">{t('states.loading')}</p>
          ) : collections.length === 0 ? (
            <p className="px-2 py-2 text-sm text-muted">{t('collections.none')}</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto">
              {collections.map((c) => (
                <li key={c.id}>
                  <button type="button" role="menuitem" onClick={() => addTo(c)}
                    className="w-full rounded-lg px-2 py-2 text-start text-sm hover:bg-primary/5">
                    <bdi>{c.name}</bdi> <span className="text-muted">({c.item_count})</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={createAndAdd} className="mt-1 flex gap-1 border-t border-primary/10 pt-2">
            <label htmlFor={`new-col-${resource.type}-${resource.id}`} className="sr-only">{t('collections.newName')}</label>
            <input id={`new-col-${resource.type}-${resource.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100}
              placeholder={t('collections.newName')} dir="auto"
              className="min-w-0 flex-1 rounded-lg border border-primary/15 bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            <button type="submit" aria-label={t('collections.create')} className="grid size-8 place-items-center rounded-lg bg-primary text-white">
              <Plus className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
