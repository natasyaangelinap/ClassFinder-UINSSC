import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlusCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useSchedules } from '../../context/DataContext.jsx'
import { createReport, ApiError } from '../../lib/api.js'
import { REPORT_REASONS } from '../../lib/constants.js'
import { hasErrors, validateReport, weekdayName } from '../../lib/validation.js'
import { ErrorState, Field, Notice, SkeletonRows, useToast } from '../../components/ui.jsx'

const initial = { room: '', date: '', start: '08:00', end: '09:00', reason: REPORT_REASONS[0], detail: '' }

export default function ReportForm() {
  const { user, handleApiError } = useAuth()
  const { status, rooms, error, reload } = useSchedules()
  const toast = useToast()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const next = validateReport(form, rooms)
    setErrors(next); setFormError('')
    if (hasErrors(next)) return
    setDone(false)
    lock.current = true; setBusy(true)
    try {
      await createReport(user.id, form)
      setForm(initial); setDone(true)
      toast('Laporan berhasil dikirim dan otomatis terverifikasi.')
    } catch (err) {
      handleApiError(err)
      const code = err instanceof ApiError ? err.original?.code : ''
      setFormError(code === '23505' ? 'Laporan serupa sudah tercatat. Periksa status laporan sebelum mengirim ulang.' : err.message || 'Laporan gagal dikirim.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  if (status === 'loading') return <section className="panel"><SkeletonRows rows={4} /></section>
  if (status === 'error') return <section className="panel"><ErrorState message={error} onRetry={reload} /></section>

  return (
    <section className="panel">
      <h2>Laporkan ruang yang diduga kosong</h2>
      <p>Isi laporan berdasarkan pengamatan. Setelah dikirim, laporan langsung berstatus terverifikasi secara otomatis; status ini bukan konfirmasi resmi bahwa ruang benar-benar kosong.</p>
      {done && <Notice tone="success">Laporan terkirim dan otomatis terverifikasi. Pantau statusnya di <Link to="/app/my-reports">Status laporan saya</Link>.</Notice>}
      {formError && <Notice tone="error">{formError}</Notice>}
      <form className="reportform" onSubmit={submit} noValidate>
        <Field label="Ruang" error={errors.room}>
          <select value={form.room} onChange={set('room')}>
            <option value="">Pilih ruang</option>{rooms.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Tanggal" error={errors.date} hint={form.date && weekdayName(form.date) ? `Hari: ${weekdayName(form.date)}` : undefined}>
          <input type="date" value={form.date} onChange={set('date')} />
        </Field>
        <Field label="Alasan" error={errors.reason}>
          <select value={form.reason} onChange={set('reason')}>{REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}</select>
        </Field>
        <Field label="Jam mulai" error={errors.start}><input type="time" value={form.start} onChange={set('start')} /></Field>
        <Field label="Jam selesai" error={errors.end}><input type="time" value={form.end} onChange={set('end')} /></Field>
        <div />
        <Field label="Keterangan tambahan" error={errors.detail} className="wide" hint={`${form.detail.length}/1000`}>
          <textarea value={form.detail} onChange={set('detail')} maxLength={1000} placeholder="Contoh: ruang terlihat kosong saat pengecekan…" />
        </Field>
        <div className="wide disclaimer">Laporan otomatis terverifikasi setelah dikirim dan dapat dipantau di halaman Status laporan saya.</div>
        <button className="primary" type="submit" disabled={busy}><PlusCircle size={17} aria-hidden="true" /> {busy ? 'Mengirim…' : 'Kirim laporan'}</button>
      </form>
    </section>
  )
}
