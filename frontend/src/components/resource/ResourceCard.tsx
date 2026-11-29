import type { Resource } from '../../types/resource'
import type { Match } from '../../types/search'
import DuaCard from './DuaCard'
import HadithCard from './HadithCard'
import QuranCard from './QuranCard'

export default function ResourceCard({ resource, showDetailsLink, match }: { resource: Resource; showDetailsLink?: boolean; match?: Match }) {
  switch (resource.type) {
    case 'quran':
      return <QuranCard resource={resource} showDetailsLink={showDetailsLink} match={match} />
    case 'dua':
      return <DuaCard resource={resource} showDetailsLink={showDetailsLink} match={match} />
    case 'hadith':
      return <HadithCard resource={resource} showDetailsLink={showDetailsLink} match={match} />
  }
}
