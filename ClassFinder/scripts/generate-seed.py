#!/usr/bin/env python3
"""Membuat ulang supabase/002_seed.sql dari data/schedule.source.json (hasil ekstraksi PDF).
Pemakaian: python3 scripts/generate-seed.py
"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((root / 'data' / 'schedule.source.json').read_text(encoding='utf-8'))
q = lambda s: "'" + s.replace("'", "''") + "'"
out = ["-- ClassFinder — data awal jadwal (hasil ekstraksi PDF sumber 2026–2027).",
       "-- Jalankan SETELAH 001_schema_and_rls.sql. Aman dijalankan ulang (ON CONFLICT DO NOTHING).",
       "-- SEMUA baris ditandai verified = false: data berasal dari ekstraksi otomatis dan hanya",
       "-- memuat satu slot jam per baris, sehingga nama mata kuliah/jam selesai/ruang perlu dicocokkan",
       "-- manual dengan PDF sumber oleh admin sebelum ditandai terverifikasi.", "",
       "insert into public.class_groups (name) values"]
out.append(",\n".join(f"  ({q(g)})" for g in d['groups']) + "\non conflict (name) do nothing;\n")
out.append("insert into public.schedules (group_name, day, start_time, end_time, room, course, source_page, verified, verification_note) values")
rows = []
for e in d['entries']:
    s, t = [x.strip() for x in e['time'].split('-')]
    note = f"Hasil ekstraksi PDF hlm. {e['page']}; hanya satu slot jam terbaca, cocokkan jam selesai & nama mata kuliah dengan PDF."
    rows.append(f"  ({q(e['group'])}, {q(e['day'])}, {q(s)}, {q(t)}, {q(e['room'].strip())}, {q(e['course'].strip())}, {e['page']}, false, {q(note)})")
out.append(",\n".join(rows) + "\non conflict do nothing;")
(root / 'supabase' / '002_seed.sql').write_text("\n".join(out) + "\n", encoding='utf-8')
print(len(rows), 'jadwal,', len(d['groups']), 'kelompok')
