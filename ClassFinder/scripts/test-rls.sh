#!/usr/bin/env bash
# Menguji skema + RLS pada PostgreSQL lokal (butuh server postgres & akses superuser).
# Memakai shim `auth` (bukan Supabase asli). Pemakaian:  PGUSER=postgres bash scripts/test-rls.sh
set -euo pipefail
cd "$(dirname "$0")/../supabase"
DB=${DB:-cf_rls_test}
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f tests/00_auth_shim.sql -f 001_schema_and_rls.sql -f 002_seed.sql >/dev/null 2>&1
psql -q -d "$DB" -v ON_ERROR_STOP=0 -f tests/10_rls_tests.sql 2>&1 | grep -E "FAIL|pass \||^ +[0-9]+ \|" || true
psql -tA -d "$DB" -c "select count(*) filter (where not ok) from t.results" | grep -qx 0 && echo "SEMUA UJI RLS LULUS" || { echo "ADA UJI RLS GAGAL"; exit 1; }
