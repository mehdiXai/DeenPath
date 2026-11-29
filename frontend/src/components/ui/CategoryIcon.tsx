import {
  BookOpen, Compass, HandCoins, HandHeart, HandHelping, Heart, HeartHandshake, Hourglass, Moon,
  Plane, ShieldCheck, Sparkles, Sunrise, Sunset, Tag, Undo2, Users, type LucideIcon,
} from 'lucide-react'

// Explicit map (keeps the bundle small; unknown names from the DB fall back to a tag icon).
const ICONS: Record<string, LucideIcon> = {
  BookOpen, Compass, HandCoins, HandHeart, HandHelping, Heart, HeartHandshake, Hourglass, Moon,
  Plane, ShieldCheck, Sparkles, Sunrise, Sunset, Undo2, Users,
}

export default function CategoryIcon({ name, className = 'size-5' }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Tag
  return <Icon className={className} aria-hidden />
}
