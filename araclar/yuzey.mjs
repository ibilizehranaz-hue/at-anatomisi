// Bir yüzeye (deri ya da kemik) göre nokta ölçümü: noktanın yüzeyin dışında mı içinde mi olduğu.
// v: köşe konumları, n: dışa bakan normaller (düz Float dizileri).
// tasma(p): en yakın yüzey köşesine göre normal yönündeki uzaklık (artı = dışarıda). Yakında yüzey
// yoksa -1 döner (noktanın yüzeyden uzakta, içeride olduğu varsayılır).
export function yuzeyOlcer(v, n, H = 0.015) {
  const hucreler = new Map()
  const anahtar = (a, b, c) => a * 1e6 + b * 1e3 + c
  const hucre = (p, j) => Math.floor(p / H) + 300
  for (let i = 0; i < v.length / 3; i++) {
    const k = anahtar(hucre(v[i * 3]), hucre(v[i * 3 + 1]), hucre(v[i * 3 + 2]))
    if (!hucreler.has(k)) hucreler.set(k, [])
    hucreler.get(k).push(i)
  }
  const enYakin = (p, yaricap = 3) => {
    const [a, b, c] = [hucre(p[0]), hucre(p[1]), hucre(p[2])]
    let en = -1
    let enD = Infinity
    for (let r = 1; r <= yaricap && en < 0; r++)
      for (let x = -r; x <= r; x++)
        for (let y = -r; y <= r; y++)
          for (let z = -r; z <= r; z++)
            for (const i of hucreler.get(anahtar(a + x, b + y, c + z)) || []) {
              const dd = (v[i * 3] - p[0]) ** 2 + (v[i * 3 + 1] - p[1]) ** 2 + (v[i * 3 + 2] - p[2]) ** 2
              if (dd < enD) {
                enD = dd
                en = i
              }
            }
    return { i: en, d: Math.sqrt(enD) }
  }
  const tasma = (p) => {
    const { i } = enYakin(p)
    if (i < 0) return -1
    return (p[0] - v[i * 3]) * n[i * 3] + (p[1] - v[i * 3 + 1]) * n[i * 3 + 1] + (p[2] - v[i * 3 + 2]) * n[i * 3 + 2]
  }
  const normal = (p) => {
    const { i } = enYakin(p)
    return i < 0 ? null : [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]
  }
  return { tasma, normal, enYakin }
}
