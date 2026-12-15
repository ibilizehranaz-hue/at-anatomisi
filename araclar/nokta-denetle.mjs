// Kart noktalarını denetler: derin yapıların (kas, organ, damar, sinir, tendon) noktası derinin
// içinde mi? Dışarıda ya da deriye çok yakınsa, katmana uygun bir derinliğe içeri çeker
// (kartın konum.ofs değeri güncellenir). Deriye ya da kemiğe oturtulan noktalara dokunmaz.
// Kullanım: node araclar/nokta-denetle.mjs [--yaz]
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { glbOku } from './gltf.mjs'
import { yuzeyOlcer } from './yuzey.mjs'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const yaz = process.argv.includes('--yaz')
const d = glbOku(yol('../kaynak-modeller/akhal-teke.glb'), { normaller: true, malzeme: /Baked/ })
const DERI = yuzeyOlcer(d.v, d.n)
const EKLEM = JSON.parse(readFileSync(yol('./at-eklemleri.json'), 'utf8'))
// Yüz kemikleri tabloda yok; kartlarda kullanılmışsa dinlenme pozu konumları
Object.assign(EKLEM, {
  tongue_01: [0.065, 1.786, 1.403], 'lip_corner.L': [0.113, 1.701, 1.465], chin: [0.056, 1.596, 1.489],
  'cheek.L': [0.148, 1.857, 1.241], 'brow_inner.L': [0.167, 2.002, 1.382], 'nostril_lift.L': [0.137, 1.791, 1.575],
  'ear_01.L': [0.131, 2.087, 1.203], 'pectoral.L': [0.037, 1.067, 0.942], 'girth.L': [0.094, 1.255, 0.523], belly: [0, 1.067, 0.314],
})
// Katmana göre deri altındaki en az derinlik (m)
const DERINLIK = { kaslar: 0.02, 'tendon-baglar': 0.008, damarlar: 0.012, sinirler: 0.012, organlar: 0.05, iskelet: 0.01 }

const YOLU = yol('../src/at/veri/kartlar.json')
const kartlar = JSON.parse(readFileSync(YOLU, 'utf8'))
let duzeltilen = 0
const rapor = []
for (const k of kartlar) {
  if (k.katman === 'deri' || k.konum.yuzey !== 'yok') continue
  const J = EKLEM[k.konum.ref]
  if (!J) {
    rapor.push(`bilinmeyen eklem ${k.id} ${k.konum.ref}`)
    continue
  }
  const P = J.map((x, i) => x + k.konum.ofs[i])
  const t = DERI.tasma(P)
  const istenen = -(DERINLIK[k.katman] ?? 0.01)
  if (t > istenen + 0.001) {
    const n = DERI.normal(P)
    if (!n) continue
    const geri = t - istenen
    const Q = P.map((x, i) => x - n[i] * geri)
    // İçeri çekilen nokta tekrar ölçülür; hâlâ dışarıdaysa (ince bölge) bildir
    const t2 = DERI.tasma(Q)
    rapor.push(`${k.id.padEnd(40)} ${(t * 100).toFixed(1).padStart(6)} cm → ${(t2 * 100).toFixed(1)} cm`)
    k.konum.ofs = Q.map((x, i) => +(x - J[i]).toFixed(4))
    duzeltilen++
  }
}
console.log(rapor.join('\n'))
console.log(`${duzeltilen} nokta derinin içine alındı`)
if (yaz) writeFileSync(YOLU, JSON.stringify(kartlar, null, 1))
