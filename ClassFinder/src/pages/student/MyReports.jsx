import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { fetchMyReports } from '../../lib/api.js'
import ReportCard from '../../components/ReportCard.jsx'
import { Empty, ErrorState, SkeletonRows } from '../../components/ui.jsx'

export default function MyReports() {
  const { user, handleApiError } = useAuth()
  const [state, setState] = useState({ status: 'loading', reports: [], error: '' })

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: '' }))
    try {
      setState({ status: 'ready', reports: await fetchMyReports(user.id), error: '' })
    } catch (err) {
      handleApiError(err)
      setState({ status: 'error', reports: [], error: err.message })
    }
  }, [user.id, handleApiError])

  useEffect(() => { load() }, [load])

  return (
    <section className="panel">
      <div className="sectionhead">
        <div><h2>Status laporan saya</h2><p>Pantau laporan yang Anda kirim. Setiap laporan otomatis terverifikasi saat dikirim.</p></div>
        {state.status === 'ready' && <span className="tag">{state.reports.length} laporan</span>}
      </div>
      {state.status === 'loading' && <SkeletonRows rows={3} />}
      {state.status === 'error' && <ErrorState message={state.error} onRetry={load} />}
      {state.status === 'ready' && (state.reports.length === 0
        ? <Empty icon={ShieldCheck} title="Belum ada laporan">Buka <Link to="/app/report">Laporkan ruang</Link> untuk membuat laporan.</Empty>
        : <div className="reportlist">{state.reports.map((r) => <ReportCard key={r.id} r={r} />)}</div>)}
    </section>
  )
}
