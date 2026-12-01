import { useCallback, useEffect, useMemo, useState } from 'react'
import { RESERVOIRS } from '../config/reservoirs.ts'
import type { LatestData } from '../types.ts'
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

export function useReservoirs() {
  const [data, setData] = useState<LatestData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [overrides, setOverrides] = useState<Overrides>(loadOverrides)

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/latest.json`)
      .then((r) => (r.ok ? (r.json() as Promise<LatestData>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e: Error) => setError(`Could not load gauge data (${e.message}). Showing spreadsheet defaults.`))
  }, [])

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
  return { rows, data, error, setOverride, hasOverrides: Object.keys(overrides).length > 0, clearOverrides: () => setOverrides({}) }
}
