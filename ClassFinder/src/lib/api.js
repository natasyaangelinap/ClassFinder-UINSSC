import { supabase } from './supabase.js'
import { mapDbError, trimTime } from './validation.js'
import { DAYS } from './constants.js'

export class ApiError extends Error {
  constructor(error) {
    super(mapDbError(error))
    this.name = 'ApiError'
    this.original = error
  }
}

function unwrap({ data, error }) {
  if (error) throw new ApiError(error)
  return data
}

const PAGE = 1000

const dayIndex = (d) => DAYS.indexOf(d)

export function mapSchedule(r) {
  return {
    id: r.id,
    group: r.group_name,
    day: r.day,
    start: trimTime(r.start_time),
    end: trimTime(r.end_time),
    room: r.room,
    course: r.course,
    page: r.source_page,
    verified: r.verified,
    note: r.verification_note,
  }
}

/** Mengambil semua jadwal (melewati batas 1000 baris per request). */
export async function fetchAllSchedules() {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const data = unwrap(
      await supabase
        .from('schedules')
        .select('id, group_name, day, start_time, end_time, room, course, source_page, verified, verification_note')
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1),
    )
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows
    .map(mapSchedule)
    .sort((a, b) =>
      a.group.localeCompare(b.group) || dayIndex(a.day) - dayIndex(b.day) || a.start.localeCompare(b.start),
    )
}

export async function fetchGroups() {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const data = unwrap(
      await supabase.from('class_groups').select('name').order('name', { ascending: true }).range(from, from + PAGE - 1),
    )
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows.map((r) => r.name)
}

function schedulePayload(f) {
  return {
    group_name: f.group.trim(),
    day: f.day,
    start_time: f.start,
    end_time: f.end,
    room: f.room.trim(),
    course: f.course.trim(),
    source_page: f.page === '' || f.page == null ? null : Number(f.page),
    verified: Boolean(f.verified),
    verification_note: (f.note || '').trim() || null,
  }
}

export async function ensureGroup(name) {
  const { error } = await supabase
    .from('class_groups')
    .upsert({ name: name.trim() }, { onConflict: 'name', ignoreDuplicates: true })
  if (error) throw new ApiError(error)
}

export async function createSchedule(form) {
  await ensureGroup(form.group)
  unwrap(await supabase.from('schedules').insert(schedulePayload(form)))
}

export async function updateSchedule(id, form) {
  await ensureGroup(form.group)
  const data = unwrap(await supabase.from('schedules').update(schedulePayload(form)).eq('id', id).select('id'))
  if (!data || data.length === 0) throw new ApiError({ code: 'PGRST116', message: 'no rows' })
}

export async function setScheduleVerified(id, verified) {
  const data = unwrap(
    await supabase
      .from('schedules')
      .update({ verified, verification_note: verified ? null : undefined })
      .eq('id', id)
      .select('id'),
  )
  if (!data || data.length === 0) throw new ApiError({ code: 'PGRST116', message: 'no rows' })
}

export async function deleteSchedule(id) {
  const data = unwrap(await supabase.from('schedules').delete().eq('id', id).select('id'))
  if (!data || data.length === 0) throw new ApiError({ code: 'PGRST116', message: 'no rows' })
}

export function mapReport(r) {
  return {
    id: r.id,
    userId: r.user_id,
    room: r.room,
    date: r.report_date,
    start: trimTime(r.start_time),
    end: trimTime(r.end_time),
    reason: r.reason,
    detail: r.detail,
    status: r.status,
    adminNote: r.admin_note,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
    reporterName: r.profiles?.full_name || null,
    reporterEmail: r.profiles?.email || null,
  }
}

export async function createReport(userId, f) {
  unwrap(
    await supabase.from('reports').insert({
      user_id: userId,
      room: f.room,
      report_date: f.date,
      start_time: f.start,
      end_time: f.end,
      reason: f.reason,
      detail: (f.detail || '').trim() || null,
    }),
  )
}

export async function fetchMyReports(userId) {
  const data = unwrap(
    await supabase
      .from('reports')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200),
  )
  return data.map(mapReport)
}

export const ADMIN_REPORT_LIMIT = 500

export async function fetchAllReports() {
  const data = unwrap(
    await supabase
      .from('reports')
      .select('*, profiles(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(ADMIN_REPORT_LIMIT),
  )
  return data.map(mapReport)
}

/** Ubah status hanya jika status saat ini masih sama (mencegah menimpa perubahan admin lain). */
export async function reviewReport(id, fromStatus, status, adminNote) {
  const data = unwrap(
    await supabase
      .from('reports')
      .update({ status, admin_note: (adminNote || '').trim() || null })
      .eq('id', id)
      .eq('status', fromStatus)
      .select('id'),
  )
  if (!data || data.length === 0) throw new ApiError({ code: 'PGRST116', message: 'no rows' })
}
