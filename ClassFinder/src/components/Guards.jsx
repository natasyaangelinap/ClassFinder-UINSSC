import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { FullScreenLoader } from './ui.jsx'

export const homeFor = (role) => (role === 'admin' ? '/admin' : '/app')

function ProfileProblem() {
  const { profileError, retryProfile, signOut } = useAuth()
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <ShieldAlert className="auth-icon" aria-hidden="true" />
        <h1>Akun tidak dapat dimuat</h1>
        <p role="alert">{profileError}</p>
        <div className="form-actions center">
          <button type="button" className="primary" onClick={retryProfile}>Coba lagi</button>
          <button type="button" className="outline" onClick={signOut}>Keluar</button>
        </div>
      </div>
    </div>
  )
}

/** Hanya untuk halaman login/registrasi: pengguna yang sudah masuk diarahkan ke workspace-nya. */
export function PublicOnly() {
  const { loading, session, role, profileError } = useAuth()
  if (loading) return <FullScreenLoader />
  if (session && profileError) return <ProfileProblem />
  if (session && role) return <Navigate to={homeFor(role)} replace />
  return <Outlet />
}

/** Proteksi route: harus login dan memiliki role yang sesuai (role dibaca dari database). */
export function RequireRole({ role: required }) {
  const { loading, session, role, profileError } = useAuth()
  const location = useLocation()
  if (loading) return <FullScreenLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (profileError || !role) return <ProfileProblem />
  if (role !== required) {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="alert">
          <ShieldAlert className="auth-icon" aria-hidden="true" />
          <h1>Akses ditolak</h1>
          <p>Halaman ini hanya untuk {required === 'admin' ? 'admin' : 'mahasiswa'}. Akun Anda tidak memiliki izin untuk membukanya.</p>
          <div className="form-actions center">
            <Link className="primary" to={homeFor(role)}>Kembali ke dashboard saya</Link>
          </div>
        </div>
      </div>
    )
  }
  return <Outlet />
}

export function RoleHome() {
  const { loading, session, role, profileError } = useAuth()
  if (loading) return <FullScreenLoader />
  if (!session) return <Navigate to="/login" replace />
  if (profileError || !role) return <ProfileProblem />
  return <Navigate to={homeFor(role)} replace />
}
