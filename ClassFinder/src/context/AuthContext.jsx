import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { isSessionError, mapAuthError, mapDbError } from '../lib/validation.js'

const AuthContext = createContext(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}

/**
 * Sumber kebenaran role = tabel `profiles` (server). user_metadata TIDAK PERNAH dipakai untuk role.
 * Callback onAuthStateChange hanya menyimpan session (tanpa memanggil Supabase di dalamnya,
 * untuk menghindari deadlock); profil dimuat oleh efek terpisah.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [initializing, setInitializing] = useState(true)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [expired, setExpired] = useState(false)
  // Tautan reset password dari email membawa type=recovery (hash) dan memicu event PASSWORD_RECOVERY.
  const [recovery, setRecovery] = useState(() => typeof window !== 'undefined' && /type=recovery/.test(window.location.hash))
  const manualSignOut = useRef(false)
  const hadSession = useRef(false)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setProfileError(mapAuthError(error))
      hadSession.current = Boolean(data?.session)
      setSession(data?.session ?? null)
      setInitializing(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') {
        setRecovery(false)
        // SIGNED_OUT tanpa aksi logout dari pengguna = sesi kedaluwarsa / dicabut.
        if (hadSession.current && !manualSignOut.current) setExpired(true)
        manualSignOut.current = false
        hadSession.current = false
        setProfile(null)
        setProfileError('')
      } else if (next) {
        hadSession.current = true
        setExpired(false)
      }
      setSession(next ?? null)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id ?? null
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!userId) {
      setProfile(null)
      return undefined
    }
    let cancelled = false
    setProfileError('')
    supabase
      .from('profiles')
      .select('id, full_name, email, role')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          if (isSessionError(error)) {
            setExpired(true)
            supabase.auth.signOut().catch(() => {})
          }
          setProfile(null)
          setProfileError(mapDbError(error))
        } else if (!data) {
          setProfile(null)
          setProfileError('Profil akun tidak ditemukan. Hubungi admin atau coba daftar ulang.')
        } else {
          setProfile(data)
        }
      })
    return () => {
      cancelled = true
    }
  }, [userId, reloadTick])

  const signIn = useCallback(async (email, password) => {
    setExpired(false)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) return { error, message: mapAuthError(error), needsVerification: error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message || '') }
    return { error: null }
  }, [])

  const signUp = useCallback(async ({ fullName, email, password }) => {
    setExpired(false)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin + '/login' },
    })
    if (error) return { error, message: mapAuthError(error) }
    // Email sudah terdaftar & konfirmasi aktif: Supabase mengembalikan user tanpa identities.
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { error: { code: 'user_already_exists' }, message: mapAuthError({ code: 'user_already_exists' }) }
    }
    return { error: null, needsConfirmation: !data?.session }
  }, [])

  const requestPasswordReset = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/reset-password' })
    return error ? { error, message: mapAuthError(error) } : { error: null }
  }, [])

  const resendVerification = useCallback(async (email) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() })
    return error ? { error, message: mapAuthError(error) } : { error: null }
  }, [])

  const signOut = useCallback(async () => {
    manualSignOut.current = true
    setExpired(false)
    const { error } = await supabase.auth.signOut()
    if (error) {
      // Paksa bersih di sisi klien walau server gagal dijangkau.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
      manualSignOut.current = false
    }
    setProfile(null)
    setSession(null)
  }, [])

  const updateFullName = useCallback(async (name) => {
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', userId)
    if (error) return { error, message: mapDbError(error) }
    setReloadTick((n) => n + 1)
    return { error: null }
  }, [userId])

  const updatePassword = useCallback(async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    return error ? { error, message: mapAuthError(error) } : { error: null }
  }, [])

  const handleApiError = useCallback((error) => {
    if (isSessionError(error?.original ?? error)) {
      setExpired(true)
      supabase.auth.signOut().catch(() => {})
    }
  }, [])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    role: profile?.role ?? null,
    loading: initializing || (Boolean(userId) && !profile && !profileError),
    profileError,
    expired,
    signIn,
    signUp,
    signOut,
    resendVerification,
    requestPasswordReset,
    recovery,
    updateFullName,
    updatePassword,
    handleApiError,
    retryProfile: () => setReloadTick((n) => n + 1),
  }), [session, profile, initializing, userId, profileError, expired, signIn, signUp, signOut, resendVerification, requestPasswordReset, recovery, updateFullName, updatePassword, handleApiError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
