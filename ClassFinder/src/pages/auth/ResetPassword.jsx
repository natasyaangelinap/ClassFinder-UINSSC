import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KeyRound, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, FullScreenLoader, Notice } from '../../components/ui.jsx'
import { validatePassword } from '../../lib/validation.js'

export default function ResetPassword() {
  const { loading, recovery, session, updatePassword, signOut } = useAuth()
  const navigate = useNavigate()
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  if (loading) return <FullScreenLoader />

  if (!recovery || !session) {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="alert">
          <ShieldAlert className="auth-icon" aria-hidden="true" />
          <h1>Tautan tidak valid</h1>
          <p>Tautan reset password tidak valid atau sudah kedaluwarsa. Minta tautan baru.</p>
          <div className="form-actions center"><Link className="primary" to="/forgot">Minta tautan baru</Link></div>
        </div>
      </div>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const next = {}
    const v = validatePassword(pw.next)
    if (v) next.next = v
    else if (pw.confirm !== pw.next) next.confirm = 'Konfirmasi password tidak sama.'
    setErrors(next); setFormError('')
    if (Object.keys(next).length) return
    lock.current = true; setBusy(true)
    try {
      const res = await updatePassword(pw.next)
      if (res.error) { setFormError(res.message); return }
      await signOut()
      navigate('/login', { replace: true, state: { reset: true } })
    } catch {
      setFormError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <img className="access-logo" src="/images/classfinder-logo.png" alt="Logo UINSSC" />
        <h1>Buat password baru</h1>
        {formError && <Notice tone="error">{formError}</Notice>}
        <form onSubmit={submit} noValidate className="auth-form">
          <Field label="Password baru" error={errors.next} hint="Minimal 8 karakter, mengandung huruf dan angka.">
            <input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          </Field>
          <Field label="Ulangi password baru" error={errors.confirm}>
            <input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
          <button className="primary block" type="submit" disabled={busy}><KeyRound size={17} aria-hidden="true" /> {busy ? 'Menyimpan…' : 'Simpan password'}</button>
        </form>
      </div>
    </div>
  )
}
