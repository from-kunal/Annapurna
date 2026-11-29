import { useEffect, useState } from 'react'

/**
 * A ticking "now" value, so countdowns ("20 min left") stay honest
 * without refetching the feed.
 */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])

  return now
}
