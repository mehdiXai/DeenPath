import { Bookmark, FolderOpen, History, UserRound } from 'lucide-react'

export const ACCOUNT_LINKS = [
  { to: '/favorites', key: 'nav.favorites', icon: Bookmark },
  { to: '/collections', key: 'nav.collections', icon: FolderOpen },
  { to: '/history', key: 'nav.history', icon: History },
  { to: '/profile', key: 'nav.profile', icon: UserRound },
]

/** Only same-site paths are accepted as a post-login destination (no open redirects). */
export const safeFrom = (from: unknown) =>
  typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'
