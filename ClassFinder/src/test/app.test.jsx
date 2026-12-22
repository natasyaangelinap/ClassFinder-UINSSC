import { act, screen, waitFor, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createFake, makeUser, sched } from './fakeSupabase.js'
import { renderAt } from './helpers.jsx'
import { localDateString } from '../lib/validation.js'

const student = makeUser('student')
const admin = makeUser('admin')
const base = () => [
  sched({ course: 'Pancasila', room: 'E101', day: 'Senin', group_name: 'I-PAI-A' }),
  sched({ course: 'Fonologi Bahasa', room: 'N 304', day: 'Selasa', group_name: 'I-TBINDO-A' }),
  sched({ course: 'Cyber Culture', room: 'Smart Class', day: 'Kamis', group_name: 'I-TBINDO-B', verified: true }),
]
const groups = [{ name: 'I-PAI-A' }, { name: 'I-TBINDO-A' }, { name: 'I-TBINDO-B' }]
const withTables = (opts) => createFake({ ...opts, tables: { schedules: base(), class_groups: groups, ...(opts.tables || {}) } })

describe('konfigurasi', () => {
  it('menampilkan pesan jelas (bukan layar kosong) saat env belum diisi', () => {
    renderAt('/', null, { configProblem: 'VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY belum diisi.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Konfigurasi belum lengkap')
    expect(screen.getByRole('alert')).toHaveTextContent('belum diisi')
  })
})

describe('proteksi route & role', () => {
  it('tanpa session: /app dan /admin diarahkan ke login', async () => {
    renderAt('/app', withTables({}))
    expect(await screen.findByRole('heading', { name: 'Masuk ke ClassFinder' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('tanpa session: /admin diarahkan ke login', async () => {
    renderAt('/admin/schedules', withTables({}))
    expect(await screen.findByRole('heading', { name: 'Masuk ke ClassFinder' })).toBeInTheDocument()
  })

  it('mahasiswa membuka /admin: akses ditolak, tanpa menu admin, tanpa query data admin', async () => {
    const client = withTables({ user: student })
    renderAt('/admin', client)
    expect(await screen.findByText('Akses ditolak')).toBeInTheDocument()
    expect(screen.queryByText('Kelola jadwal')).not.toBeInTheDocument()
    expect(screen.queryByText('Verifikasi laporan')).not.toBeInTheDocument()
    expect(client.calls.filter((c) => c.table === 'schedules' || c.table === 'reports')).toHaveLength(0)
  })

  it('mahasiswa membuka /admin/schedules lewat URL: tetap ditolak', async () => {
    renderAt('/admin/schedules', withTables({ user: student }))
    expect(await screen.findByText('Akses ditolak')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tambah jadwal/ })).not.toBeInTheDocument()
  })

  it('admin membuka /app: akses ditolak (workspace terpisah)', async () => {
    renderAt('/app/report', withTables({ user: admin }))
    expect(await screen.findByText('Akses ditolak')).toBeInTheDocument()
    expect(screen.queryByText('Laporkan ruang')).not.toBeInTheDocument()
  })

  it('/ mengarahkan mahasiswa ke /app dengan menu mahasiswa saja', async () => {
    renderAt('/', withTables({ user: student }))
    expect(await screen.findByText('Workspace mahasiswa')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    expect(within(nav).getByText('Laporkan ruang')).toBeInTheDocument()
    expect(within(nav).getByText('Status laporan saya')).toBeInTheDocument()
    expect(within(nav).queryByText('Kelola jadwal')).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/app')
  })

  it('/ mengarahkan admin ke /admin dengan menu admin saja', async () => {
    renderAt('/', withTables({ user: admin }))
    expect(await screen.findByText('Workspace admin')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    expect(within(nav).getByText('Kelola jadwal')).toBeInTheDocument()
    expect(within(nav).getByText('Verifikasi laporan')).toBeInTheDocument()
    expect(within(nav).queryByText('Laporkan ruang')).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/admin')
  })

  it('pengguna yang sudah login membuka /login diarahkan ke dashboard-nya', async () => {
    renderAt('/login', withTables({ user: admin }))
    expect(await screen.findByText('Workspace admin')).toBeInTheDocument()
  })

  it('profil gagal dimuat: tampil error + coba lagi, bukan dashboard', async () => {
    const client = withTables({ user: student, failures: { 'profiles.select': 'boom' } })
    renderAt('/app', client)
    expect(await screen.findByText('Akun tidak dapat dimuat')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument()
    expect(screen.queryByText('Workspace mahasiswa')).not.toBeInTheDocument()
  })

  it('halaman tidak dikenal menampilkan 404', async () => {
    renderAt('/tidak-ada', withTables({ user: student }))
    expect(await screen.findByText('Halaman tidak ditemukan')).toBeInTheDocument()
  })
})

describe('login', () => {
  const users = [
    { email: 'siti@kampus.test', password: 'Rahasia123', id: student.id, full_name: student.full_name, role: 'student' },
    { email: 'admin@kampus.test', password: 'Rahasia123', id: admin.id, full_name: admin.full_name, role: 'admin' },
    { email: 'belum@kampus.test', password: 'Rahasia123', id: 'x-1', full_name: 'Belum Verif', role: 'student', confirmed: false },
  ]

  it('tidak ada pilihan role di halaman login/registrasi', async () => {
    renderAt('/login', withTables({ users }))
    await screen.findByRole('heading', { name: 'Masuk ke ClassFinder' })
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByText(/admin demo/i)).not.toBeInTheDocument()
  })

  it('validasi form kosong tanpa memanggil server', async () => {
    const client = withTables({ users })
    renderAt('/login', client)
    await userEvent.click(await screen.findByRole('button', { name: 'Masuk' }))
    expect(screen.getByText('Email wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Password wajib diisi.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.auth === 'signIn')).toBe(false)
  })

  it('kredensial salah menampilkan pesan error', async () => {
    renderAt('/login', withTables({ users }))
    await userEvent.type(await screen.findByLabelText('Email'), 'siti@kampus.test')
    await userEvent.type(screen.getByLabelText('Password'), 'SalahBanget1')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByText('Email atau password salah.')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('login mahasiswa → /app', async () => {
    renderAt('/login', withTables({ users }))
    await userEvent.type(await screen.findByLabelText('Email'), 'siti@kampus.test')
    await userEvent.type(screen.getByLabelText('Password'), 'Rahasia123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByText('Workspace mahasiswa')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/app')
  })

  it('login admin → /admin', async () => {
    renderAt('/login', withTables({ users }))
    await userEvent.type(await screen.findByLabelText('Email'), 'admin@kampus.test')
    await userEvent.type(screen.getByLabelText('Password'), 'Rahasia123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByText('Workspace admin')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/admin')
  })

  it('akun belum terverifikasi: pesan + kirim ulang email', async () => {
    const client = withTables({ users })
    renderAt('/login', client)
    await userEvent.type(await screen.findByLabelText('Email'), 'belum@kampus.test')
    await userEvent.type(screen.getByLabelText('Password'), 'Rahasia123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByText(/Email belum diverifikasi/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Kirim ulang email verifikasi' }))
    expect(await screen.findByText(/Email verifikasi dikirim ulang/)).toBeInTheDocument()
    expect(client.calls.some((c) => c.auth === 'resend')).toBe(true)
  })

  it('logout kembali ke login tanpa pesan sesi berakhir', async () => {
    renderAt('/app', withTables({ user: student }))
    await userEvent.click(await screen.findByRole('button', { name: /Keluar/ }))
    expect(await screen.findByRole('heading', { name: 'Masuk ke ClassFinder' })).toBeInTheDocument()
    expect(screen.queryByText(/Sesi Anda telah berakhir/)).not.toBeInTheDocument()
  })

  it('sesi kedaluwarsa dari server → login dengan pemberitahuan', async () => {
    const client = withTables({ user: admin })
    renderAt('/admin', client)
    await screen.findByText('Workspace admin')
    act(() => client.expireSession())
    expect(await screen.findByText('Sesi Anda telah berakhir. Silakan masuk kembali.')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})

describe('registrasi', () => {
  const fill = async (v) => {
    await userEvent.type(await screen.findByLabelText('Nama lengkap'), v.name)
    await userEvent.type(screen.getByLabelText('Email'), v.email)
    await userEvent.type(screen.getByLabelText('Password'), v.pw)
    await userEvent.type(screen.getByLabelText('Ulangi password'), v.confirm ?? v.pw)
  }

  it('validasi: kosong, password lemah, konfirmasi berbeda', async () => {
    const client = withTables({})
    renderAt('/register', client)
    await userEvent.click(await screen.findByRole('button', { name: 'Daftar' }))
    expect(screen.getByText('Nama minimal 2 karakter.')).toBeInTheDocument()
    expect(screen.getByText('Email wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Password wajib diisi.')).toBeInTheDocument()
    await fill({ name: 'Budi', email: 'budi@kampus.test', pw: 'abc' })
    await userEvent.click(screen.getByRole('button', { name: 'Daftar' }))
    expect(await screen.findByText('Password minimal 8 karakter.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.auth === 'signUp')).toBe(false)
  })

  it('konfirmasi password berbeda ditolak', async () => {
    renderAt('/register', withTables({}))
    await fill({ name: 'Budi', email: 'budi@kampus.test', pw: 'Rahasia123', confirm: 'Rahasia124' })
    await userEvent.click(screen.getByRole('button', { name: 'Daftar' }))
    expect(await screen.findByText('Konfirmasi password tidak sama.')).toBeInTheDocument()
  })

  it('sukses: minta verifikasi email; payload TIDAK memuat role', async () => {
    const client = withTables({})
    renderAt('/register', client)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await fill({ name: 'Budi Santoso', email: 'budi@kampus.test', pw: 'Rahasia123' })
    await userEvent.click(screen.getByRole('button', { name: 'Daftar' }))
    expect(await screen.findByText('Periksa email Anda')).toBeInTheDocument()
    const call = client.calls.find((c) => c.auth === 'signUp')
    expect(call.args.options.data).toEqual({ full_name: 'Budi Santoso' })
    expect(JSON.stringify(call.args)).not.toMatch(/role|admin/i)
  })

  it('email sudah terdaftar → pesan jelas', async () => {
    const users = [{ email: 'ada@kampus.test', password: 'Rahasia123', id: 'u1', full_name: 'Ada', role: 'student' }]
    renderAt('/register', withTables({ users }))
    await fill({ name: 'Ada Lagi', email: 'ada@kampus.test', pw: 'Rahasia123' })
    await userEvent.click(screen.getByRole('button', { name: 'Daftar' }))
    expect(await screen.findByText('Email ini sudah terdaftar. Silakan masuk.')).toBeInTheDocument()
  })
})

describe('dashboard mahasiswa', () => {
  it('menampilkan jadwal dari database + penanda belum diverifikasi', async () => {
    renderAt('/app', withTables({ user: student }))
    expect(await screen.findByText('Pancasila')).toBeInTheDocument()
    expect(screen.getByText('3 hasil jadwal')).toBeInTheDocument()
    expect(screen.getAllByText('Belum diverifikasi')).toHaveLength(2)
  })

  it('pencarian, filter hari, filter via URL, dan keadaan kosong', async () => {
    renderAt('/app', withTables({ user: student }))
    await screen.findByText('Pancasila')
    await userEvent.type(screen.getByLabelText('Cari jadwal'), 'fonol')
    expect(screen.getByText('1 hasil jadwal')).toBeInTheDocument()
    expect(screen.queryByText('Pancasila')).not.toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Cari jadwal'))
    await userEvent.selectOptions(screen.getByLabelText('Filter hari'), 'Kamis')
    expect(screen.getByText('Cyber Culture')).toBeInTheDocument()
    expect(screen.getByText('1 hasil jadwal')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Cari jadwal'), 'zzzz')
    expect(screen.getByText('Jadwal tidak ditemukan')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Reset/ }))
    expect(screen.getByText('3 hasil jadwal')).toBeInTheDocument()
  })

  it('direktori ruang membuka jadwal terfilter', async () => {
    renderAt('/app/rooms', withTables({ user: student }))
    await userEvent.click(await screen.findByRole('link', { name: /N 304/ }))
    expect(await screen.findByText('Fonologi Bahasa')).toBeInTheDocument()
    expect(screen.getByText('1 hasil jadwal')).toBeInTheDocument()
  })

  it('error database ditampilkan apa adanya, tanpa data dummy', async () => {
    renderAt('/app', withTables({ user: student, failures: { 'schedules.select': 'boom' } }))
    expect(await screen.findByText('Data tidak dapat dimuat')).toBeInTheDocument()
    expect(screen.queryByText('Pancasila')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('tabel jadwal kosong → empty state', async () => {
    renderAt('/app', createFake({ user: student }))
    expect(await screen.findByText('Belum ada data jadwal')).toBeInTheDocument()
  })

  it('drawer navigasi mobile membuka dan menutup', async () => {
    renderAt('/app', withTables({ user: student }))
    await screen.findByText('Pancasila')
    const aside = document.querySelector('aside.sidebar')
    expect(aside).not.toHaveClass('mobile-open')
    await userEvent.click(screen.getByRole('button', { name: 'Buka navigasi' }))
    expect(aside).toHaveClass('mobile-open')
    await userEvent.keyboard('{Escape}')
    expect(aside).not.toHaveClass('mobile-open')
  })
})

describe('laporan mahasiswa', () => {
  const fillForm = async (end = '09:00') => {
    await userEvent.selectOptions(await screen.findByLabelText('Ruang'), 'E101')
    fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: localDateString() } })
    fireEvent.change(screen.getByLabelText('Jam mulai'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Jam selesai'), { target: { value: end } })
  }

  it('validasi form: kosong dan jam selesai sebelum jam mulai', async () => {
    const client = withTables({ user: student })
    renderAt('/app/report', client)
    await userEvent.click(await screen.findByRole('button', { name: /Kirim laporan/ }))
    expect(screen.getByText('Pilih ruang.')).toBeInTheDocument()
    expect(screen.getByText('Tanggal wajib diisi.')).toBeInTheDocument()
    await fillForm('07:00')
    await userEvent.click(screen.getByRole('button', { name: /Kirim laporan/ }))
    expect(await screen.findByText('Jam selesai harus setelah jam mulai.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.table === 'reports' && c.op === 'insert')).toBe(false)
  })

  it('kirim laporan: user_id dari session, tanpa status, dan tidak terkirim ganda', async () => {
    const client = withTables({ user: student, latency: { 'reports.insert': 80 } })
    renderAt('/app/report', client)
    await fillForm()
    await userEvent.dblClick(screen.getByRole('button', { name: /Kirim laporan/ }))
    expect(await screen.findByText(/Laporan terkirim/)).toBeInTheDocument()
    const inserts = client.calls.filter((c) => c.table === 'reports' && c.op === 'insert')
    expect(inserts).toHaveLength(1)
    expect(inserts[0].patch.user_id).toBe(student.id)
    expect(inserts[0].patch).not.toHaveProperty('status')
    expect(inserts[0].patch).not.toHaveProperty('admin_note')
    expect(client.db.reports).toHaveLength(1)
  })

  it('laporan duplikat dari server → pesan spesifik', async () => {
    const client = withTables({ user: student, failures: { 'reports.insert': { code: '23505', message: 'dup' } } })
    renderAt('/app/report', client)
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /Kirim laporan/ }))
    expect(await screen.findByText(/Laporan serupa sudah tercatat/)).toBeInTheDocument()
  })

  it('status laporan saya hanya menampilkan milik sendiri + catatan admin', async () => {
    const reports = [
      { id: 'r1', user_id: student.id, room: 'E101', report_date: '2026-12-20', start_time: '08:00:00', end_time: '09:00:00', reason: 'Lainnya', detail: null, status: 'rejected', admin_note: 'Ruang dipakai rapat dosen', created_at: '2026-12-20T01:00:00Z', reviewed_at: '2026-12-20T02:00:00Z' },
      { id: 'r2', user_id: 'orang-lain', room: 'F103', report_date: '2026-12-20', start_time: '08:00:00', end_time: '09:00:00', reason: 'Lainnya', detail: null, status: 'pending', admin_note: null, created_at: '2026-12-20T01:00:00Z' },
    ]
    const client = withTables({ user: student, tables: { reports } })
    renderAt('/app/my-reports', client)
    expect(await screen.findByText(/E101 · 2026-12-20/)).toBeInTheDocument()
    expect(screen.getByText('Ditolak')).toBeInTheDocument()
    expect(screen.getByText(/Ruang dipakai rapat dosen/)).toBeInTheDocument()
    expect(screen.queryByText(/F103/)).not.toBeInTheDocument()
    expect(client.calls.find((c) => c.table === 'reports').filters).toContainEqual(['user_id', student.id])
  })

  it('belum ada laporan → empty state', async () => {
    renderAt('/app/my-reports', withTables({ user: student }))
    expect(await screen.findByText('Belum ada laporan')).toBeInTheDocument()
  })
})

describe('dashboard admin: CRUD jadwal', () => {
  const open = async (client) => {
    renderAt('/admin/schedules', client)
    await screen.findByText('Pancasila')
  }

  it('tambah jadwal: validasi lalu tersimpan dan langsung tampil', async () => {
    const client = withTables({ user: admin })
    await open(client)
    await userEvent.click(screen.getByRole('button', { name: /Tambah jadwal/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah jadwal' }))
    expect(within(dialog).getByText('Kelompok kelas wajib diisi.')).toBeInTheDocument()
    expect(within(dialog).getByText('Ruang wajib diisi.')).toBeInTheDocument()
    expect(within(dialog).getByText('Mata kuliah wajib diisi.')).toBeInTheDocument()

    await userEvent.type(within(dialog).getByLabelText('Kelompok kelas'), 'V-PAI-B')
    await userEvent.type(within(dialog).getByLabelText('Ruang'), 'F202')
    await userEvent.type(within(dialog).getByLabelText('Mata kuliah'), 'Fikih Muamalah')
    fireEvent.change(within(dialog).getByLabelText('Jam selesai'), { target: { value: '07:00' } })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah jadwal' }))
    expect(within(dialog).getByText('Jam selesai harus setelah jam mulai.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.table === 'schedules' && c.op === 'insert')).toBe(false)

    fireEvent.change(within(dialog).getByLabelText('Jam selesai'), { target: { value: '09:40' } })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah jadwal' }))
    expect(await screen.findByText('Fikih Muamalah')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const ins = client.calls.find((c) => c.table === 'schedules' && c.op === 'insert')
    expect(ins.patch).toMatchObject({ group_name: 'V-PAI-B', room: 'F202', course: 'Fikih Muamalah', start_time: '08:00', end_time: '09:40' })
    expect(client.db.class_groups.some((g) => g.name === 'V-PAI-B')).toBe(true)
  })

  it('error dari database saat simpan ditampilkan di dalam dialog', async () => {
    const client = withTables({ user: admin, failures: { 'schedules.insert': { code: '23505', message: 'dup' } } })
    await open(client)
    await userEvent.click(screen.getByRole('button', { name: /Tambah jadwal/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Kelompok kelas'), 'I-PAI-A')
    await userEvent.type(within(dialog).getByLabelText('Ruang'), 'E101')
    await userEvent.type(within(dialog).getByLabelText('Mata kuliah'), 'Pancasila')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah jadwal' }))
    expect(await within(dialog).findByText(/duplikat/)).toBeInTheDocument()
  })

  it('edit jadwal', async () => {
    const client = withTables({ user: admin })
    await open(client)
    await userEvent.click(screen.getByRole('button', { name: 'Edit jadwal Pancasila I-PAI-A' }))
    const dialog = await screen.findByRole('dialog')
    const course = within(dialog).getByLabelText('Mata kuliah')
    await userEvent.clear(course)
    await userEvent.type(course, 'Pendidikan Pancasila')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan perubahan' }))
    expect(await screen.findByText('Pendidikan Pancasila')).toBeInTheDocument()
    const upd = client.calls.find((c) => c.table === 'schedules' && c.op === 'update')
    expect(upd.patch.course).toBe('Pendidikan Pancasila')
    expect(upd.filters[0][0]).toBe('id')
  })

  it('hapus jadwal memerlukan konfirmasi; batal tidak menghapus', async () => {
    const client = withTables({ user: admin })
    await open(client)
    await userEvent.click(screen.getByRole('button', { name: 'Hapus jadwal Pancasila I-PAI-A' }))
    let dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Hapus jadwal?')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByText('Pancasila')).toBeInTheDocument()
    expect(client.calls.some((c) => c.table === 'schedules' && c.op === 'delete')).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Hapus jadwal Pancasila I-PAI-A' }))
    dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hapus' }))
    await waitFor(() => expect(screen.queryByText('Pancasila')).not.toBeInTheDocument())
    expect(client.db.schedules).toHaveLength(2)
  })

  it('menandai jadwal terverifikasi', async () => {
    const client = withTables({ user: admin })
    await open(client)
    expect(screen.getAllByText('Belum diverifikasi')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Tandai terverifikasi: Pancasila' }))
    await waitFor(() => expect(screen.getAllByText('Belum diverifikasi')).toHaveLength(1))
  })

  it('dashboard admin: ringkasan angka dari database', async () => {
    const reports = [
      { id: 'r1', user_id: student.id, room: 'E101', report_date: '2026-12-20', start_time: '08:00:00', end_time: '09:00:00', reason: 'Lainnya', status: 'pending', created_at: '2026-12-20T01:00:00Z' },
    ]
    renderAt('/admin', withTables({ user: admin, tables: { reports, profiles: [{ id: student.id, full_name: 'Siti Mahasiswa', email: student.email, role: 'student' }] } }))
    expect(await screen.findByText('Ringkasan administrasi')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Laporan menunggu').nextElementSibling).toHaveTextContent('1'))
    expect(screen.getByText('Entri jadwal').nextElementSibling).toHaveTextContent('3')
    expect(await screen.findByText(/Pelapor: Siti Mahasiswa/)).toBeInTheDocument()
  })
})

describe('dashboard admin: laporan', () => {
  const pendingReport = { id: 'r1', user_id: student.id, room: 'E101', report_date: '2026-12-20', start_time: '08:00:00', end_time: '09:00:00', reason: 'Lainnya', detail: 'kosong', status: 'pending', admin_note: null, created_at: '2026-12-20T01:00:00Z' }
  const mk = (failures) => withTables({
    user: admin, failures,
    tables: { reports: [pendingReport], profiles: [{ id: student.id, full_name: 'Siti Mahasiswa', email: student.email, role: 'student' }] },
  })

  it('melihat laporan masuk beserta pelapor', async () => {
    renderAt('/admin/reports', mk())
    expect(await screen.findByText(/E101 · 2026-12-20/)).toBeInTheDocument()
    expect(screen.getByText(/Pelapor: Siti Mahasiswa/)).toBeInTheDocument()
  })

  it('minta info wajib dengan catatan, lalu status berubah dengan pengecekan status lama', async () => {
    const client = mk()
    renderAt('/admin/reports', client)
    await userEvent.click(await screen.findByRole('button', { name: /Minta info/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Minta info' }))
    expect(within(dialog).getByText(/Catatan untuk pelapor wajib diisi/)).toBeInTheDocument()
    expect(client.calls.some((c) => c.table === 'reports' && c.op === 'update')).toBe(false)
    await userEvent.type(within(dialog).getByRole('textbox'), 'Sebutkan jam pengamatan')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Minta info' }))
    await waitFor(() => expect(client.db.reports[0].status).toBe('need_info'))
    const upd = client.calls.find((c) => c.table === 'reports' && c.op === 'update')
    expect(upd.patch).toEqual({ status: 'need_info', admin_note: 'Sebutkan jam pengamatan' })
    expect(upd.filters).toEqual([['id', 'r1'], ['status', 'pending']])
  })

  it('verifikasi langsung tanpa catatan', async () => {
    const client = mk()
    renderAt('/admin/reports', client)
    await userEvent.click(await screen.findByRole('button', { name: /^Verifikasi$/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Verifikasi' }))
    await waitFor(() => expect(client.db.reports[0].status).toBe('verified'))
  })

  it('konflik (laporan sudah diubah admin lain) → pesan error, tidak menimpa', async () => {
    renderAt('/admin/reports', mk({ 'reports.update': 'zero' }))
    await userEvent.click(await screen.findByRole('button', { name: /^Verifikasi$/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Verifikasi' }))
    expect(await within(dialog).findByText(/sudah berubah/)).toBeInTheDocument()
  })

  it('tab status menyaring daftar dan empty state tampil', async () => {
    renderAt('/admin/reports', mk())
    await screen.findByText(/E101 · 2026-12-20/)
    await userEvent.click(screen.getByRole('tab', { name: /Ditolak/ }))
    expect(screen.getByText('Tidak ada laporan')).toBeInTheDocument()
  })
})

describe('profil', () => {
  it('mengubah nama memperbarui profil di database dan tidak menyentuh role', async () => {
    const client = withTables({ user: student })
    renderAt('/app/profile', client)
    const input = await screen.findByLabelText('Nama lengkap')
    await userEvent.clear(input)
    await userEvent.type(input, 'Siti Aminah')
    await userEvent.click(screen.getByRole('button', { name: /Simpan nama/ }))
    await waitFor(() => expect(client.db.profiles[0].full_name).toBe('Siti Aminah'))
    const upd = client.calls.find((c) => c.table === 'profiles' && c.op === 'update')
    expect(upd.patch).toEqual({ full_name: 'Siti Aminah' })
    expect(screen.getByText('Mahasiswa', { selector: '.tag' })).toBeInTheDocument()
  })

  it('ganti password tervalidasi', async () => {
    const client = withTables({ user: student })
    renderAt('/app/profile', client)
    await userEvent.type(await screen.findByLabelText('Password baru'), 'abc')
    await userEvent.click(screen.getByRole('button', { name: /Ganti password/ }))
    expect(screen.getByText('Password minimal 8 karakter.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.auth === 'updateUser')).toBe(false)
  })
})

describe('lupa & reset password', () => {
  it('lupa password: validasi email, lalu kirim tautan dengan redirect ke /reset-password', async () => {
    const client = withTables({})
    renderAt('/forgot', client)
    await userEvent.click(await screen.findByRole('button', { name: /Kirim tautan/ }))
    expect(screen.getByText('Email wajib diisi.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Email'), 'siti@kampus.test')
    await userEvent.click(screen.getByRole('button', { name: /Kirim tautan/ }))
    expect(await screen.findByText('Periksa email Anda')).toBeInTheDocument()
    const call = client.calls.find((c) => c.auth === 'reset')
    expect(call.email).toBe('siti@kampus.test')
    expect(call.opts.redirectTo).toMatch(/\/reset-password$/)
  })

  it('tautan login menuju lupa password', async () => {
    renderAt('/login', withTables({}))
    await userEvent.click(await screen.findByRole('link', { name: 'Lupa password?' }))
    expect(await screen.findByRole('heading', { name: 'Lupa password' })).toBeInTheDocument()
  })

  it('membuka /reset-password tanpa tautan recovery → pesan tidak valid', async () => {
    renderAt('/reset-password', withTables({}))
    expect(await screen.findByText('Tautan tidak valid')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Minta tautan baru' })).toBeInTheDocument()
  })

  it('sesi login biasa (bukan recovery) tidak boleh mengganti password lewat /reset-password', async () => {
    renderAt('/reset-password', withTables({ user: student }))
    expect(await screen.findByText('Tautan tidak valid')).toBeInTheDocument()
  })

  it('alur recovery: validasi, ganti password, keluar, kembali ke login', async () => {
    const client = withTables({})
    renderAt('/reset-password', client)
    await screen.findByText('Tautan tidak valid')
    act(() => client.emitRecovery(student))
    const field = await screen.findByLabelText('Password baru')
    await userEvent.type(field, 'abc')
    await userEvent.click(screen.getByRole('button', { name: /Simpan password/ }))
    expect(screen.getByText('Password minimal 8 karakter.')).toBeInTheDocument()
    expect(client.calls.some((c) => c.auth === 'updateUser')).toBe(false)
    await userEvent.clear(field)
    await userEvent.type(field, 'PasswordBaru1')
    await userEvent.type(screen.getByLabelText('Ulangi password baru'), 'PasswordBaru1')
    await userEvent.click(screen.getByRole('button', { name: /Simpan password/ }))
    expect(await screen.findByText(/Password berhasil diganti/)).toBeInTheDocument()
    expect(client.calls.find((c) => c.auth === 'updateUser').args).toEqual({ password: 'PasswordBaru1' })
    expect(client.calls.some((c) => c.auth === 'signOut')).toBe(true)
    expect(window.location.pathname).toBe('/login')
    expect(screen.queryByText(/Sesi Anda telah berakhir/)).not.toBeInTheDocument()
  })
})
