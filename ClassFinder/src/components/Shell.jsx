import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { GraduationCap, LogOut, Menu, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { DataProvider } from '../context/DataContext.jsx'

/** Kerangka workspace. `variant` menentukan menu & layout; admin dan mahasiswa tidak berbagi navigasi. */
export default function Shell({ variant, nav, subtitle }) {
  const { profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const location = useLocation()
  const isAdmin = variant === 'admin'

  useEffect(() => { setOpen(false) }, [location.pathname])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const current = nav.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))) || nav[0]

  const logout = async () => {
    if (signingOut) return
    setSigningOut(true)
    try { await signOut() } finally { setSigningOut(false) }
  }

  return (
    <DataProvider>
      <div className={`app ${isAdmin ? 'app-admin' : 'app-student'}`} data-workspace={variant}>
        <aside className={`sidebar ${open ? 'mobile-open' : ''}`} id="sidebar">
          <div className="brand">
            <img src="/images/classfinder-logo.png" alt="Logo UINSSC" />
            <div><b>ClassFinder</b><small>Campus Space</small></div>
            <button type="button" className="mobile-close" aria-label="Tutup navigasi" onClick={() => setOpen(false)}><X /></button>
          </div>
          <div className="navlabel">{isAdmin ? 'Workspace admin' : 'Workspace mahasiswa'}</div>
          <nav aria-label="Navigasi utama">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav ${isActive ? 'active' : ''}`}>
                <Icon size={18} aria-hidden="true" /><span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sidebottom">
            <div className="campus">
              <img src="/images/campus-building.webp" alt="" />
              <b>Campus Space</b>
              <small>Temukan jadwal dan ruang lebih cepat.</small>
            </div>
            <small>Data jadwal 2026–2027</small>
          </div>
        </aside>
        {open && <button type="button" className="nav-scrim" aria-label="Tutup menu" onClick={() => setOpen(false)} />}
        <main>
          <header>
            <button type="button" className="mobile-menu" aria-label="Buka navigasi" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(true)}><Menu /></button>
            <div className="page-heading">
              <h1>{current.label}</h1>
              <p>{subtitle}</p>
            </div>
            <div className="role">
              <span className="role-icon" aria-hidden="true">{isAdmin ? <ShieldCheck size={17} /> : <GraduationCap size={17} />}</span>
              <span className="role-name" title={profile?.email || ''}>{profile?.full_name}</span>
              <button type="button" className="outline logout-mode" onClick={logout} disabled={signingOut}>
                <LogOut size={15} aria-hidden="true" /> {signingOut ? 'Keluar…' : 'Keluar'}
              </button>
            </div>
          </header>
          <Outlet />
          <footer><span>© 2026 ClassFinder Campus Space</span><span>Data jadwal berasal dari PDF sumber — periksa PDF untuk kepastian.</span></footer>
        </main>
      </div>
    </DataProvider>
  )
}
