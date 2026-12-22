import { useRef, useState } from 'react'
import { Modal, Field, Notice } from '../../components/ui.jsx'
import { DAYS } from '../../lib/constants.js'
import { hasErrors, validateSchedule } from '../../lib/validation.js'
import { createSchedule, updateSchedule } from '../../lib/api.js'
import { useAuth } from '../../context/AuthContext.jsx'

const blank = { group: '', day: 'Senin', start: '08:00', end: '09:40', room: '', course: '', page: '', verified: true, note: '' }

export default function ScheduleForm({ initial, groups, rooms, onClose, onSaved }) {
  const { handleApiError } = useAuth()
  const editing = Boolean(initial)
  const [form, setForm] = useState(initial ? { ...blank, ...initial, page: initial.page ?? '', note: initial.note ?? '' } : blank)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const next = validateSchedule(form)
    setErrors(next); setFormError('')
    if (hasErrors(next)) return
    lock.current = true; setBusy(true)
    try {
      if (editing) await updateSchedule(initial.id, form); else await createSchedule(form)
      await onSaved(editing ? 'Jadwal berhasil diperbarui.' : 'Jadwal berhasil ditambahkan.')
    } catch (err) {
      handleApiError(err)
      setFormError(err.message || 'Jadwal gagal disimpan.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit jadwal' : 'Tambah jadwal'} onClose={busy ? () => {} : onClose} wide>
      <form onSubmit={submit} noValidate>
        <div className="modal-body">
          {formError && <Notice tone="error">{formError}</Notice>}
          <div className="form-grid">
            <Field label="Kelompok kelas" error={errors.group} hint="Pilih dari daftar atau ketik kelompok baru.">
              <input list="dl-groups" value={form.group} onChange={set('group')} maxLength={40} />
            </Field>
            <Field label="Hari" error={errors.day}>
              <select value={form.day} onChange={set('day')}>{DAYS.map((d) => <option key={d} value={d}>{d}</option>)}</select>
            </Field>
            <Field label="Jam mulai" error={errors.start}><input type="time" value={form.start} onChange={set('start')} /></Field>
            <Field label="Jam selesai" error={errors.end}><input type="time" value={form.end} onChange={set('end')} /></Field>
            <Field label="Ruang" error={errors.room}><input list="dl-rooms" value={form.room} onChange={set('room')} maxLength={60} /></Field>
            <Field label="Halaman PDF (opsional)" error={errors.page}><input inputMode="numeric" value={form.page} onChange={set('page')} /></Field>
            <Field label="Mata kuliah" error={errors.course} className="wide"><input value={form.course} onChange={set('course')} maxLength={200} /></Field>
            <Field label="Catatan verifikasi (opsional)" error={errors.note} className="wide">
              <input value={form.note} onChange={set('note')} maxLength={500} />
            </Field>
            <label className="check wide"><input type="checkbox" checked={form.verified} onChange={set('verified')} /> Sudah diverifikasi terhadap PDF sumber</label>
          </div>
          <datalist id="dl-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
          <datalist id="dl-rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
        </div>
        <div className="modal-actions">
          <button type="button" className="outline" onClick={onClose} disabled={busy}>Batal</button>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah jadwal'}</button>
        </div>
      </form>
    </Modal>
  )
}
