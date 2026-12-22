import { describe, expect, it } from 'vitest'
import {
  hasErrors, isSessionError, mapAuthError, mapDbError, toMinutes, validateEmail, validateFullName, validatePassword,
  validateReport, validateSchedule, weekdayName,
} from '../lib/validation.js'
import { isForbiddenKey } from '../lib/supabase.js'

describe('validasi akun', () => {
  it('email', () => {
    expect(validateEmail('')).toMatch(/wajib/)
    expect(validateEmail('abc')).toMatch(/tidak valid/)
    expect(validateEmail('a@b')).toMatch(/tidak valid/)
    expect(validateEmail(' siti@kampus.ac.id ')).toBe('')
  })
  it('password', () => {
    expect(validatePassword('')).toMatch(/wajib/)
    expect(validatePassword('abc123')).toMatch(/minimal 8/)
    expect(validatePassword('abcdefgh')).toMatch(/huruf dan angka/)
    expect(validatePassword('12345678')).toMatch(/huruf dan angka/)
    expect(validatePassword('x'.repeat(73) + '1')).toMatch(/maksimal/)
    expect(validatePassword('Rahasia123')).toBe('')
  })
  it('nama', () => {
    expect(validateFullName(' A ')).toMatch(/minimal/)
    expect(validateFullName('x'.repeat(101))).toMatch(/maksimal/)
    expect(validateFullName('Siti')).toBe('')
  })
})

describe('validasi jadwal', () => {
  const ok = { group: 'I-PAI-A', day: 'Senin', start: '08:00', end: '09:40', room: 'E101', course: 'Pancasila', page: '' }
  it('valid', () => expect(hasErrors(validateSchedule(ok))).toBe(false))
  it('jam selesai harus setelah jam mulai', () => {
    expect(validateSchedule({ ...ok, end: '08:00' }).end).toMatch(/setelah/)
    expect(validateSchedule({ ...ok, end: '07:00' }).end).toMatch(/setelah/)
  })
  it('field wajib', () => {
    const e = validateSchedule({ group: '', day: 'Minggu', start: '', end: '', room: ' ', course: '', page: '' })
    expect(Object.keys(e).sort()).toEqual(['course', 'day', 'end', 'group', 'room', 'start'])
  })
  it('kelompok & halaman', () => {
    expect(validateSchedule({ ...ok, group: '<script>' }).group).toBeTruthy()
    expect(validateSchedule({ ...ok, page: '0' }).page).toBeTruthy()
    expect(validateSchedule({ ...ok, page: '2.5' }).page).toBeTruthy()
    expect(validateSchedule({ ...ok, page: '12' }).page).toBeUndefined()
  })
})

describe('validasi laporan', () => {
  const rooms = ['E101', 'E102']
  const base = { room: 'E101', date: '2026-12-21', start: '08:00', end: '09:00', reason: 'Lainnya', detail: '' }
  it('valid', () => expect(hasErrors(validateReport(base, rooms, '2026-12-21'))).toBe(false))
  it('ruang tidak dikenal / kosong', () => {
    expect(validateReport({ ...base, room: '' }, rooms, '2026-12-21').room).toBeTruthy()
    expect(validateReport({ ...base, room: 'XYZ' }, rooms, '2026-12-21').room).toMatch(/tidak dikenali/)
  })
  it('tanggal di luar 30 hari ditolak', () => {
    expect(validateReport({ ...base, date: '2027-03-01' }, rooms, '2026-12-21').date).toMatch(/30 hari/)
    expect(validateReport({ ...base, date: '2026-10-01' }, rooms, '2026-12-21').date).toMatch(/30 hari/)
    expect(validateReport({ ...base, date: '2026-12-31' }, rooms, '2026-12-21').date).toBeUndefined()
    expect(validateReport({ ...base, date: 'bukan' }, rooms, '2026-12-21').date).toBeTruthy()
  })
  it('jam & alasan & detail', () => {
    expect(validateReport({ ...base, end: '08:00' }, rooms, '2026-12-21').end).toBeTruthy()
    expect(validateReport({ ...base, reason: '<b>' }, rooms, '2026-12-21').reason).toBeTruthy()
    expect(validateReport({ ...base, detail: 'x'.repeat(1001) }, rooms, '2026-12-21').detail).toBeTruthy()
  })
})

describe('util', () => {
  it('waktu & hari', () => {
    expect(toMinutes('08:30')).toBe(510)
    expect(toMinutes('24:00')).toBeNaN()
    expect(toMinutes('')).toBeNaN()
    expect(weekdayName('2026-12-21')).toBe('Senin')
    expect(weekdayName('')).toBe('')
  })
  it('pesan error auth', () => {
    expect(mapAuthError({ code: 'invalid_credentials' })).toMatch(/salah/)
    expect(mapAuthError({ message: 'Email not confirmed' })).toMatch(/belum diverifikasi/)
    expect(mapAuthError({ message: 'Failed to fetch' })).toMatch(/terhubung/)
    expect(mapAuthError({ status: 429 })).toMatch(/Terlalu banyak/)
  })
  it('pesan error database', () => {
    expect(mapDbError({ code: '23505' })).toMatch(/duplikat/)
    expect(mapDbError({ code: '42501', message: 'permission denied for table x' })).toMatch(/izin/)
    expect(mapDbError({ code: '23514', message: 'Tanggal laporan harus dalam rentang 30 hari dari hari ini.' })).toMatch(/30 hari/)
    expect(mapDbError({ message: 'JWT expired', code: 'PGRST301' })).toMatch(/Sesi/)
    expect(isSessionError({ code: 'PGRST301' })).toBe(true)
    expect(isSessionError({ code: '23505' })).toBe(false)
  })
})

describe('deteksi kunci rahasia di frontend', () => {
  const jwt = (role) => `h.${btoa(JSON.stringify({ role })).replace(/=/g, '')}.s`
  it('menolak service_role & sb_secret_', () => {
    expect(isForbiddenKey(jwt('service_role'))).toBe(true)
    expect(isForbiddenKey('sb_secret_abc123')).toBe(true)
  })
  it('menerima anon & publishable', () => {
    expect(isForbiddenKey(jwt('anon'))).toBe(false)
    expect(isForbiddenKey('sb_publishable_abc123')).toBe(false)
    expect(isForbiddenKey('')).toBe(false)
  })
})
