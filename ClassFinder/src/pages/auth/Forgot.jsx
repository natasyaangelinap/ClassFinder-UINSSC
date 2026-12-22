import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck, Send } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, Notice } from '../../components/ui.jsx'
import { validateEmail } from '../../lib/validation.js'

export default function Forgot() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const submit = async (e) => {
    e.preventDefault()
    if (lock.current) return
    const err = validateEmail(email)
    setError(err); setFormError('')
    if (err) return
    lock.current = true; setBusy(true)
    try {
      const res = await requestPasswordReset(email)
      if (res.error) setFormError(res.message)
      else setSent(true)
    } catch {
      setFormError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="status">
          <MailCheck className="auth-icon" aria-hidden="true" />
          <h1>Periksa email Anda</h1>
          <p>Jika <b>{email.trim()}</b> terdaftar, tautan untuk mengganti password telah dikirim. Tautan berlaku singkat.</p>
          <div className="form-actions center"><Link className="primary" to="/login">Kembali ke halaman masuk</Link></div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <img className="access-logo" src="/images/classfinder-logo.png" alt="Logo UINSSC" />
        <h1>Lupa password</h1>
        <p className="auth-lead">Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat password baru.</p>
        {formError && <Notice tone="error">{formError}</Notice>}
        <form onSubmit={submit} noValidate className="auth-form">
          <Field label="Email" error={error}>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@kampus.ac.id" />
          </Field>
          <button className="primary block" type="submit" disabled={busy}><Send size={17} aria-hidden="true" /> {busy ? 'Mengirim…' : 'Kirim tautan'}</button>
        </form>
        <p className="auth-switch"><Link to="/login">Kembali ke halaman masuk</Link></p>
      </div>
    </div>
  )
}
