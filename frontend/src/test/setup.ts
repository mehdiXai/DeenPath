import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Unit tests never hit the network: the live resource service is replaced by fixture-backed fakes.
// `searchResources` keeps its real (preview) implementation until Phase 4.
vi.mock('../services/resources', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/resources')>()
  const { resourceMocks } = await import('./resourceMocks')
  return { ...actual, ...resourceMocks() }
})

vi.mock('../services/search', async () => {
  const { searchResponse } = await import('./resourceMocks')
  return { search: vi.fn(async (q: string) => searchResponse(q)) }
})
