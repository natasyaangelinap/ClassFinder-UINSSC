import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

export const ALL = ''

/** Filter jadwal disimpan di URL (?q=&day=&room=&group=) sehingga bisa dibagikan dan tahan refresh. */
export function useScheduleFilters(schedules) {
  const [params, setParams] = useSearchParams()
  const filters = {
    q: params.get('q') || '',
    day: params.get('day') || ALL,
    room: params.get('room') || ALL,
    group: params.get('group') || ALL,
  }
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }
  const reset = () => setParams(new URLSearchParams(), { replace: true })
  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase()
    return schedules.filter((x) =>
      (!filters.day || x.day === filters.day) &&
      (!filters.room || x.room === filters.room) &&
      (!filters.group || x.group === filters.group) &&
      (!q || `${x.group} ${x.day} ${x.start}-${x.end} ${x.room} ${x.course}`.toLowerCase().includes(q)),
    )
  }, [schedules, filters.q, filters.day, filters.room, filters.group])
  return { filters, setFilter, reset, filtered }
}
