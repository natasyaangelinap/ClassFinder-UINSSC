import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

// Seluruh pengujian memakai Supabase palsu (lihat fakeSupabase.js); tidak ada panggilan jaringan.
vi.mock('../lib/supabase.js', async () => {
  const { holder } = await import('./holder.js')
  const actual = await vi.importActual('../lib/supabase.js')
  return {
    isForbiddenKey: actual.isForbiddenKey,
    get configProblem() { return holder.configProblem },
    get isConfigured() { return holder.configProblem === null },
    supabase: new Proxy({}, { get: (_, key) => holder.client?.[key] }),
  }
})

afterEach(() => {
  cleanup()
  window.history.pushState({}, '', '/')
})
