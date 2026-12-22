export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
export const WEEKDAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export const REPORT_REASONS = [
  'Terlihat tidak ada kegiatan',
  'Jadwal resmi tidak menunjukkan kelas',
  'Informasi jadwal kemungkinan berubah',
  'Lainnya',
]

export const REPORT_STATUS = {
  pending: { label: 'Menunggu verifikasi', tone: 'pending' },
  need_info: { label: 'Perlu informasi', tone: 'info' },
  verified: { label: 'Terverifikasi', tone: 'approved' },
  rejected: { label: 'Ditolak', tone: 'rejected' },
}

// Alur status yang juga ditegakkan oleh trigger database.
export const NEXT_STATUS = {
  pending: ['verified', 'need_info', 'rejected'],
  need_info: ['verified', 'rejected'],
  verified: [],
  rejected: [],
}

export const NOTE_REQUIRED_STATUS = ['need_info', 'rejected']
