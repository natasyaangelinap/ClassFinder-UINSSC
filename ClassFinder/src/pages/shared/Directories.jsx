import { Link } from 'react-router-dom'
import { Building2, ChevronRight, Users } from 'lucide-react'
import { useSchedules } from '../../context/DataContext.jsx'
import { Empty, ErrorState, SkeletonRows } from '../../components/ui.jsx'

export function RoomDirectory({ scheduleBase }) {
  const { status, schedules, rooms, error, reload } = useSchedules()
  if (status === 'loading') return <section className="panel"><SkeletonRows rows={5} /></section>
  if (status === 'error') return <section className="panel"><ErrorState message={error} onRetry={reload} /></section>
  const counts = schedules.reduce((m, s) => m.set(s.room, (m.get(s.room) || 0) + 1), new Map())
  return (
    <section className="panel">
      <h2>Direktori ruang</h2>
      <p>Pilih ruang untuk menampilkan jadwal yang terindeks di lokasi tersebut.</p>
      {rooms.length === 0 ? <Empty title="Belum ada ruang">Ruang muncul otomatis dari data jadwal.</Empty> : (
        <div className="roomgrid">
          {rooms.map((r) => (
            <Link className="roomcard" key={r} to={`${scheduleBase}?room=${encodeURIComponent(r)}`}>
              <Building2 aria-hidden="true" /><b>{r}</b><span>{counts.get(r)} entri jadwal</span><ChevronRight aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export function GroupDirectory({ scheduleBase }) {
  const { status, groups, error, reload } = useSchedules()
  if (status === 'loading') return <section className="panel"><SkeletonRows rows={5} /></section>
  if (status === 'error') return <section className="panel"><ErrorState message={error} onRetry={reload} /></section>
  return (
    <section className="panel">
      <h2>Kelompok kelas</h2>
      <p>Pilih kelompok untuk menelusuri jadwal perkuliahannya.</p>
      {groups.length === 0 ? <Empty title="Belum ada kelompok" /> : (
        <div className="groupgrid">
          {groups.map((g) => (
            <Link className="groupcard" key={g} to={`${scheduleBase}?group=${encodeURIComponent(g)}`}>
              <Users aria-hidden="true" /><span>{g}</span><ChevronRight aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
