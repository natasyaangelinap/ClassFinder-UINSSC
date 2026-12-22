import { useState } from 'react'
import { BadgeCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import ScheduleBrowser from '../../components/ScheduleBrowser.jsx'
import { ConfirmDialog, Notice, useToast } from '../../components/ui.jsx'
import { useSchedules } from '../../context/DataContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { deleteSchedule, setScheduleVerified } from '../../lib/api.js'
import ScheduleForm from './ScheduleForm.jsx'

export default function ManageSchedules() {
  const { groups, rooms, reload } = useSchedules()
  const { handleApiError } = useAuth()
  const toast = useToast()
  const [editor, setEditor] = useState(null) // null | { initial?: schedule }
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState('')

  const saved = async (message) => {
    setEditor(null)
    toast(message)
    await reload()
  }

  const confirmDelete = async () => {
    if (deleting) return
    setDeleting(true); setActionError('')
    try {
      await deleteSchedule(toDelete.id)
      toast('Jadwal berhasil dihapus.')
      setToDelete(null)
      await reload()
    } catch (err) {
      handleApiError(err)
      setToDelete(null)
      setActionError(err.message || 'Jadwal gagal dihapus.')
    } finally { setDeleting(false) }
  }

  const markVerified = async (s) => {
    if (busyId) return
    setBusyId(s.id); setActionError('')
    try {
      await setScheduleVerified(s.id, true)
      toast('Jadwal ditandai terverifikasi.')
      await reload()
    } catch (err) {
      handleApiError(err)
      setActionError(err.message || 'Gagal memperbarui status verifikasi.')
    } finally { setBusyId('') }
  }

  return (
    <section className="panel">
      {actionError && <Notice tone="error" onClose={() => setActionError('')}>{actionError}</Notice>}
      <ScheduleBrowser
        pdfBase="/admin/pdf"
        toolbar={<button type="button" className="primary" onClick={() => setEditor({})}><Plus size={16} aria-hidden="true" /> Tambah jadwal</button>}
        renderActions={(s) => (
          <div className="row-actions">
            {!s.verified && <button type="button" className="icon-btn" title="Tandai terverifikasi" aria-label={`Tandai terverifikasi: ${s.course}`} disabled={busyId === s.id} onClick={() => markVerified(s)}><BadgeCheck size={16} /></button>}
            <button type="button" className="icon-btn" title="Edit jadwal" aria-label={`Edit jadwal ${s.course} ${s.group}`} onClick={() => setEditor({ initial: s })}><Pencil size={16} /></button>
            <button type="button" className="icon-btn danger-icon" title="Hapus jadwal" aria-label={`Hapus jadwal ${s.course} ${s.group}`} onClick={() => setToDelete(s)}><Trash2 size={16} /></button>
          </div>
        )}
      />
      {editor && <ScheduleForm initial={editor.initial} groups={groups} rooms={rooms} onClose={() => setEditor(null)} onSaved={saved} />}
      {toDelete && (
        <ConfirmDialog title="Hapus jadwal?" busy={deleting} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          <p>Jadwal <b>{toDelete.course}</b> untuk <b>{toDelete.group}</b> ({toDelete.day}, {toDelete.start}–{toDelete.end}, {toDelete.room}) akan dihapus permanen dan hilang dari tampilan mahasiswa.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
