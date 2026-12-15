// Ajanların çizdiği tendon/damar/sinir yollarını denetler ve uygulamanın veri dosyasına yazar.
//  - Deriden taşan noktalar derinin hemen içine çekilir (yüzeysel yapılar deri altında kalır).
//  - Kemiğin içinden geçen noktalar raporlanır ve kemik yüzeyinin dışına itilir.
//  - Kartı olmayan şeritler atılır.
// Kullanım: node araclar/serit-denetle.mjs <workflow-cikti.json> <kartlar.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { glbOku } from './gltf.mjs'
import { yuzeyOlcer } from './yuzey.mjs'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const [ciktiYolu, kartYolu] = process.argv.slice(2)

// Deri (ham model, dinlenme pozu)
const d = glbOku(yol('../kaynak-modeller/akhal-teke.glb'), { normaller: true, malzeme: /Baked/ })
const DERI = yuzeyOlcer(d.v, d.n)

// Kemikler (yerleştirilmiş iskelet; düğüm matrisi nicemlemeyi geri açar)
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const kv = []
const kn = []
for (const dosya of ['iskelet.glb', 'kafatasi.glb']) {
  const doc = await io.read(yol('../public/models/' + dosya))
  for (const dugum of doc.getRoot().listNodes()) {
    const ag = dugum.getMesh()
    if (!ag) continue
    const m = dugum.getWorldMatrix()
    for (const prim of ag.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')
      const nor = prim.getAttribute('NORMAL')
      const p = [0, 0, 0]
      const q = [0, 0, 0]
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, p)
        nor.getElement(i, q)
        kv.push(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14])
        const a = m[0] * q[0] + m[4] * q[1] + m[8] * q[2]
        const b = m[1] * q[0] + m[5] * q[1] + m[9] * q[2]
        const c = m[2] * q[0] + m[6] * q[1] + m[10] * q[2]
        const l = Math.hypot(a, b, c) || 1
        kn.push(a / l, b / l, c / l)
      }
    }
  }
}
const KEMIK = yuzeyOlcer(kv, kn, 0.01)

const ham = JSON.parse(readFileSync(ciktiYolu, 'utf8'))
const sonuc = ham.result ?? ham
const seritler = typeof sonuc === 'string' ? JSON.parse(sonuc) : sonuc
const kartlar = JSON.parse(readFileSync(kartYolu, 'utf8'))
const kartlarMap = new Map(kartlar.map((k) => [k.id, k]))

const temiz = []
let cekilen = 0
let itilen = 0
for (const s of seritler) {
  const kart = kartlarMap.get(s.kartId)
  if (!kart) {
    console.log('kartı yok, atıldı:', s.kartId)
    continue
  }
  if (!s.yol || s.yol.length < 2) continue
  const yaricap = Math.min(0.02, Math.max(0.0012, s.yaricap || 0.004))
  const yeniYol = s.yol.map((p) => {
    let q = p.slice()
    // Deri altı yapılar (yüzeysel damar ve sinirler): en yakın deri noktasına oturt, sonra içeri al
    if (s.deriAlti) {
      const { i } = DERI.enYakin(q, 6)
      if (i >= 0) {
        const v = [d.v[i * 3], d.v[i * 3 + 1], d.v[i * 3 + 2]]
        const nn = [d.n[i * 3], d.n[i * 3 + 1], d.n[i * 3 + 2]]
        q = v.map((x, k) => x - nn[k] * (s.deriAlti + yaricap))
      }
    }
    // Deriden taşıyorsa: derinin yarıçap + 2 mm içine çek
    const t = DERI.tasma(q)
    if (t > -(yaricap + 0.002)) {
      const nn = DERI.normal(q)
      if (nn) {
        const geri = t + yaricap + 0.002
        q = q.map((x, k) => x - nn[k] * geri)
        cekilen++
      }
    }
    // Kemiğin içindeyse: kemik yüzeyinin yarıçap + 1 mm dışına it
    const tk = KEMIK.tasma(q)
    if (tk > -1 && tk < yaricap + 0.001) {
      const nn = KEMIK.normal(q)
      if (nn) {
        const ileri = yaricap + 0.001 - tk
        q = q.map((x, k) => x + nn[k] * ileri)
        itilen++
      }
    }
    return q.map((x) => +x.toFixed(4))
  })
  temiz.push({ kartId: s.kartId, katman: kart.katman, tur: s.tur, yaricap: +yaricap.toFixed(4), yol: yeniYol })
}
writeFileSync(yol('../src/at/veri/seritler.json'), JSON.stringify(temiz, null, 1))
console.log(`${temiz.length} şerit yazıldı; ${cekilen} nokta derinin içine çekildi, ${itilen} nokta kemiğin dışına itildi`)
