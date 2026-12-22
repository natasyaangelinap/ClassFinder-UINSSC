# ClassFinder — Campus Space

Aplikasi pencarian jadwal kuliah & informasi ruang kampus. React + Vite, backend **Supabase** (Auth + PostgreSQL + Row Level Security), siap di-deploy ke **Vercel**.

Dua workspace terpisah:

| | Mahasiswa (`/app`) | Admin (`/admin`) |
|---|---|---|
| Jadwal | cari, filter, lihat (hanya baca) | cari + **tambah / edit / hapus / tandai terverifikasi** |
| Ruang & kelompok | direktori | direktori |
| PDF sumber | cari teks & unduh | cari teks & unduh |
| Laporan ruang | kirim laporan, lihat status & catatan admin miliknya | lihat semua, **verifikasi / minta info / tolak** |
| Akun | profil, ganti nama & password | profil, ganti nama & password |

Project Supabase yang dipakai: `https://adoguzsldyadyekbeuli.supabase.co` (sudah terisi di `.env`; tinggal mengisi Publishable key). Role disimpan di tabel `profiles` (server). Halaman login **tidak punya** pilihan role; admin hanya bisa dibuat lewat SQL Editor.

> **Status verifikasi:** skema + RLS diuji pada PostgreSQL 16 lokal (65 uji), logika UI diuji dengan Supabase palsu di memori (68 uji). **Belum diuji terhadap project Supabase sungguhan dan belum ada uji browser/E2E.** Lihat `QA-REPORT.md` dan `DEFECT-AUDIT.md`.

## 1. Setup Supabase (± 10 menit)

> **Project `adoguzsldyadyekbeuli` sudah disiapkan lewat integrasi Supabase**: langkah 2–3 di bawah (skema + seed) **sudah dijalankan**. Sisanya: langkah 4 (Redirect URLs), 5–6 (daftar akun lalu jadikan admin), dan deploy. Jangan jalankan 001/002 lagi di project ini kecuali perlu.

1. Buat project di <https://supabase.com>.
2. **SQL Editor → New query**, tempel isi **`supabase/001_schema_and_rls.sql`**, jalankan (Run).
3. Jalankan **`supabase/002_seed.sql`** → mengisi 162 kelompok kelas + 204 jadwal dari PDF sumber. Semua baris ditandai *belum diverifikasi* (lihat "Data jadwal" di bawah).
4. **Authentication → Providers → Email**: biarkan aktif. Disarankan mengaktifkan *Confirm email*. Atur **Authentication → URL Configuration**: *Site URL* = URL Vercel Anda (mis. `https://classfinder.vercel.app`), tambahkan di *Redirect URLs*: `http://localhost:5173/**` dan `https://DOMAIN-VERCEL-ANDA/**` (dibutuhkan untuk tautan verifikasi email dan reset password `/reset-password`).
5. Buka aplikasi, **daftar** akun Anda lewat halaman Registrasi (verifikasi email bila diaktifkan).
6. Jadikan akun itu admin: edit email di **`supabase/003_make_admin.sql`**, jalankan di SQL Editor. Ini satu-satunya jalur membuat admin.
7. **Project Settings → API**: salin **Project URL** dan **Publishable key** (atau *anon* key). Jangan salin *service_role*/*secret*.

## 2. Menjalankan lokal

```bash
cp .env.example .env      # isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev               # http://localhost:5173
```

Bila `.env` kosong, aplikasi menampilkan layar "Konfigurasi belum lengkap" (bukan layar kosong). Bila yang terpasang ternyata kunci rahasia (`service_role` / `sb_secret_`), aplikasi menolak berjalan.

## 3. Deploy ke Vercel

1. Push folder ini ke repository GitHub (`.env` sudah di-`.gitignore`).
2. Vercel → *Add New Project* → import repo. Framework: **Vite** (terdeteksi dari `vercel.json`).
3. **Settings → Environment Variables**: tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` (Production + Preview).
4. Deploy. Refresh di URL langsung (mis. `/admin/reports`) aman: `vercel.json` mengarahkan semua rute ke `index.html`.
5. Setelah domain final jadi, perbarui *Site URL* di Supabase (langkah 1.4).

## 4. Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server pengembangan |
| `npm run build` | build produksi → `dist/` |
| `npm run lint` | ESLint |
| `npm test` | 68 uji (Vitest + Testing Library) |
| `bash scripts/test-rls.sh` | uji skema + RLS pada PostgreSQL lokal (butuh server `postgres` & superuser; memakai shim `auth`, bukan Supabase asli) |
| `node scripts/check-contrast.mjs` | rasio kontras warna utama (WCAG) |
| `python3 scripts/generate-seed.py` | membuat ulang `002_seed.sql` dari `data/schedule.source.json` |

## 5. Keamanan — ringkas

- **Keamanan ada di database, bukan di React.** Semua tabel ber-RLS; route guard di frontend hanya soal pengalaman pengguna.
- `profiles.role` tidak bisa diubah lewat API oleh siapa pun (hak `UPDATE` hanya pada kolom `full_name`; ditambah trigger penjaga). Registrasi selalu menghasilkan `student`, `user_metadata` tidak pernah dipakai untuk role.
- Laporan: mahasiswa hanya bisa `INSERT` atas nama sendiri (kolom `status`, `admin_note`, `reviewed_*` tidak bisa diisi) dan hanya `SELECT` miliknya. Hanya admin yang bisa mengubah `status`/`admin_note`; alur status ditegakkan trigger; laporan tidak bisa dihapus (jejak audit).
- Jadwal: semua pengguna login boleh membaca; hanya admin yang boleh menulis. Pengguna anonim tidak punya akses ke tabel apa pun.
- Tidak ada `service_role` di frontend/repo. Tidak ada `localStorage` untuk data; sesi disimpan oleh Supabase Auth.
- Pembatasan: maks. 20 laporan *menunggu* per pengguna; tanggal laporan ±30 hari; nama ruang laporan harus ada di data jadwal (divalidasi trigger database).
- `vercel.json` memasang Content-Security-Policy yang mengizinkan hanya host Supabase di atas dan Google Fonts. Bila Anda memakai custom domain Supabase, tambahkan ke `connect-src`.

## 6. Data jadwal — perlu verifikasi manual

Jadwal berasal dari **ekstraksi otomatis PDF**. Setiap baris hanya memuat **satu slot jam (±50 menit)** sehingga jam selesai dan nama mata kuliah (beberapa terpotong, mis. "Fonologi Bahasa") bisa tidak lengkap. Karena itu 204 baris diberi `verified = false` dan tampil dengan label **Belum diverifikasi**. Admin memeriksa terhadap PDF sumber (`/admin/pdf`) lalu mengedit atau menekan ikon centang. Tidak ada nama dosen/ruang yang dikarang.

## 7. Struktur

```
src/            kode aplikasi (pages/auth|student|admin|shared, context, components, lib, test)
supabase/       001 skema+RLS, 002 seed, 003 jadikan admin, tests/ (uji RLS)
data/           pages.json (indeks teks PDF, dimuat malas) & schedule.source.json (sumber seed)
public/         logo, foto kampus, PDF sumber
scripts/        seed generator, uji RLS, cek kontras
```

## 8. Keterbatasan yang diketahui

Belum ada: uji E2E browser, rate-limit selain bawaan Supabase, balasan mahasiswa pada status "Perlu informasi" (mahasiswa membuat laporan baru). CSP belum pernah diuji di browser nyata. Rincian di `DEFECT-AUDIT.md`.


## Perubahan: verifikasi otomatis laporan

Untuk database yang sudah terpasang, jalankan `supabase/004_auto_verify_reports.sql` di Supabase SQL Editor. Laporan baru langsung berstatus `verified` saat dikirim oleh trigger database, tanpa verifikasi admin. Status ini berarti laporan diterima sistem, bukan konfirmasi faktual bahwa ruang kosong. Laporan lama tidak diubah. Untuk instalasi baru, skema `001_schema_and_rls.sql` sudah memakai logic ini.
