// Atın sol bacaklarının deri kesitleri (dinlenme pozu, ham modelden): her yükseklikte x ve z aralığı.
// Tendon/damar/sinir şeritlerini yerleştirirken başvuru tablosu olarak kullanılır.
import { fileURLToPath } from 'node:url'
import { glbOku } from './gltf.mjs'
const d = glbOku(fileURLToPath(new URL('../kaynak-modeller/akhal-teke.glb', import.meta.url)), { malzeme: /Baked/ })
const kesit = (y, z0, z1) => {
  let x0 = 9, x1 = -9, za = 9, zb = -9, n = 0
  for (let i = 0; i < d.v.length; i += 3) {
    const [x, yy, z] = [d.v[i], d.v[i + 1], d.v[i + 2]]
    if (Math.abs(yy - y) < 0.012 && z > z0 && z < z1 && x > 0.06) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); za = Math.min(za, z); zb = Math.max(zb, z); n++ }
  }
  return n ? `x ${x0.toFixed(3)}..${x1.toFixed(3)} z ${za.toFixed(3)}..${zb.toFixed(3)}` : '-'
}
console.log('ÖN SOL BACAK deri')
for (let y = 0.02; y <= 1.0; y += 0.04) console.log(`y ${y.toFixed(2)} ${kesit(y, 0.6, 1.0)}`)
console.log('ARKA SOL BACAK deri')
for (let y = 0.02; y <= 1.2; y += 0.04) console.log(`y ${y.toFixed(2)} ${kesit(y, -1.15, -0.45)}`)
