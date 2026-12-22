// Supabase palsu di memori HANYA untuk pengujian logika frontend (guard, form, alur UI).
// Ini BUKAN pengganti uji RLS — itu diuji terpisah di supabase/tests/ pada PostgreSQL.
let counter = 0
const uid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`

export function makeUser(role = 'student', over = {}) {
  const id = over.id || uid()
  return { id, email: over.email || `${role}-${id.slice(-4)}@kampus.test`, full_name: over.full_name || (role === 'admin' ? 'Admin Uji' : 'Siti Mahasiswa'), role }
}

export const sched = (over = {}) => ({
  id: uid(), group_name: 'I-PAI-A', day: 'Senin', start_time: '08:00:00', end_time: '08:50:00',
  room: 'E101', course: 'Pancasila', source_page: 3, verified: false, verification_note: null, ...over,
})

export function createFake({ user = null, users = [], tables = {}, failures = {}, latency = {}, confirmEmail = true } = {}) {
  const db = {
    profiles: [], schedules: [], class_groups: [], reports: [],
    ...Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.map((r) => ({ ...r }))])),
  }
  if (user) db.profiles.push({ id: user.id, full_name: user.full_name, email: user.email, role: user.role })
  const registry = new Map(users.map((u) => [u.email, { ...u, password: u.password || 'Rahasia123', confirmed: u.confirmed !== false }]))
  const listeners = new Set()
  const calls = []
  let session = user ? { user: { id: user.id, email: user.email } } : null
  const emit = (event) => listeners.forEach((cb) => cb(event, session))

  class Query {
    constructor(table) { this.table = table; this.op = 'select'; this.filters = []; this.patch = null; this.selectCols = '*'; this.rangeArgs = null; this.limitN = null; this.orderBy = null; this.single_ = null; this.opts = null }
    select(cols = '*') { this.selectCols = cols; return this }
    insert(row) { this.op = 'insert'; this.patch = row; return this }
    upsert(row, opts) { this.op = 'upsert'; this.patch = row; this.opts = opts; return this }
    update(patch) { this.op = 'update'; this.patch = patch; return this }
    delete() { this.op = 'delete'; return this }
    eq(col, val) { this.filters.push([col, val]); return this }
    order(col, o) { this.orderBy = [col, o?.ascending !== false]; return this }
    range(a, b) { this.rangeArgs = [a, b]; return this }
    limit(n) { this.limitN = n; return this }
    maybeSingle() { this.single_ = 'maybe'; return this }
    single() { this.single_ = 'one'; return this }
    then(resolve, reject) {
      const wait = latency[`${this.table}.${this.op}`] || 0
      const run = () => this.exec()
      return (wait ? new Promise((r) => setTimeout(() => r(run()), wait)) : Promise.resolve(run())).then(resolve, reject)
    }
    exec() {
      calls.push({ table: this.table, op: this.op, patch: this.patch, filters: [...this.filters], select: this.selectCols })
      const f = failures[`${this.table}.${this.op}`]
      if (f && f !== 'zero') return { data: null, error: typeof f === 'string' ? { message: f } : f }
      const rows = db[this.table]
      const match = (r) => this.filters.every(([c, v]) => r[c] === v)
      let data
      if (this.op === 'insert') {
        const list = Array.isArray(this.patch) ? this.patch : [this.patch]
        const made = list.map((r) => ({ id: uid(), status: 'pending', admin_note: null, reviewed_at: null, created_at: new Date().toISOString(), ...r }))
        rows.push(...made); data = made
      } else if (this.op === 'upsert') {
        const key = this.opts?.onConflict || 'id'
        if (!rows.some((r) => r[key] === this.patch[key])) rows.push({ ...this.patch })
        data = []
      } else if (this.op === 'update') {
        const hit = f === 'zero' ? [] : rows.filter(match)
        hit.forEach((r) => Object.assign(r, this.patch)); data = hit.map((r) => ({ ...r }))
      } else if (this.op === 'delete') {
        const hit = f === 'zero' ? [] : rows.filter(match)
        db[this.table] = rows.filter((r) => !hit.includes(r)); data = hit
      } else {
        data = rows.filter(match).map((r) => ({ ...r }))
        if (this.table === 'reports' && /profiles\(/.test(this.selectCols)) {
          data = data.map((r) => ({ ...r, profiles: (() => { const p = db.profiles.find((x) => x.id === r.user_id); return p ? { full_name: p.full_name, email: p.email } : null })() }))
        }
        if (this.orderBy) { const [c, asc] = this.orderBy; data.sort((a, b) => (String(a[c]) > String(b[c]) ? 1 : -1) * (asc ? 1 : -1)) }
        if (this.rangeArgs) data = data.slice(this.rangeArgs[0], this.rangeArgs[1] + 1)
        if (this.limitN) data = data.slice(0, this.limitN)
      }
      if (this.single_) {
        if (data.length === 0) return this.single_ === 'maybe' ? { data: null, error: null } : { data: null, error: { code: 'PGRST116', message: 'no rows' } }
        return { data: data[0], error: null }
      }
      return { data, error: null }
    }
  }

  const client = {
    calls,
    db,
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: (cb) => { listeners.add(cb); return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } } },
      signInWithPassword: async ({ email, password }) => {
        calls.push({ auth: 'signIn', email })
        const u = registry.get(email)
        if (!u || u.password !== password) return { data: null, error: { code: 'invalid_credentials', message: 'Invalid login credentials', status: 400 } }
        if (!u.confirmed) return { data: null, error: { code: 'email_not_confirmed', message: 'Email not confirmed', status: 400 } }
        if (!db.profiles.some((p) => p.id === u.id)) db.profiles.push({ id: u.id, full_name: u.full_name, email: u.email, role: u.role })
        session = { user: { id: u.id, email: u.email } }
        emit('SIGNED_IN')
        return { data: { session }, error: null }
      },
      signUp: async (args) => {
        calls.push({ auth: 'signUp', args })
        if (registry.has(args.email)) return { data: { user: { identities: [] }, session: null }, error: null }
        return { data: { user: { identities: [{}] }, session: confirmEmail ? null : { user: { id: uid() } } }, error: null }
      },
      signOut: async () => { calls.push({ auth: 'signOut' }); session = null; emit('SIGNED_OUT'); return { error: null } },
      resetPasswordForEmail: async (email, opts) => { calls.push({ auth: 'reset', email, opts }); return { data: {}, error: null } },
      resend: async (args) => { calls.push({ auth: 'resend', args }); return { error: null } },
      updateUser: async (args) => { calls.push({ auth: 'updateUser', args }); return { error: null } },
    },
    from: (table) => new Query(table),
    // Alat uji: mensimulasikan token kedaluwarsa / dicabut dari server.
    // Mensimulasikan klik tautan reset dari email: sesi recovery + event PASSWORD_RECOVERY.
    emitRecovery: (u) => { session = { user: { id: u.id, email: u.email } }; if (!db.profiles.some((p) => p.id === u.id)) db.profiles.push({ id: u.id, full_name: u.full_name, email: u.email, role: u.role }); emit('PASSWORD_RECOVERY') },
    expireSession: () => { session = null; emit('SIGNED_OUT') },
  }
  return client
}
