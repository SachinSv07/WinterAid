const MIN = 60_000
export const minutesAgo = (m: number) => new Date(Date.now() - m * MIN).toISOString()
export const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * MIN).toISOString().slice(0, 10)
export const daysAhead = (d: number) => new Date(Date.now() + d * 24 * 60 * MIN).toISOString().slice(0, 10)
