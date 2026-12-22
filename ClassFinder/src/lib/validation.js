import { DAYS, REPORT_REASONS, WEEKDAYS_ID } from './constants.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const GROUP_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/

export function validateEmail(value) {
  const v = (value || '').trim()
  if (!v) return 'Email wajib diisi.'
  if (v.length > 254 || !EMAIL_RE.test(v)) return 'Format email tidak valid.'
  return ''
}

export function validatePassword(value) {
  const v = value || ''
  if (!v) return 'Password wajib diisi.'
  if (v.length < 8) return 'Password minimal 8 karakter.'
  if (v.length > 72) return 'Password maksimal 72 karakter.'
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Password harus mengandung huruf dan angka.'
  return ''
}

export function validateFullName(value) {
  const v = (value || '').trim()
  if (v.length < 2) return 'Nama minimal 2 karakter.'
  if (v.length > 100) return 'Nama maksimal 100 karakter.'
  return ''
}

/** "08:00:00" -> "08:00" */
export function trimTime(value) {
  return typeof value === 'string' ? value.slice(0, 5) : ''
}

export function toMinutes(value) {
  const m = /^(\d{2}):(\d{2})/.exec(value || '')
  if (!m) return NaN
  const h = Number(m[1]); const mm = Number(m[2])
  if (h > 23 || mm > 59) return NaN
  return h * 60 + mm
}

export function timeRange(start, end) {
  return `${trimTime(start)} - ${trimTime(end)}`
}

export function weekdayName(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return ''
  const d = new Date(`${dateStr}T12:00:00`)
  return Number.isNaN(d.getTime()) ? '' : WEEKDAYS_ID[d.getDay()]
}

/** Tanggal lokal (YYYY-MM-DD) tanpa pergeseran zona waktu. */
export function localDateString(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

export function validateSchedule(f) {
  const e = {}
  const group = (f.group || '').trim()
  if (!group) e.group = 'Kelompok kelas wajib diisi.'
  else if (!GROUP_RE.test(group)) e.group = 'Kelompok 2–40 karakter (huruf, angka, spasi, titik, strip).'
  if (!DAYS.includes(f.day)) e.day = 'Pilih hari yang valid.'
  const s = toMinutes(f.start); const en = toMinutes(f.end)
  if (Number.isNaN(s)) e.start = 'Jam mulai wajib diisi.'
  if (Number.isNaN(en)) e.end = 'Jam selesai wajib diisi.'
  if (!e.start && !e.end && en <= s) e.end = 'Jam selesai harus setelah jam mulai.'
  const room = (f.room || '').trim()
  if (!room) e.room = 'Ruang wajib diisi.'
  else if (room.length > 60) e.room = 'Ruang maksimal 60 karakter.'
  const course = (f.course || '').trim()
  if (!course) e.course = 'Mata kuliah wajib diisi.'
  else if (course.length > 200) e.course = 'Mata kuliah maksimal 200 karakter.'
  if (f.page !== '' && f.page != null) {
    const n = Number(f.page)
    if (!Number.isInteger(n) || n < 1 || n > 9999) e.page = 'Halaman PDF harus bilangan bulat positif.'
  }
  return e
}

export function validateReport(f, rooms, today = localDateString()) {
  const e = {}
  if (!f.room) e.room = 'Pilih ruang.'
  else if (rooms && !rooms.includes(f.room)) e.room = 'Ruang tidak dikenali.'
  if (!f.date) e.date = 'Tanggal wajib diisi.'
  else if (!weekdayName(f.date)) e.date = 'Tanggal tidak valid.'
  else {
    const diff = Math.round((new Date(`${f.date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000)
    if (Math.abs(diff) > 30) e.date = 'Tanggal harus dalam rentang 30 hari dari hari ini.'
  }
  const s = toMinutes(f.start); const en = toMinutes(f.end)
  if (Number.isNaN(s)) e.start = 'Jam mulai wajib diisi.'
  if (Number.isNaN(en)) e.end = 'Jam selesai wajib diisi.'
  if (!e.start && !e.end && en <= s) e.end = 'Jam selesai harus setelah jam mulai.'
  if (!REPORT_REASONS.includes(f.reason)) e.reason = 'Pilih alasan yang valid.'
  if ((f.detail || '').length > 1000) e.detail = 'Keterangan maksimal 1000 karakter.'
  return e
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0
}

/** Pesan error Supabase Auth -> bahasa Indonesia yang informatif. */
export function mapAuthError(error) {
  const msg = (error?.message || '').toLowerCase()
  const code = error?.code || ''
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Email belum diverifikasi. Buka email Anda dan klik tautan verifikasi.'
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Email atau password salah.'
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk.'
  }
  if (code === 'weak_password' || msg.includes('password should be')) {
    return 'Password terlalu lemah. Gunakan minimal 8 karakter dengan huruf dan angka.'
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || msg.includes('rate limit') || error?.status === 429) {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
  }
  if (code === 'signup_disabled') return 'Pendaftaran akun baru sedang dinonaktifkan.'
  return 'Terjadi kesalahan saat memproses permintaan. Coba lagi.'
}

export function isSessionError(error) {
  if (!error) return false
  const msg = (error.message || '').toLowerCase()
  return error.code === 'PGRST301' || error.code === 'PGRST303' || msg.includes('jwt expired') || msg.includes('invalid jwt')
}

/** Pesan error database -> bahasa Indonesia. Pesan trigger kustom (berbahasa Indonesia) diteruskan. */
export function mapDbError(error) {
  if (!error) return ''
  const code = error.code || ''
  const msg = error.message || ''
  if (isSessionError(error)) return 'Sesi Anda berakhir. Silakan masuk kembali.'
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
  if (code === '23505') return 'Data yang sama sudah ada (duplikat).'
  if (code === '23503') return 'Data terkait tidak ditemukan atau masih dipakai.'
  if (code === '42501') {
    if (/[Hh]anya admin|tidak diizinkan|tidak dapat/.test(msg)) return msg
    return 'Anda tidak memiliki izin untuk tindakan ini.'
  }
  if (code === '23514') {
    if (/[a-z]/.test(msg) && !/violates check constraint/.test(msg)) return msg
    if (/reports_note_required/.test(msg)) return 'Catatan untuk pelapor wajib diisi (minimal 3 karakter).'
    if (/time_order/.test(msg)) return 'Jam selesai harus setelah jam mulai.'
    return 'Data tidak memenuhi aturan validasi.'
  }
  if (code === 'PGRST116') return 'Data tidak ditemukan atau sudah berubah. Muat ulang halaman.'
  return 'Terjadi kesalahan pada server. Coba lagi beberapa saat.'
}
