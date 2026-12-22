import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, CalendarDays, ChevronRight, ClipboardList, FileText, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useSchedules } from '../../context/DataContext.jsx'
import { fetchAllReports } from '../../lib/api.js'
import ReportCard from '../../components/ReportCard.jsx'
import { ErrorState, SkeletonRows } from '../../components/ui.jsx'

export default function Dashboard() {
  const { handleApiError } = useAuth()
  const { status, schedules, groups, rooms, error, reload } = useSchedules()
  const [rep, setRep] = useState({ status: 'loading', reports: [], error: '' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setRep((r) => ({ ...r, status: 'loading' }))
    fetchAllReports()
      .then((reports) => live && setRep({ status: 'ready', reports, error: '' }))
      .catch((err) => { handleApiError(err); if (live) setRep({ status: 'error', reports: [], error: err.message }) })
    return () => { live = false }
  }, [attempt, handleApiError])

  const recentReports = rep.reports.slice(0, 5)
  const unverified = schedules.filter((s) => !s.verified).length
  const num = (n) => n.toLocaleString('id-ID')

  return (
    <section className="panel admin-dashboard">
      <div className="sectionhead">
        <div><h2>Ringkasan administrasi</h2><p>Ringkasan data jadwal dan laporan ruang yang masuk.</p></div>
        <span className="admin-badge"><ShieldCheck size={15} aria-hidden="true" /> Admin</span>
      </div>
      {status === 'error' ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="stats admin-stats">
          <div><CalendarDays aria-hidden="true" /><small>Entri jadwal</small><strong>{status === 'loading' ? '…' : num(schedules.length)}</strong></div>
          <div><Building2 aria-hidden="true" /><small>Ruang terindeks</small><strong>{status === 'loading' ? '…' : num(rooms.length)}</strong></div>
          <div><Users aria-hidden="true" /><small>Kelompok kelas</small><strong>{status === 'loading' ? '…' : num(groups.length)}</strong></div>
          <div><ClipboardList aria-hidden="true" /><small>Total laporan</small><strong>{rep.status === 'ready' ? num(rep.reports.length) : '…'}</strong></div>
        </div>
      )}
      {status === 'ready' && unverified > 0 && (
        <p className="hint verify-hint">{num(unverified)} entri jadwal belum diverifikasi terhadap PDF sumber. Buka Kelola jadwal untuk memeriksa dan menandainya.</p>
      )}
      <div className="admin-quick">
        <Link to="/admin/reports"><ClipboardList aria-hidden="true" /><span><b>Pantau laporan ruang</b><small>Laporan otomatis terverifikasi; admin dapat menindaklanjuti laporan bermasalah</small></span><ChevronRight aria-hidden="true" /></Link>
        <Link to="/admin/schedules"><CalendarDays aria-hidden="true" /><span><b>Kelola jadwal</b><small>Tambah, edit, hapus, dan verifikasi jadwal</small></span><ChevronRight aria-hidden="true" /></Link>
        <Link to="/admin/pdf"><FileText aria-hidden="true" /><span><b>Buka dokumen sumber</b><small>Periksa indeks dan PDF jadwal</small></span><ChevronRight aria-hidden="true" /></Link>
      </div>
      <h3>Laporan ruang terbaru</h3>
      {rep.status === 'loading' && <SkeletonRows rows={2} />}
      {rep.status === 'error' && <ErrorState message={rep.error} onRetry={() => setAttempt((n) => n + 1)} />}
      {rep.status === 'ready' && (recentReports.length === 0
        ? <p className="hint">Belum ada laporan yang masuk.</p>
        : <div className="reportlist">{recentReports.map((r) => <ReportCard key={r.id} r={r} showReporter />)}</div>)}
    </section>
  )
}
