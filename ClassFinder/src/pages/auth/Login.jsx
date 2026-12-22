import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, Notice } from '../../components/ui.jsx'
import { hasErrors, validateEmail } from '../../lib/validation.js'

export default function Login() {
  const { signIn, resendVerification, expired } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [info, setInfo] = useState('')
  const [needsVerification, setNeedsVerification] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const location = useLocation()

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const next = {}
    const emailErr = validateEmail(form.email)
    if (emailErr) next.email = emailErr
    if (!form.password) next.password = 'Password wajib diisi.'
    setErrors(next)
    setFormError(''); setInfo(''); setNeedsVerification(false)
    if (hasErrors(next)) return
    lock.current = true; setBusy(true)
    try {
      const res = await signIn(form.email, form.password)
      if (res.error) { setFormError(res.message); setNeedsVerification(Boolean(res.needsVerification)) }
    } catch {
      setFormError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  const resend = async () => {
    const res = await resendVerification(form.email)
    if (res.error) setFormError(res.message)
    else { setFormError(''); setInfo('Email verifikasi dikirim ulang. Periksa kotak masuk dan folder spam.') }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <img className="access-logo" src="/images/classfinder-logo.png" alt="Logo UINSSC" />
        <h1>Masuk ke ClassFinder</h1>
        <p className="auth-lead">Temukan jadwal kuliah dan informasi ruang kampus dalam satu tempat.</p>
        {expired && <Notice tone="error">Sesi Anda telah berakhir. Silakan masuk kembali.</Notice>}
        {location.state?.reset && <Notice tone="success">Password berhasil diganti. Silakan masuk dengan password baru.</Notice>}
        {info && <Notice tone="success">{info}</Notice>}
        {formError && <Notice tone="error">{formError}</Notice>}
        {needsVerification && <button type="button" className="outline center-btn" onClick={resend}>Kirim ulang email verifikasi</button>}
        <form onSubmit={submit} noValidate className="auth-form">
          <Field label="Email" error={errors.email}>
            <input type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="nama@kampus.ac.id" />
          </Field>
          <Field label="Password" error={errors.password}>
            <input type="password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          </Field>
          <button className="primary block" type="submit" disabled={busy}><LogIn size={17} aria-hidden="true" /> {busy ? 'Memproses…' : 'Masuk'}</button>
        </form>
        <p className="auth-switch"><Link to="/forgot">Lupa password?</Link></p>
        <p className="auth-switch">Belum punya akun mahasiswa? <Link to="/register">Daftar</Link></p>
      </div>
    </div>
  )
}
