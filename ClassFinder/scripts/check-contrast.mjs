// Menghitung rasio kontras WCAG untuk pasangan warna teks/latar utama di src/styles.css.
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const pairs = [
  // [nama, warna depan, warna belakang, minimum]  — teks 4.5:1, ikon/komponen UI 3:1
  ['Teks utama di atas putih', '#3f2236', '#ffffff', 4.5],
  ['Teks redup di atas putih', '#6b4560', '#ffffff', 4.5],
  ['Teks redup di atas blush-50', '#6b4560', '#fff7fb', 4.5],
  ['Judul rose-900 di atas putih', '#5a1c42', '#ffffff', 4.5],
  ['Link rose-700 di atas putih', '#9a2c6e', '#ffffff', 4.5],
  ['Tombol primer: teks gelap di atas pink-300', '#5a1c42', '#f2a3c7', 4.5],
  ['Tombol primer hover: teks gelap di atas pink-400', '#5a1c42', '#ea8db9', 4.5],
  ['Outline rose-800 di atas putih', '#7a2459', '#ffffff', 4.5],
  ['Sidebar: teks gelap di atas #fde4f0', '#5a1c42', '#fde4f0', 4.5],
  ['Sidebar: teks gelap di atas #f8cfe3', '#5a1c42', '#f8cfe3', 4.5],
  ['Sidebar: teks redup rose-800 di atas #f8cfe3', '#7a2459', '#f8cfe3', 4.5],
  ['Sidebar admin: teks gelap di atas #f3bad5', '#5a1c42', '#f3bad5', 4.5],
  ['Sidebar admin: teks redup di atas #f3bad5', '#7a2459', '#f3bad5', 4.5],
  ['Menu aktif: teks gelap di atas putih', '#5a1c42', '#ffffff', 4.5],
  ['Tab aktif: teks gelap di atas pink-300', '#5a1c42', '#f2a3c7', 4.5],
  ['Badge pending', '#6e4a00', '#fff1d6', 4.5],
  ['Badge verified', '#1b6141', '#dff5e8', 4.5],
  ['Badge need_info', '#33449a', '#e6ecff', 4.5],
  ['Badge rejected', '#8e2840', '#ffe3e8', 4.5],
  ['Tag rose-900 di atas blush-200', '#5a1c42', '#f8d3e6', 4.5],
  ['Tombol bahaya putih di atas danger', '#ffffff', '#a8203c', 4.5],
  ['Error teks danger di atas putih', '#a8203c', '#ffffff', 4.5],
  ['Notice error', '#8e2840', '#ffe3e8', 4.5],
  ['Notice success', '#1b6141', '#dff5e8', 4.5],
  ['Toast sukses putih di atas ok-fg', '#ffffff', '#1b6141', 4.5],
  ['IKON pink di atas putih', '#c2538f', '#ffffff', 3],
  ['IKON pink di atas blush-50', '#c2538f', '#fff7fb', 3],
  ['IKON sidebar di atas #fde4f0', '#b0357f', '#fde4f0', 3],
  ['IKON sidebar admin di atas #f3bad5', '#b0357f', '#f3bad5', 3],
]
let fail = 0
for (const [name, fg, bg, min] of pairs) {
  const r = ratio(fg, bg)
  const ok = r >= min
  if (!ok) fail++
  console.log(`${ok ? 'OK  ' : 'GAGAL'} ${r.toFixed(2).padStart(5)}:1  ${name}`)
}
console.log(fail ? `\n${fail} pasangan di bawah batas` : '\nSemua pasangan memenuhi batas (teks 4.5:1, ikon 3:1)')
process.exit(fail ? 1 : 0)
