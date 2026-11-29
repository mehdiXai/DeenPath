export const QUERY_MIN = 2
export const QUERY_MAX = 300
export const searchPath = (q: string) => `/search?q=${encodeURIComponent(q.trim())}`
