import { useCallback, useEffect, useMemo, useState } from 'react'
import { RESERVOIRS } from '../config/reservoirs.ts'
import type { LatestData } from '../types.ts'
import { loadData } from './aquarius.ts'
import { computeRow, type Overrides, type ReservoirRow } from './calc.ts'

const STORAGE_KEY = 'reservoirs-fill-est:overrides:v1'

function loadOverrides(): Overrides {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (parsed && typeof parsed === 'object') {
      return Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)))
    }
  } catch {
    /* storage unavailable or corrupt: start clean */
  }
  return {}
}

/**
 * Reservoir rows computed from live Web Portal data. `date` is a local YYYY-MM-DD for a past day,
 * or null for the latest readings. Every change of date re-queries Web Portal.
 */
export function useReservoirs(date: string | null) {
  const [data, setData] = useState<LatestData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [overrides, setOverrides] = useState<Overrides>(loadOverrides)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    loadData(date ?? undefined)
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => {
        if (cancelled) return
        setData(null)
        setError(`Could not load data from the Web Portal (${e.message}). Gauge values are unavailable.`)
      })
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [date, reloadTick])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides))
    } catch {
      /* ignore */
    }
  }, [overrides])

  const setOverride = useCallback((key: string, value: number | undefined) => {
    setOverrides((prev) => {
      const next = { ...prev }
      if (value === undefined) delete next[key]
      else next[key] = value
      return next
    })
  }, [])

  const rows: ReservoirRow[] = useMemo(() => RESERVOIRS.map((r) => computeRow(r, data, overrides)), [data, overrides])
  return {
    rows,
    data,
    error,
    loading,
    refresh: () => setReloadTick((n) => n + 1),
    setOverride,
    hasOverrides: Object.keys(overrides).length > 0,
    clearOverrides: () => setOverrides({}),
  }
}
