import { useRef, useState } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, Notice, useToast } from '../../components/ui.jsx'
import { validateFullName, validatePassword } from '../../lib/validation.js'

export default function Profile() {
  const { profile, updateFullName, updatePassword } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.full_name || '')
  const [nameErr, setNameErr] = useState('')
  const [nameBusy, setNameBusy] = useState(false)
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [pwErr, setPwErr] = useState({})
  const [pwMsg, setPwMsg] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const nameLock = useRef(false)
  const pwLock = useRef(false)

  const saveName = async (e) => {
    e.preventDefault()
    if (nameLock.current) return
    const err = validateFullName(name)
    setNameErr(err)
    if (err) return
    nameLock.current = true; setNameBusy(true)
    const res = await updateFullName(name)
    nameLock.current = false; setNameBusy(false)
    if (res.error) setNameErr(res.message); else toast('Nama berhasil diperbarui.')
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (pwLock.current) return
    const next = {}
    const v = validatePassword(pw.next); if (v) next.next = v
    else if (pw.confirm !== pw.next) next.confirm = 'Konfirmasi password tidak sama.'
    setPwErr(next); setPwMsg('')
    if (Object.keys(next).length) return
    pwLock.current = true; setPwBusy(true)
    const res = await updatePassword(pw.next)
    pwLock.current = false; setPwBusy(false)
    if (res.error) setPwMsg(res.message)
    else { setPw({ next: '', confirm: '' }); toast('Password berhasil diganti.') }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>Profil</h2>
        <p>Role ditentukan oleh sistem dan tidak dapat diubah dari aplikasi.</p>
        <dl className="profile-facts">
          <div><dt>Email</dt><dd>{profile?.email}</dd></div>
          <div><dt>Role</dt><dd><span className="tag">{profile?.role === 'admin' ? 'Admin' : 'Mahasiswa'}</span></dd></div>
        </dl>
        <form className="narrow-form" onSubmit={saveName} noValidate>
          <Field label="Nama lengkap" error={nameErr}>
            <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="primary" type="submit" disabled={nameBusy}><Save size={16} aria-hidden="true" /> {nameBusy ? 'Menyimpan…' : 'Simpan nama'}</button>
        </form>
      </section>
      <section className="panel">
        <h2>Ganti password</h2>
        {pwMsg && <Notice tone="error">{pwMsg}</Notice>}
        <form className="narrow-form" onSubmit={savePassword} noValidate>
          <Field label="Password baru" error={pwErr.next} hint="Minimal 8 karakter, mengandung huruf dan angka.">
            <input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          </Field>
          <Field label="Ulangi password baru" error={pwErr.confirm}>
            <input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
          <button className="primary" type="submit" disabled={pwBusy}><KeyRound size={16} aria-hidden="true" /> {pwBusy ? 'Menyimpan…' : 'Ganti password'}</button>
        </form>
      </section>
    </div>
  )
}
