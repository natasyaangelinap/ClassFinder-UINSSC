import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { fetchAllSchedules, fetchGroups } from '../lib/api.js'
import { useAuth } from './AuthContext.jsx'

const DataContext = createContext(null)

export function useSchedules() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useSchedules harus dipakai di dalam DataProvider')
  return ctx
}

/** Memuat jadwal + kelompok sekali per sesi workspace; semua halaman memakai cache yang sama. */
export function DataProvider({ children }) {
  const { handleApiError } = useAuth()
  const [state, setState] = useState({ status: 'loading', schedules: [], groups: [], error: '' })
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    setState((s) => ({ ...s, status: s.schedules.length ? 'refreshing' : 'loading', error: '' }))
    try {
      const [schedules, groups] = await Promise.all([fetchAllSchedules(), fetchGroups()])
      if (mine !== seq.current) return
      setState({ status: 'ready', schedules, groups, error: '' })
    } catch (err) {
      if (mine !== seq.current) return
      handleApiError(err)
      // Tidak ada data cadangan/dummy: error ditampilkan apa adanya.
      setState({ status: 'error', schedules: [], groups: [], error: err.message || 'Gagal memuat jadwal.' })
    }
  }, [handleApiError])

  useEffect(() => {
    load()
    return () => { seq.current += 1 }
  }, [load])

  const value = useMemo(() => {
    const rooms = [...new Set(state.schedules.map((s) => s.room).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))
    return { ...state, rooms, reload: load }
  }, [state, load])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
