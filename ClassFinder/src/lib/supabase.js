import { createClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim()

/** Mendeteksi kunci rahasia yang SALAH dipasang di frontend (service role / secret key). */
export function isForbiddenKey(value) {
  if (!value) return false
  if (value.startsWith('sb_secret_')) return true
  const parts = value.split('.')
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
      return payload?.role === 'service_role'
    } catch {
      return false
    }
  }
  return false
}

export function getConfigProblem() {
  if (!url || !key) return 'VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY belum diisi.'
  if (!/^https?:\/\/[^\s]+$/.test(url)) return 'VITE_SUPABASE_URL tidak valid. Contoh: https://abcdefgh.supabase.co'
  if (isForbiddenKey(key)) {
    return 'Kunci rahasia (service role / secret key) terdeteksi di konfigurasi frontend. Hapus segera dan gunakan Publishable (anon) key.'
  }
  return null
}

export const configProblem = getConfigProblem()
export const isConfigured = configProblem === null

export const supabase = isConfigured
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
