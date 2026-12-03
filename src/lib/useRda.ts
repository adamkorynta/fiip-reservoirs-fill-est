import { useEffect, useState } from 'react'
import { loadRda, type RdaRow } from './rda.ts'

/** RDA rows for the calendar year of `asOf`, loaded only while `enabled` (the RDA tab is open). */
export function useRda(asOf: string, enabled: boolean, reloadTick: number) {
  const [rows, setRows] = useState<RdaRow[]>([])
  const [failed, setFailed] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setLoading(true)
    setError(null)
    loadRda(asOf)
      .then((r) => {
        if (cancelled) return
        setRows(r.rows)
        setFailed(r.failed)
      })
      .catch((e: Error) => {
        if (cancelled) return
        setRows([])
        setError(`Could not load RDA data from the Web Portal (${e.message}).`)
      })
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [asOf, enabled, reloadTick])

  return { rows, failed, error, loading }
}
