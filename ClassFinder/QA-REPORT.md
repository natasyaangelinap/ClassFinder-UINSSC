# ClassFinder — QA Report (v2.0.0)

Tanggal uji: 21 Des 2026. Semua angka di bawah berasal dari perintah yang benar-benar dijalankan di lingkungan pengerjaan (Node 22, PostgreSQL 16). Hal yang **tidak** dijalankan ditulis eksplisit.

## 1. Ringkasan

| Pemeriksaan | Hasil | Cakupan / batas |
|---|---|---|
| `npm ci` pada salinan bersih | Lulus | Lockfile konsisten |
| `npm run lint` | Lulus, 0 error 0 warning | ESLint 9 + react-hooks |
| `npm test` | **68/68 lulus** (2 berkas) | Supabase **palsu** di memori; tidak menguji jaringan/DB |
| `npm run build` | Lulus | Bundel utama ±474 kB (135 kB gzip), indeks PDF terpisah (dimuat malas) |
| Uji RLS `supabase/tests/10_rls_tests.sql` | **65/65 lulus** | PostgreSQL 16 biasa + shim `auth.uid()`/role; **bukan Supabase asli** |
| Migrasi dijalankan ulang | Lulus | 001 + 002 idempoten |
| `npm audit` (prod + dev) | 0 kerentanan | vitest 4, jsdom 31, react-router 7 |
| Kontras warna (`check-contrast.mjs`) | 29 pasangan lulus (teks ≥ 4.5:1, ikon ≥ 3:1) | Hanya pasangan terdaftar; tampilan visual belum dilihat di browser |
| Pencarian secret | Tidak ada `service_role`/secret di `src`, `dist`, `.env.example` (selain kode pendeteksi & komentar) | `grep` |
| Uji browser nyata / E2E / responsif visual | **Tidak dijalankan** | Tidak ada Chromium |
| Uji pada database Supabase asli | **Sebagian**: skema/RLS/seed + 13 uji keamanan lulus (§3b) | Alur Auth dari aplikasi belum diuji |
| Deployment Vercel | **Tidak dilakukan** | — |

## 2. Authorization / RLS (65 uji, DB lokal)

Penyerang disimulasikan sebagai `anon`, mahasiswa A, mahasiswa B, admin.

- **anon**: tidak bisa SELECT/INSERT pada `profiles`, `schedules`, `reports`; tidak bisa memanggil `is_admin()`.
- **Eskalasi role**: mahasiswa `UPDATE profiles SET role='admin'` → ditolak; ubah email → ditolak; admin lewat API ubah role → ditolak; registrasi dengan `raw_user_meta_data.role='admin'` → tetap `student`; fungsi trigger tidak bisa dipanggil via RPC.
- **Jadwal**: mahasiswa membaca 204 baris; INSERT ditolak (RLS), UPDATE/DELETE = 0 baris, data tetap utuh. Admin: tambah, ubah (+`updated_at`), hapus; jam terbalik, hari tidak valid, duplikat, kelompok tak dikenal → ditolak.
- **Laporan**: kirim atas nama sendiri OK; atas nama orang lain, menyisipkan `status`/`reviewed_by`, tanggal >30 hari, alasan di luar daftar, jam terbalik, duplikat → ditolak; B tidak melihat laporan A; pemilik tidak bisa mengubah status sendiri; tidak ada DELETE (pemilik maupun admin); admin tidak bisa mengubah isi laporan; catatan wajib untuk `need_info`/`rejected`; transisi status tak sah & status final → ditolak; kirim ulang setelah ditolak OK; batas 20 laporan menunggu; nama ruang yang tidak ada di jadwal ditolak.

## 3. UI/logika (68 uji, Supabase palsu)

Unit validasi (16): email, password, nama, jadwal, laporan (rentang tanggal), pemetaan error auth/DB, deteksi kunci rahasia.
Alur aplikasi (52): layar konfigurasi hilang; tanpa sesi → `/login`; mahasiswa→`/admin*` ditolak tanpa query data; admin→`/app*` ditolak; menu terpisah per role; profil gagal dimuat → error + coba lagi; 404; login valid/invalid/kosong/belum terverifikasi (+kirim ulang); logout vs sesi kedaluwarsa; registrasi (validasi, payload tanpa role, konfirmasi email, email sudah ada); pencarian/filter/URL-filter/empty/error tanpa data dummy; drawer mobile (class); form laporan (validasi, `user_id` dari sesi, tanpa `status`, anti double-submit, duplikat); status laporan hanya milik sendiri; CRUD jadwal admin (validasi, tambah, error DB, edit, hapus dengan konfirmasi/batal, tandai terverifikasi); dashboard admin; verifikasi laporan (catatan wajib, cek status lama, konflik); profil; lupa & reset password (5 uji).

## 3b. Uji langsung pada database Supabase asli (22 Des 2026)

Skema + RLS dan seed diterapkan lewat integrasi Supabase ke project `adoguzsldyadyekbeuli` (migrasi `classfinder_schema_and_rls`, `classfinder_seed_schedules`). Hasil verifikasi: 162 kelompok, 204 jadwal (semua `verified=false`), 52 ruang; RLS aktif di 4 tabel; 13 policy; 6 trigger; tidak ada jadwal dengan jam terbalik atau kelompok yatim.
Uji keamanan dijalankan di database asli di dalam transaksi yang di-rollback (13 pemeriksaan, semua sesuai harapan): metadata `role=admin` diabaikan; anon ditolak; mahasiswa membaca 204 jadwal; ubah role sendiri, insert jadwal, hapus laporan ditolak; update jadwal 0 baris; lapor atas nama orang lain dan ruang fiktif ditolak; pemilik tidak bisa mengubah status (0 baris); mahasiswa lain tidak melihat laporan (0 baris). Setelah uji: 0 pengguna/laporan tersisa.
Security advisor Supabase: 1 peringatan `is_admin()` dapat dipanggil `authenticated` — **disengaja** (dipakai policy; hanya mengembalikan status admin pemanggil).
**Masih belum diuji:** alur login/registrasi/email dari aplikasi ke Supabase (butuh browser & pengguna nyata).

## 4. Yang tidak tercakup

Tampilan visual di desktop/tablet/mobile, overflow horizontal sebenarnya, animasi, modal fokus di browser, email verifikasi nyata, refresh token nyata, perilaku PostgREST/Supabase asli (embedding `profiles(...)`, `upsert ... ignoreDuplicates`), performa, aksesibilitas dengan pembaca layar, Vercel.

## 5. Checklist wajib sebelum rilis (dikerjakan pemilik project)

0. Isi `VITE_SUPABASE_PUBLISHABLE_KEY` di `.env` (URL project sudah terisi). Tambahkan Redirect URLs (lihat README §1.4).
1. Jalankan 001 → 002 di SQL Editor tanpa error; `select count(*) from schedules` = 204.
2. Daftar akun A, B (verifikasi email bila aktif). Pastikan profil terbentuk dan `role = 'student'` di tabel `profiles`.
3. Jadikan A admin (003). Login A → `/admin`; login B → `/app`; B membuka `/admin` → "Akses ditolak".
4. Sebagai B kirim laporan; sebagai A verifikasi/tolak; B melihat status + catatan. Buka Network tab, coba `PATCH /rest/v1/profiles` dengan `role=admin` sebagai B → harus 403/ditolak.
5. Sebagai A tambah/edit/hapus jadwal; B refresh dan melihat perubahan.
6. Uji manual di HP (≤ 390 px): tidak ada geser horizontal, drawer menu bekerja, modal terbaca.
7. Uji lupa password: klik "Lupa password?", buka tautan dari email, ganti password, login ulang.
8. Setelah deploy: buka Console browser dan pastikan tidak ada pelanggaran CSP; refresh pada `/admin/reports`; cek Redirect URL email verifikasi mengarah ke domain Vercel.


## Perubahan logic laporan — verifikasi otomatis

Source diperbarui agar laporan baru langsung berstatus `verified` saat insert melalui trigger database. RLS insert policy disesuaikan, form mahasiswa menjelaskan verifikasi otomatis, dan halaman admin menjadi pemantauan laporan (filter default Semua), bukan antrean verifikasi. `reviewed_by` dan `reviewed_at` tetap NULL untuk laporan otomatis agar tidak mengklaim ada review admin. Status otomatis berarti diterima sistem, bukan bukti ruang kosong.

Untuk database Supabase yang sudah berjalan, jalankan `supabase/004_auto_verify_reports.sql`. Uji otomatis dan uji pada Supabase nyata perlu dijalankan ulang setelah migration ini; hasil QA sebelumnya tidak otomatis berlaku untuk perubahan terbaru.
