import { weekdayName } from '../lib/validation.js'
import { StatusBadge } from './ui.jsx'

const fmt = (iso) => (iso ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '')

export default function ReportCard({ r, showReporter, actions }) {
  return (
    <article className="reportcard">
      <div className="report-main">
        <StatusBadge status={r.status} />
        <h3>{r.room} · {r.date}</h3>
        <p>{weekdayName(r.date)}, {r.start}–{r.end} · {r.reason}</p>
        <small>{r.detail || 'Tidak ada keterangan tambahan'} · Dikirim {fmt(r.createdAt)}</small>
        {showReporter && <small className="reporter">Pelapor: {r.reporterName || 'Tidak diketahui'}{r.reporterEmail ? ` (${r.reporterEmail})` : ''}</small>}
        {r.adminNote && <small className="admin-note"><b>Catatan admin:</b> {r.adminNote}</small>}
        {r.reviewedAt && <small className="reporter">Ditinjau {fmt(r.reviewedAt)}</small>}
      </div>
      {actions}
    </article>
  )
}
