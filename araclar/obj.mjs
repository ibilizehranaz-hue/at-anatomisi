// Basit OBJ okuyucu ve bağlı parça (connected component) bulucu.
import { readFileSync } from 'node:fs'

export function objOku(yol) {
  const metin = readFileSync(yol, 'utf8')
  const v = []
  const f = []
  for (const satir of metin.split('\n')) {
    if (satir.startsWith('v ')) {
      const p = satir.trim().split(/\s+/)
      v.push(+p[1], +p[2], +p[3])
    } else if (satir.startsWith('f ')) {
      const p = satir
        .trim()
        .split(/\s+/)
        .slice(1)
        .map((s) => parseInt(s.split('/')[0]) - 1)
      for (let i = 1; i + 1 < p.length; i++) f.push(p[0], p[i], p[i + 1])
    }
  }
  return { v: Float64Array.from(v), f: Uint32Array.from(f) }
}

// Köşeleri birbirine bağlı gruplara ayırır; her köşe için grup numarası döndürür
export function parcalar(ag) {
  const n = ag.v.length / 3
  const ebeveyn = new Int32Array(n).map((_, i) => i)
  const bul = (x) => {
    while (ebeveyn[x] !== x) {
      ebeveyn[x] = ebeveyn[ebeveyn[x]]
      x = ebeveyn[x]
    }
    return x
  }
  const birlestir = (a, b) => {
    a = bul(a)
    b = bul(b)
    if (a !== b) ebeveyn[b] = a
  }
  for (let i = 0; i < ag.f.length; i += 3) {
    birlestir(ag.f[i], ag.f[i + 1])
    birlestir(ag.f[i], ag.f[i + 2])
  }
  const kokler = new Map()
  const grup = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    const r = bul(i)
    if (!kokler.has(r)) kokler.set(r, kokler.size)
    grup[i] = kokler.get(r)
  }
  return { grup, sayi: kokler.size }
}

export function sinirKutusu(v) {
  const mn = [Infinity, Infinity, Infinity]
  const mx = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < v.length; i += 3)
    for (let k = 0; k < 3; k++) {
      mn[k] = Math.min(mn[k], v[i + k])
      mx[k] = Math.max(mx[k], v[i + k])
    }
  return { mn, mx }
}
