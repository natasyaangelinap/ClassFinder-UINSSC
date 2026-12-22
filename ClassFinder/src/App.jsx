import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import {
  Building2, CalendarDays, ClipboardList, FileText, LayoutDashboard, PlusCircle, Search, ShieldCheck, UserCircle, Users,
} from 'lucide-react'
import { AuthProvider } from './context/AuthContext.jsx'
import { PublicOnly, RequireRole, RoleHome } from './components/Guards.jsx'
import Shell from './components/Shell.jsx'
import ConfigMissing from './components/ConfigMissing.jsx'
import { ToastProvider } from './components/ui.jsx'
import { configProblem } from './lib/supabase.js'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import Forgot from './pages/auth/Forgot.jsx'
import ResetPassword from './pages/auth/ResetPassword.jsx'
import { GroupDirectory, RoomDirectory } from './pages/shared/Directories.jsx'
import PdfSearch from './pages/shared/PdfSearch.jsx'
import Profile from './pages/shared/Profile.jsx'
import ScheduleSearch from './pages/student/ScheduleSearch.jsx'
import ReportForm from './pages/student/ReportForm.jsx'
import MyReports from './pages/student/MyReports.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import ManageSchedules from './pages/admin/ManageSchedules.jsx'
import ManageReports from './pages/admin/ManageReports.jsx'

export const studentNav = [
  { to: '/app', label: 'Pencarian jadwal', icon: Search, end: true },
  { to: '/app/rooms', label: 'Direktori ruang', icon: Building2 },
  { to: '/app/groups', label: 'Kelompok kelas', icon: Users },
  { to: '/app/pdf', label: 'Jadwal PDF', icon: FileText },
  { to: '/app/report', label: 'Laporkan ruang', icon: PlusCircle },
  { to: '/app/my-reports', label: 'Status laporan saya', icon: ShieldCheck },
  { to: '/app/profile', label: 'Profil & akun', icon: UserCircle },
]

export const adminNav = [
  { to: '/admin', label: 'Dashboard admin', icon: LayoutDashboard, end: true },
  { to: '/admin/schedules', label: 'Kelola jadwal', icon: CalendarDays },
  { to: '/admin/reports', label: 'Verifikasi laporan', icon: ClipboardList },
  { to: '/admin/rooms', label: 'Direktori ruang', icon: Building2 },
  { to: '/admin/groups', label: 'Kelompok kelas', icon: Users },
  { to: '/admin/pdf', label: 'Jadwal PDF', icon: FileText },
  { to: '/admin/profile', label: 'Profil & akun', icon: UserCircle },
]

function NotFound() {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>Halaman tidak ditemukan</h1>
        <p>Alamat yang Anda buka tidak tersedia.</p>
        <div className="form-actions center"><Link className="primary" to="/">Ke beranda</Link></div>
      </div>
    </div>
  )
}

export default function App() {
  if (configProblem) return <ConfigMissing problem={configProblem} />
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<RoleHome />} />
            <Route element={<PublicOnly />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot" element={<Forgot />} />
            </Route>
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route element={<RequireRole role="student" />}>
              <Route path="/app" element={<Shell variant="student" nav={studentNav} subtitle="Jelajahi jadwal kelas dan informasi ruang kampus." />}>
                <Route index element={<ScheduleSearch />} />
                <Route path="rooms" element={<RoomDirectory scheduleBase="/app" />} />
                <Route path="groups" element={<GroupDirectory scheduleBase="/app" />} />
                <Route path="pdf" element={<PdfSearch />} />
                <Route path="report" element={<ReportForm />} />
                <Route path="my-reports" element={<MyReports />} />
                <Route path="profile" element={<Profile />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>

            <Route element={<RequireRole role="admin" />}>
              <Route path="/admin" element={<Shell variant="admin" nav={adminNav} subtitle="Kelola jadwal dan tindak lanjuti laporan ruang mahasiswa." />}>
                <Route index element={<Dashboard />} />
                <Route path="schedules" element={<ManageSchedules />} />
                <Route path="reports" element={<ManageReports />} />
                <Route path="rooms" element={<RoomDirectory scheduleBase="/admin/schedules" />} />
                <Route path="groups" element={<GroupDirectory scheduleBase="/admin/schedules" />} />
                <Route path="pdf" element={<PdfSearch />} />
                <Route path="profile" element={<Profile />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
