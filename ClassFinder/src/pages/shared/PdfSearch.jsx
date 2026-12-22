import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, FileText, Search } from 'lucide-react'
import { Empty, ErrorState, SkeletonRows } from '../../components/ui.jsx'

const LIMIT = 30

/** Indeks teks PDF sumber (dokumen statis, bukan data pengguna) dimuat malas agar bundel awal kecil. */
export default function PdfSearch() {
  const [params, setParams] = useSearchParams()
  const [pages, setPages] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const query = params.get('q') || ''
  const selected = params.get('page') || ''

  useEffect(() => {
    let live = true
    setError(''); setPages(null)
    import('../../../data/pages.json')
      .then((m) => { if (live) setPages(m.default) })
      .catch(() => { if (live) setError('Indeks dokumen PDF gagal dimuat. Periksa koneksi lalu coba lagi.') })
    return () => { live = false }
  }, [attempt])

  const setParam = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v); else next.delete(k)
    setParams(next, { replace: true })
  }

  const results = useMemo(() => {
    if (!pages) return []
    const q = query.toLowerCase()
    return pages.filter((p) => (!selected || String(p.page) === selected) && (!q || (p.text || '').toLowerCase().includes(q)))
  }, [pages, query, selected])

  return (
    <section className="panel">
      <div className="sectionhead">
        <div><h2>Penelusuran dokumen jadwal</h2><p>Cari teks hasil ekstraksi atau pilih halaman PDF untuk ditelusuri.</p></div>
        <a className="outline" href="/docs/sumber-jadwal-2026-2027.pdf" download><Download size={16} aria-hidden="true" /> Unduh PDF sumber</a>
      </div>
      {error && <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {!error && !pages && <SkeletonRows rows={4} />}
      {pages && (
        <>
          <div className="filters">
            <label className="searchbox"><Search aria-hidden="true" />
              <input aria-label="Cari teks PDF" placeholder="Cari teks di halaman PDF…" value={query} onChange={(e) => setParam('q', e.target.value)} />
            </label>
            <select aria-label="Pilih halaman PDF" value={selected} onChange={(e) => setParam('page', e.target.value)}>
              <option value="">Semua halaman</option>
              {pages.map((p) => <option key={p.page} value={String(p.page)}>Halaman {p.page} — {p.group}</option>)}
            </select>
          </div>
          <div className="pages">
            {results.slice(0, LIMIT).map((p) => (
              <details key={p.page} open={selected === String(p.page)}>
                <summary>Halaman {p.page} · {p.group}</summary>
                <pre>{p.text}</pre>
              </details>
            ))}
            {results.length === 0 && <Empty icon={FileText} title="Teks tidak ditemukan">Ubah kata kunci atau filter halaman.</Empty>}
          </div>
          {results.length > LIMIT && <p className="hint">Menampilkan {LIMIT} halaman pertama dari {results.length}. Persempit pencarian untuk hasil yang lebih spesifik.</p>}
        </>
      )}
    </section>
  )
}
