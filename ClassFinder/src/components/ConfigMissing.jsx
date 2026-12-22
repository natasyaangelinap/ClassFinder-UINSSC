import { Settings } from 'lucide-react'

export default function ConfigMissing({ problem }) {
  return (
    <div className="auth-screen">
      <div className="auth-card config-card" role="alert">
        <Settings className="auth-icon" aria-hidden="true" />
        <h1>Konfigurasi belum lengkap</h1>
        <p>{problem}</p>
        <ol className="config-steps">
          <li>Salin <code>.env.example</code> menjadi <code>.env</code> (lokal) atau isi Environment Variables di Vercel.</li>
          <li>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> dari Supabase → Project Settings → API.</li>
          <li>Jalankan ulang <code>npm run dev</code> / lakukan Redeploy.</li>
        </ol>
        <small className="hint">Jangan pernah memasukkan service role key atau secret key ke frontend.</small>
      </div>
    </div>
  )
}
