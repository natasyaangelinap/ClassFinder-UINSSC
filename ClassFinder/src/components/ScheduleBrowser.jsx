import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, CircleHelp, Clock3, MapPin, RotateCcw, Search } from 'lucide-react'
import { DAYS } from '../lib/constants.js'
import { useSchedules } from '../context/DataContext.jsx'
import { useScheduleFilters } from '../lib/useScheduleFilters.js'
import { Empty, ErrorState, SkeletonRows } from './ui.jsx'

const STEP = 100

/** Pencarian + filter + tabel jadwal. `renderActions` (opsional) menambah kolom aksi (dipakai admin). */
export default function ScheduleBrowser({ pdfBase, renderActions, toolbar }) {
  const { status, schedules, groups, rooms, error, reload } = useSchedules()
  const { filters, setFilter, reset, filtered } = useScheduleFilters(schedules)
  const [limit, setLimit] = useState(STEP)
  useEffect(() => { setLimit(STEP) }, [filters.q, filters.day, filters.room, filters.group])

  if (status === 'loading') return <SkeletonRows rows={8} />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />

  const shown = filtered.slice(0, limit)
  const unverified = filtered.filter((x) => !x.verified).length

  return (
    <>
      <div className="sectionhead">
        <div><h2>Temukan jadwal kelas</h2><p>Gunakan kata kunci atau kombinasi filter untuk mempersempit hasil.</p></div>
        <div className="head-actions">
          {toolbar}
          <button type="button" className="outline" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Reset</button>
        </div>
      </div>
      <div className="filters">
        <label className="searchbox"><Search aria-hidden="true" />
          <input aria-label="Cari jadwal" placeholder="Cari mata kuliah, ruang, kelompok…" value={filters.q} onChange={(e) => setFilter('q', e.target.value)} />
        </label>
        <select aria-label="Filter hari" value={filters.day} onChange={(e) => setFilter('day', e.target.value)}>
          <option value="">Semua hari</option>{DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select aria-label="Filter ruang" value={filters.room} onChange={(e) => setFilter('room', e.target.value)}>
          <option value="">Semua ruang</option>{rooms.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select aria-label="Filter kelompok" value={filters.group} onChange={(e) => setFilter('group', e.target.value)}>
          <option value="">Semua kelompok</option>{groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="resultbar">
        <b>{filtered.length} hasil jadwal</b>
        <span>{unverified > 0 ? `${unverified} entri belum diverifikasi admin` : 'Semua entri terverifikasi'} · bukan ketersediaan real-time</span>
      </div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Kelompok</th><th>Hari</th><th>Waktu</th><th>Mata kuliah</th><th>Ruang</th><th>Sumber</th>{renderActions && <th>Aksi</th>}</tr></thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.id}>
                <td><span className="tag">{x.group}</span></td>
                <td>{x.day}</td>
                <td><Clock3 size={14} aria-hidden="true" />{x.start} - {x.end}</td>
                <td className="wrap-cell">{x.course}{!x.verified && <span className="unverified" title={x.note || 'Belum diverifikasi terhadap PDF sumber'}>Belum diverifikasi</span>}</td>
                <td><MapPin size={14} aria-hidden="true" />{x.room}</td>
                <td>{x.page ? <Link className="linkbtn" to={`${pdfBase}?page=${x.page}`}>PDF hlm. {x.page}<ChevronRight size={13} aria-hidden="true" /></Link> : '—'}</td>
                {renderActions && <td>{renderActions(x)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <Empty icon={CircleHelp} title={schedules.length === 0 ? 'Belum ada data jadwal' : 'Jadwal tidak ditemukan'}>
            {schedules.length === 0 ? 'Data jadwal belum tersedia. Hubungi admin.' : 'Coba ubah kata kunci atau filter pencarian.'}
          </Empty>
        )}
      </div>
      {filtered.length > limit && (
        <div className="loadmore"><button type="button" className="outline" onClick={() => setLimit((n) => n + STEP)}>Tampilkan {Math.min(STEP, filtered.length - limit)} lagi ({filtered.length - limit} tersisa)</button></div>
      )}
    </>
  )
}
