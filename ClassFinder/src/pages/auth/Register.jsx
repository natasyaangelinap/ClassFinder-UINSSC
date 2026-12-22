import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck, UserPlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, Notice } from '../../components/ui.jsx'
import { hasErrors, validateEmail, validateFullName, validatePassword } from '../../lib/validation.js'

export default function Register() {
  const { signUp } = useAuth()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const next = {}
    const n = validateFullName(form.fullName); if (n) next.fullName = n
    const em = validateEmail(form.email); if (em) next.email = em
    const pw = validatePassword(form.password); if (pw) next.password = pw
    if (!pw && form.confirm !== form.password) next.confirm = 'Konfirmasi password tidak sama.'
    setErrors(next); setFormError('')
    if (hasErrors(next)) return
    lock.current = true; setBusy(true)
    try {
      const res = await signUp(form)
      if (res.error) setFormError(res.message)
      else if (res.needsConfirmation) setSentTo(form.email.trim())
      // Jika konfirmasi email nonaktif, session aktif dan PublicOnly mengarahkan ke dashboard.
    } catch {
      setFormError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="status">
          <MailCheck className="auth-icon" aria-hidden="true" />
          <h1>Periksa email Anda</h1>
          <p>Kami mengirim tautan verifikasi ke <b>{sentTo}</b>. Klik tautan tersebut, lalu masuk ke ClassFinder.</p>
          <div className="form-actions center"><Link className="primary" to="/login">Ke halaman masuk</Link></div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <img className="access-logo" src="/images/classfinder-logo.png" alt="Logo UINSSC" />
        <h1>Daftar akun mahasiswa</h1>
        <p className="auth-lead">Akun admin tidak dapat dibuat dari halaman ini.</p>
        {formError && <Notice tone="error">{formError}</Notice>}
        <form onSubmit={submit} noValidate className="auth-form">
          <Field label="Nama lengkap" error={errors.fullName}>
            <input type="text" autoComplete="name" value={form.fullName} onChange={set('fullName')} maxLength={100} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="nama@kampus.ac.id" />
          </Field>
          <Field label="Password" error={errors.password} hint="Minimal 8 karakter, mengandung huruf dan angka.">
            <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Ulangi password" error={errors.confirm}>
            <input type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </Field>
          <button className="primary block" type="submit" disabled={busy}><UserPlus size={17} aria-hidden="true" /> {busy ? 'Memproses…' : 'Daftar'}</button>
        </form>
        <p className="auth-switch">Sudah punya akun? <Link to="/login">Masuk</Link></p>
      </div>
    </div>
  )
}
