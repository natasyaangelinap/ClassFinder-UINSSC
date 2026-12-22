import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, CircleHelp, ClipboardList, XCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { ADMIN_REPORT_LIMIT, fetchAllReports, reviewReport } from '../../lib/api.js'
import { NEXT_STATUS, NOTE_REQUIRED_STATUS, REPORT_STATUS } from '../../lib/constants.js'
import ReportCard from '../../components/ReportCard.jsx'
import { Empty, ErrorState, Field, Modal, Notice, SkeletonRows, StatusBadge, useToast } from '../../components/ui.jsx'

const FILTERS = [['all', 'Semua'], ['pending', 'Menunggu'], ['need_info', 'Perlu info'], ['verified', 'Terverifikasi'], ['rejected', 'Ditolak']]
const ACTION_META = {
  verified: { label: 'Verifikasi', icon: CheckCircle2, cls: 'act-ok' },
  need_info: { label: 'Minta info', icon: CircleHelp, cls: '' },
  rejected: { label: 'Tolak', icon: XCircle, cls: 'act-bad' },
}

function ReviewModal({ report, target, onClose, onDone }) {
  const { handleApiError } = useAuth()
  const needsNote = NOTE_REQUIRED_STATUS.includes(target)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    if (needsNote && note.trim().length < 3) { setErr('Catatan untuk pelapor wajib diisi (minimal 3 karakter).'); return }
    setErr(''); setFormError('')
    lock.current = true; setBusy(true)
    try {
      await reviewReport(report.id, report.status, target, note)
      await onDone(`Status laporan diubah menjadi “${REPORT_STATUS[target].label}”.`)
    } catch (e2) {
      handleApiError(e2)
      setFormError(e2.message || 'Status gagal diperbarui.')
    } finally { lock.current = false; setBusy(false) }
  }

  return (
    <Modal title={`${ACTION_META[target].label} laporan`} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate>
        <div className="modal-body">
          {formError && <Notice tone="error">{formError}</Notice>}
          <p>{report.room} · {report.date} · {report.start}–{report.end}</p>
          <Field label={needsNote ? 'Catatan untuk pelapor (wajib)' : 'Catatan untuk pelapor (opsional)'} error={err}>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={4} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="outline" onClick={onClose} disabled={busy}>Batal</button>
          <button type="submit" className={target === 'rejected' ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Menyimpan…' : ACTION_META[target].label}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function ManageReports() {
  const { handleApiError } = useAuth()
  const toast = useToast()
  const [state, setState] = useState({ status: 'loading', reports: [], error: '' })
  const [filter, setFilter] = useState('all')
  const [review, setReview] = useState(null)

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: '' }))
    try {
      setState({ status: 'ready', reports: await fetchAllReports(), error: '' })
    } catch (err) {
      handleApiError(err)
      setState({ status: 'error', reports: [], error: err.message })
    }
  }, [handleApiError])
  useEffect(() => { load() }, [load])

  const counts = useMemo(() => state.reports.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] || 0) + 1 }), {}), [state.reports])
  const visible = filter === 'all' ? state.reports : state.reports.filter((r) => r.status === filter)

  const done = async (message) => { setReview(null); toast(message); await load() }

  return (
    <section className="panel">
      <div className="sectionhead">
        <div><h2>Pemantauan laporan ruang</h2><p>Laporan mahasiswa terverifikasi otomatis saat dikirim. Admin dapat memantau laporan dan menindaklanjuti laporan bermasalah.</p></div>
        {state.status === 'ready' && <span className="tag">{state.reports.length} laporan</span>}
      </div>
      <div className="tabs" role="tablist" aria-label="Filter status laporan">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} className={`tab ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
            {label}{key !== 'all' && counts[key] ? <em>{counts[key]}</em> : null}
          </button>
        ))}
      </div>
      {state.status === 'loading' && <SkeletonRows rows={4} />}
      {state.status === 'error' && <ErrorState message={state.error} onRetry={load} />}
      {state.status === 'ready' && (visible.length === 0
        ? <Empty icon={ClipboardList} title="Tidak ada laporan">{filter === 'all' ? 'Laporan mahasiswa akan muncul di sini setelah dikirim.' : 'Tidak ada laporan dengan status ini.'}</Empty>
        : (
          <div className="reportlist">
            {visible.map((r) => (
              <ReportCard key={r.id} r={r} showReporter actions={NEXT_STATUS[r.status].length > 0 && (
                <div className="actions">
                  {NEXT_STATUS[r.status].map((t) => {
                    const { label, icon: Icon, cls } = ACTION_META[t]
                    return <button key={t} type="button" className={cls} onClick={() => setReview({ report: r, target: t })}><Icon aria-hidden="true" /> {label}</button>
                  })}
                </div>
              )} />
            ))}
          </div>
        ))}
      {state.reports.length >= ADMIN_REPORT_LIMIT && <p className="hint">Menampilkan {ADMIN_REPORT_LIMIT} laporan terbaru.</p>}
      {review && <ReviewModal report={review.report} target={review.target} onClose={() => setReview(null)} onDone={done} />}
    </section>
  )
}
