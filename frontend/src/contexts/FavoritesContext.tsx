import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import * as account from '../services/account'
import type { ResourceType } from '../types/resource'
import { errorCode } from '../utils/errors'
import { useAuth } from './AuthContext'

type Key = `${ResourceType}:${string}`
const keyOf = (type: ResourceType, id: string): Key => `${type}:${id}`

interface FavoritesState {
  /** favorite id if saved, otherwise undefined */
  favoriteId: (type: ResourceType, id: string) => number | undefined
  /** returns the new state (true = saved) */
  toggle: (type: ResourceType, id: string) => Promise<boolean>
  refresh: () => Promise<void>
}

const FavoritesContext = createContext<FavoritesState | null>(null)

/** Knows which resources the signed-in user saved, so every card can show the right state. */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  // Keyed by owner: after logout (or a different login) the previous user's favorites are never shown.
  const [owned, setOwned] = useState<{ userId: number; map: Map<Key, number> } | null>(null)
  const map = useMemo(() => (owned && user && owned.userId === user.id ? owned.map : new Map<Key, number>()), [owned, user])
  const setMap = useCallback(
    (update: (m: Map<Key, number>) => Map<Key, number>) => user && setOwned((o) => ({ userId: user.id, map: update(o?.userId === user.id ? o.map : new Map()) })),
    [user],
  )

  const load = useCallback(async (userId: number) => {
    const keys = await account.favoriteKeys()
    return { userId, map: new Map(keys.map((k) => [keyOf(k.resource_type, k.external_resource_id), k.id] as const)) }
  }, [])

  const refresh = useCallback(async () => {
    if (user) setOwned(await load(user.id))
  }, [user, load])

  // Load when a user signs in; ignore the response if the user changed meanwhile.
  useEffect(() => {
    if (!user) return
    let active = true
    load(user.id)
      .then((next) => active && setOwned(next))
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [user, load])

  const value = useMemo<FavoritesState>(
    () => ({
      favoriteId: (type, id) => map.get(keyOf(type, id)),
      refresh,
      toggle: async (type, id) => {
        const key = keyOf(type, id)
        const existing = map.get(key)
        if (existing !== undefined) {
          await account.removeFavorite(existing)
          setMap((m) => {
            const next = new Map(m)
            next.delete(key)
            return next
          })
          return false
        }
        try {
          const saved = await account.addFavorite({ resource_type: type, external_resource_id: id })
          setMap((m) => new Map(m).set(key, saved.id))
        } catch (err) {
          if (errorCode(err) !== 'already_favorited') throw err
          await refresh() // saved from another tab: resync
        }
        return true
      },
    }),
    [map, refresh, setMap],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavorites() {
  const ctx = useContext(FavoritesContext)
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider')
  return ctx
}
