// Gerçek taramaları atın içine oturtur ve web için GLB dosyalarına yazar:
//   public/models/iskelet.glb   — SHADOWFAX (Utrecht Vet. Fak. at iskeleti taraması)
//   public/models/kafatasi.glb  — Edinburgh R(D)SVS CT kafatası + alt çene
//   public/models/kalp.glb      — Saraybosna Vet. Fak. plastinasyonlu kalp
//   public/models/bagirsak.glb  — at sindirim kanalı taraması
// Her ağ, atın dinlenme pozundaki dünya koordinatlarına yerleştirilir (metre; x sol, y yukarı, z ileri).
// Ağın hangi kemik(ler)le hareket edeceği "extras.kemikler" içinde yazar; uygulama bunu kullanır.
//
// Kullanım: node araclar/iskelet-donustur.mjs   (ince ayarlar: araclar/iskelet-ayar.json)
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { weld, simplify, dedup, prune } from '@gltf-transform/functions'
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import { objOku, parcalar, sinirKutusu } from './obj.mjs'
import { gltfOku, glbOku } from './gltf.mjs'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const KAYNAK = yol('../kaynak-modeller/')
const SHADOWFAX = KAYNAK + 'shadowfax/Models and model data/Horse_geometry/'
const CIKTI = yol('../public/models/')
const AT = JSON.parse(readFileSync(yol('./at-eklemleri.json'), 'utf8'))
const AYAR = JSON.parse(readFileSync(yol('./iskelet-ayar.json'), 'utf8'))

// ---------- Küçük vektör/matris yardımcıları ----------
const ek = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const cik = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const kat = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const ic = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const dis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const uzun = (a) => Math.hypot(a[0], a[1], a[2])
const birim = (a) => kat(a, 1 / uzun(a))
const ara = (a, b, t) => ek(a, kat(cik(b, a), t))
const BIRIM3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const uygula = (R, p) => [
  R[0] * p[0] + R[1] * p[1] + R[2] * p[2],
  R[3] * p[0] + R[4] * p[1] + R[5] * p[2],
  R[6] * p[0] + R[7] * p[1] + R[8] * p[2],
]
const carpR = (A, B) => {
  const r = []
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j])
  return r
}
// k ekseni etrafında açı kadar dönüş (Rodrigues)
function eksenAci(k, aci) {
  const [x, y, z] = birim(k)
  const c = Math.cos(aci)
  const s = Math.sin(aci)
  const t = 1 - c
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]
}
// a yönünü b yönüne çeviren en kısa dönüş
function enKisaDonus(a, b) {
  a = birim(a)
  b = birim(b)
  const v = dis(a, b)
  const s = uzun(v)
  const c = ic(a, b)
  if (s < 1e-9) return c > 0 ? BIRIM3 : eksenAci(Math.abs(a[0]) < 0.9 ? dis(a, [1, 0, 0]) : dis(a, [0, 1, 0]), Math.PI)
  return eksenAci(v, Math.atan2(s, c))
}
const derece = (d) => (d * Math.PI) / 180
const eulerR = ([rx, ry, rz]) => carpR(carpR(eksenAci([0, 0, 1], derece(rz)), eksenAci([0, 1, 0], derece(ry))), eksenAci([1, 0, 0], derece(rx)))

// ---------- SHADOWFAX eklem merkezleri (.osim dosyasından) ----------
// OpenSim: x ileri, y yukarı, z sağ  →  bizim: x sol, y yukarı, z ileri
const osDon = ([x, y, z]) => [-z, y, x]
const OS = {}
const ciftEkle = (ad, [x, y, z]) => {
  OS[ad + '_l'] = osDon([x, y, -Math.abs(z)])
  OS[ad + '_r'] = osDon([x, y, Math.abs(z)])
}
ciftEkle('hip', [-0.5097, 0.1159, 0.119])
ciftEkle('knee', [-0.4642, -0.233, 0.1584])
ciftEkle('ankle', [-0.655, -0.6236, 0.1205])
ciftEkle('MTP', [-0.6799, -0.9738, 0.1276])
ciftEkle('SCT', [0.5902, 0.2426, 0.0927])
ciftEkle('shoulder', [0.7296, -0.0324, 0.132])
ciftEkle('elbow', [0.5917, -0.2703, 0.1639])
ciftEkle('wrist', [0.5533, -0.6764, 0.1162])
ciftEkle('MCP', [0.5644, -0.9762, 0.1212])
OS.neck_base = osDon([0.8037, 0.1745, 0])
OS.atlas = osDon([1.094, 0.7205, 0])
OS.tail_base = osDon([-0.6127, 0.346, 0])

// ---------- Ağ yardımcıları ----------
function shadowfaxOku(dosya) {
  const ag = objOku(SHADOWFAX + dosya)
  for (let i = 0; i < ag.v.length; i += 3) {
    const [x, y, z] = osDon([ag.v[i], ag.v[i + 1], ag.v[i + 2]])
    ag.v[i] = x
    ag.v[i + 1] = y
    ag.v[i + 2] = z
  }
  return kucukParcalariAt(ag, 60)
}

// Tarama gürültüsü olan çok küçük kopuk parçaları atar (gerçek küçük kemikleri korumak için eşik düşük)
function kucukParcalariAt(ag, enAz) {
  const { grup } = parcalar(ag)
  const boy = new Map()
  for (const g of grup) boy.set(g, (boy.get(g) || 0) + 1)
  return altKume(ag, (i) => boy.get(grup[i]) >= enAz)
}

function altKume(ag, tut) {
  const yeni = new Int32Array(ag.v.length / 3).fill(-1)
  const v = []
  const renk = []
  let say = 0
  for (let i = 0; i < yeni.length; i++)
    if (tut(i)) {
      yeni[i] = say++
      v.push(ag.v[i * 3], ag.v[i * 3 + 1], ag.v[i * 3 + 2])
      if (ag.renk) renk.push(ag.renk[i * 3], ag.renk[i * 3 + 1], ag.renk[i * 3 + 2])
    }
  const f = []
  for (let i = 0; i < ag.f.length; i += 3) {
    const [a, b, c] = [yeni[ag.f[i]], yeni[ag.f[i + 1]], yeni[ag.f[i + 2]]]
    if (a >= 0 && b >= 0 && c >= 0) f.push(a, b, c)
  }
  return { v: Float64Array.from(v), f: Uint32Array.from(f), renk: ag.renk ? Float32Array.from(renk) : null }
}

function birlestir(aglar) {
  const v = []
  const f = []
  for (const ag of aglar) {
    const taban = v.length / 3
    for (const x of ag.v) v.push(x)
    for (const i of ag.f) f.push(taban + i)
  }
  return { v: Float64Array.from(v), f: Uint32Array.from(f), renk: null }
}

function donustur(ag, fn) {
  for (let i = 0; i < ag.v.length; i += 3) {
    const p = fn([ag.v[i], ag.v[i + 1], ag.v[i + 2]])
    ag.v[i] = p[0]
    ag.v[i + 1] = p[1]
    ag.v[i + 2] = p[2]
  }
  return ag
}

// Belli bir koşulu sağlayan köşelerin ortalaması (ör. toynak tabanı, kürek kemiğinin tepesi)
function ortalama(ag, kosul) {
  let t = [0, 0, 0]
  let n = 0
  for (let i = 0; i < ag.v.length; i += 3) {
    const p = [ag.v[i], ag.v[i + 1], ag.v[i + 2]]
    if (kosul(p)) {
      t = ek(t, p)
      n++
    }
  }
  return kat(t, 1 / n)
}

// ---------- Segmentin atın eklemlerine oturtulması ----------
// a→b: taramadaki üst ve alt eklem; A→B: atın iskelet düzenindeki karşılıkları.
// Segment, eksen boyunca (sınırlı) uzatılır, enine genel ölçekle büyütülür ve
// t noktası (0 = üst eklem, 1 = alt eklem) atın aynı noktasına oturtulur.
let GENEL = 1
const rapor = []
function segmentDonusumu(ad, { a, b, A, B, t = 0.5, eksenSinir = [0.9, 1.2], enine = null, kaydir = [0, 0, 0] }) {
  const u = birim(cik(b, a))
  const R = enKisaDonus(u, cik(B, A))
  const oran = uzun(cik(B, A)) / uzun(cik(b, a))
  const sa = Math.min(eksenSinir[1], Math.max(eksenSinir[0], oran))
  const sr = enine ?? GENEL
  const c = ara(a, b, t)
  const C = ek(ara(A, B, t), kaydir)
  rapor.push(`${ad.padEnd(14)} boy oranı ${oran.toFixed(2)} → ${sa.toFixed(2)}, enine ${sr.toFixed(2)}`)
  return (p) => {
    const d = cik(p, c)
    const e = ic(d, u)
    const q = ek(kat(u, e * sa), kat(cik(d, kat(u, e)), sr))
    return ek(C, uygula(R, q))
  }
}

const ayar = (anahtar, ek_ = {}) => ({ ...(AYAR[anahtar] || {}), ...ek_ })

// ---------- Deri: kemik deriden taşıyor mu? ----------
// Atın dinlenme pozundaki deri yüzeyi (köşe + dışa bakan normal). Bir noktanın en yakın deri
// köşesine göre normal yönündeki uzaklığı: artı = derinin dışında, eksi = içinde.
const DERI = (() => {
  const d = glbOku(KAYNAK + 'akhal-teke.glb', { normaller: true, malzeme: /Baked/ })
  const H = 0.015
  const hucreler = new Map()
  const anahtar = (a, b, c) => a * 1e6 + b * 1e3 + c
  for (let i = 0; i < d.v.length / 3; i++) {
    const k = anahtar(Math.floor(d.v[i * 3] / H) + 200, Math.floor(d.v[i * 3 + 1] / H) + 200, Math.floor(d.v[i * 3 + 2] / H) + 200)
    if (!hucreler.has(k)) hucreler.set(k, [])
    hucreler.get(k).push(i)
  }
  const enYakin = (p) => {
    const [a, b, c] = [0, 1, 2].map((j) => Math.floor(p[j] / H) + 200)
    let en = -1
    let enD = Infinity
    for (let r = 1; r <= 3 && en < 0; r++)
      for (let x = -r; x <= r; x++)
        for (let y = -r; y <= r; y++)
          for (let z = -r; z <= r; z++) {
            for (const i of hucreler.get(anahtar(a + x, b + y, c + z)) || []) {
              const dd = (d.v[i * 3] - p[0]) ** 2 + (d.v[i * 3 + 1] - p[1]) ** 2 + (d.v[i * 3 + 2] - p[2]) ** 2
              if (dd < enD) {
                enD = dd
                en = i
              }
            }
          }
    return en
  }
  // Derinin dışına taşma miktarı (m); yakında deri yoksa noktanın içeride olduğunu varsayar
  const tasma = (p) => {
    const i = enYakin(p)
    if (i < 0) return -1
    return (p[0] - d.v[i * 3]) * d.n[i * 3] + (p[1] - d.v[i * 3 + 1]) * d.n[i * 3 + 1] + (p[2] - d.v[i * 3 + 2]) * d.n[i * 3 + 2]
  }
  return { tasma }
})()

// Ağdan eşit aralıklı örnek noktalar
function ornekle(ag, sayi) {
  const n = ag.v.length / 3
  const adim = Math.max(1, Math.floor(n / sayi))
  const s = []
  for (let i = 0; i < n; i += adim) s.push([ag.v[i * 3], ag.v[i * 3 + 1], ag.v[i * 3 + 2]])
  return s
}

// Deriden taşma raporu: kaç nokta 5 mm'den fazla dışarıda, en fazla ne kadar
function tasmaRaporu(ad, ag) {
  const s = ornekle(ag, 3000)
  let disari = 0
  let enCok = 0
  for (const p of s) {
    const t = DERI.tasma(p)
    if (t > 0.005) disari++
    enCok = Math.max(enCok, t)
  }
  console.log(`  deri kontrolü ${ad.padEnd(14)} dışarıda %${((100 * disari) / s.length).toFixed(1)}, en fazla ${(enCok * 100).toFixed(1)} cm`)
  return disari / s.length
}

// Kemiği, deriden taşmayı en aza indiren küçük bir kaydırma + döndürmeyle düzeltir.
// Basit koordinat inişi: her adımda bir parametreyi biraz artırıp azaltır, iyileşme yoksa adımı küçültür.
const tasmaMaliyeti = (noktalar) => noktalar.reduce((t, p) => t + Math.max(0, DERI.tasma(p) + 0.004) ** 2, 0)
function tasmayiAzalt(ad, ag, { kayma = 0.05, aci = 10 } = {}) {
  const s = ornekle(ag, 700)
  const merkez = kat(s.reduce((t, p) => ek(t, p), [0, 0, 0]), 1 / s.length)
  const uygulaPrm = (prm) => {
    const R = eulerR([prm[3], prm[4], prm[5]])
    return (p) => ek(ek(merkez, uygula(R, cik(p, merkez))), [prm[0], prm[1], prm[2]])
  }
  const maliyet = (prm) => {
    const f = uygulaPrm(prm)
    return tasmaMaliyeti(s.map(f)) + 2e-4 * uzun(prm.slice(0, 3)) + 1e-6 * uzun(prm.slice(3))
  }
  const sinir = [kayma, kayma, kayma, aci, aci, aci]
  let prm = [0, 0, 0, 0, 0, 0]
  let enM = maliyet(prm)
  const bas = enM
  const adim = [0.02, 0.02, 0.02, 4, 4, 4]
  for (let tur = 0; tur < 80 && Math.max(...adim.slice(0, 3)) > 0.002; tur++) {
    let iyilesti = false
    for (let i = 0; i < 6; i++)
      for (const yon of [1, -1]) {
        const deneme = prm.slice()
        deneme[i] = Math.max(-sinir[i], Math.min(sinir[i], deneme[i] + yon * adim[i]))
        const m = maliyet(deneme)
        if (m < enM) {
          enM = m
          prm = deneme
          iyilesti = true
        }
      }
    if (!iyilesti) for (let i = 0; i < 6; i++) adim[i] /= 2
  }
  if (enM < bas * 0.95) {
    donustur(ag, uygulaPrm(prm))
    console.log(
      `  ${ad}: deriden taşmayı azaltmak için ${prm.slice(0, 3).map((x) => (x * 100).toFixed(1)).join(', ')} cm kaydırıldı, ` +
        `${prm.slice(3).map((x) => x.toFixed(1)).join(', ')}° döndürüldü`,
    )
  }
}

// ---------- GLB yazımı ----------
function normaller(v, f) {
  const n = new Float32Array(v.length)
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3]
    const e1 = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]]
    const e2 = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]]
    const nn = dis(e1, e2)
    for (const k of [a, b, c]) {
      n[k] += nn[0]
      n[k + 1] += nn[1]
      n[k + 2] += nn[2]
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= l
    n[i + 1] /= l
    n[i + 2] /= l
  }
  return n
}

async function glbYaz(dosya, aglar, oran) {
  const doc = new Document()
  const buf = doc.createBuffer()
  const sahne = doc.createScene()
  for (const { ad, ag, extras } of aglar) {
    const v = Float32Array.from(ag.v)
    const erisim = (tur, dizi) => doc.createAccessor().setType(tur).setArray(dizi).setBuffer(buf)
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', erisim('VEC3', v))
      .setAttribute('NORMAL', erisim('VEC3', normaller(v, ag.f)))
      .setIndices(erisim('SCALAR', Uint32Array.from(ag.f)))
    if (ag.renk) prim.setAttribute('COLOR_0', erisim('VEC3', Float32Array.from(ag.renk)))
    sahne.addChild(doc.createNode(ad).setMesh(doc.createMesh(ad).addPrimitive(prim)).setExtras(extras))
  }
  await MeshoptSimplifier.ready
  await MeshoptEncoder.ready
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: oran, error: 0.0008 }), dedup(), prune())
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  await io.write(CIKTI + dosya, doc)
  let ucgen = 0
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) ucgen += p.getIndices().getCount() / 3
  console.log(`✔ ${dosya}: ${aglar.length} ağ, ${Math.round(ucgen)} üçgen`)
}

// ---------- 1) SHADOWFAX iskeleti ----------
async function iskelet() {
  const parcalarListesi = []
  const segmentler = []
  for (const [y, Y] of [['l', 'L'], ['r', 'R']]) {
    const scapula = shadowfaxOku(`scapula_${y}_geom.obj`)
    const scapUst = (() => {
      const { mx } = sinirKutusu(scapula.v)
      return ortalama(scapula, (p) => p[1] > mx[1] - 0.03)
    })()
    const finger = shadowfaxOku(`finger_${y}_geom.obj`)
    const toe = shadowfaxOku(`toe_${y}_geom.obj`)
    const tabanAlti = (ag) => {
      const { mn } = sinirKutusu(ag.v)
      return ortalama(ag, (p) => p[1] < mn[1] + 0.015)
    }
    const toynakZemini = (k) => [AT[k][0], 0.005, AT[k][2]]
    segmentler.push(
      { ad: `scapula_${y}`, ag: scapula, tur: 'scapula', kemikler: [`scapula.${Y}`], a: scapUst, b: OS[`shoulder_${y}`], A: AT[`scapula.${Y}`], B: AT[`humerus.${Y}`] },
      { ad: `humerus_${y}`, dosya: `humerus_${y}_geom.obj`, tur: 'humerus', kemikler: [`humerus.${Y}`], a: OS[`shoulder_${y}`], b: OS[`elbow_${y}`], A: AT[`humerus.${Y}`], B: AT[`radius.${Y}`] },
      { ad: `forearm_${y}`, dosya: `forearm_${y}_geom.obj`, tur: 'forearm', kemikler: [`radius.${Y}`], a: OS[`elbow_${y}`], b: OS[`wrist_${y}`], A: AT[`radius.${Y}`], B: AT[`metacarpus.${Y}`] },
      { ad: `metacarpus_${y}`, dosya: `metacarpals_${y}_geom.obj`, tur: 'metacarpus', kemikler: [`metacarpus.${Y}`], a: OS[`wrist_${y}`], b: OS[`MCP_${y}`], A: AT[`metacarpus.${Y}`], B: AT[`fore_pastern.${Y}`] },
      { ad: `finger_${y}`, ag: finger, tur: 'finger', kemikler: [`fore_pastern.${Y}`, `fore_hoof.${Y}`], a: OS[`MCP_${y}`], b: tabanAlti(finger), A: AT[`fore_pastern.${Y}`], B: toynakZemini(`fore_hoof.${Y}`) },
      { ad: `femur_${y}`, dosya: `femur_${y}_geom.obj`, tur: 'femur', kemikler: [`femur.${Y}`], a: OS[`hip_${y}`], b: OS[`knee_${y}`], A: AT[`femur.${Y}`], B: AT[`tibia.${Y}`] },
      { ad: `shank_${y}`, dosya: `shank_${y}_geom.obj`, tur: 'shank', kemikler: [`tibia.${Y}`], a: OS[`knee_${y}`], b: OS[`ankle_${y}`], A: AT[`tibia.${Y}`], B: AT[`metatarsus.${Y}`] },
      { ad: `metatarsus_${y}`, dosya: `metatarsals_${y}_geom.obj`, tur: 'metatarsus', kemikler: [`metatarsus.${Y}`], a: OS[`ankle_${y}`], b: OS[`MTP_${y}`], A: AT[`metatarsus.${Y}`], B: AT[`hind_pastern.${Y}`] },
      { ad: `toe_${y}`, ag: toe, tur: 'toe', kemikler: [`hind_pastern.${Y}`, `hind_hoof.${Y}`], a: OS[`MTP_${y}`], b: tabanAlti(toe), A: AT[`hind_pastern.${Y}`], B: toynakZemini(`hind_hoof.${Y}`) },
    )
  }

  // Genel ölçek: güvenilir uzun kemiklerin boy oranlarının ortancası (enine büyütme için)
  const oranlar = segmentler
    .filter((s) => ['forearm', 'metacarpus', 'femur', 'shank', 'metatarsus'].includes(s.tur))
    .map((s) => uzun(cik(s.B, s.A)) / uzun(cik(s.b, s.a)))
    .sort((x, y) => x - y)
  GENEL = oranlar[Math.floor(oranlar.length / 2)]
  console.log('genel ölçek', GENEL.toFixed(3))

  for (const s of segmentler) {
    const ag = s.ag || shadowfaxOku(s.dosya)
    donustur(ag, segmentDonusumu(s.ad, { a: s.a, b: s.b, A: s.A, B: s.B, ...ayar(s.tur) }))
    tasmayiAzalt(s.ad, ag)
    tasmaRaporu(s.ad, ag)
    parcalarListesi.push({ ad: s.ad, ag, extras: { katman: 'iskelet', kemikler: s.kemikler } })
  }

  // Gövde: göğüs kafesi + omurga + leğen. Kalçaların ortası → boyun tabanı ekseni
  const govdeHam = birlestir(['torso_geom.obj', 'torso_geom_2.obj', 'torso_geom_3.obj'].map(shadowfaxOku))
  const kalcaOS = ara(OS.hip_l, OS.hip_r, 0.5)
  const kalcaAT = ara(AT['femur.L'], AT['femur.R'], 0.5)
  // Akhal-Teke ince yapılı bir ırk: göğüs kafesi için uygun enine ölçeği ara
  const govdeOrnek = ornekle(govdeHam, 1500)
  let enEnine = GENEL
  let enGM = Infinity
  for (let e = 0.85; e <= GENEL + 1e-9; e += 0.02) {
    const f = segmentDonusumu('govde?', { a: kalcaOS, b: OS.neck_base, A: kalcaAT, B: AT.neck_01, ...ayar('govde'), enine: e })
    const m = tasmaMaliyeti(govdeOrnek.map(f)) - 0.002 * e
    rapor.pop()
    if (m < enGM) {
      enGM = m
      enEnine = e
    }
  }
  const govde = govdeHam
  donustur(govde, segmentDonusumu('govde', { a: kalcaOS, b: OS.neck_base, A: kalcaAT, B: AT.neck_01, ...ayar('govde'), enine: AYAR.govde?.enine ?? enEnine }))
  tasmayiAzalt('govde', govde)
  tasmaRaporu('govde', govde)
  parcalarListesi.push({ ad: 'govde', ag: govde, extras: { katman: 'iskelet', kemikler: ['pelvis', 'spine_01', 'spine_02', 'spine_03'] } })

  // Boyun omurları: boyun tabanı → atlas, atın boyun zinciri boyunca
  const boyun = shadowfaxOku('neck_geom.obj')
  donustur(boyun, segmentDonusumu('boyun', { a: OS.neck_base, b: OS.atlas, A: AT.neck_01, B: AT.head, ...ayar('boyun') }))
  tasmayiAzalt('boyun', boyun)
  tasmaRaporu('boyun', boyun)
  parcalarListesi.push({ ad: 'boyun', ag: boyun, extras: { katman: 'iskelet', kemikler: ['neck_01', 'neck_02', 'neck_03', 'neck_04', 'neck_05', 'head'] } })

  // Kuyruk omurları
  const kuyruk = shadowfaxOku('tail_geom.obj')
  const kuyrukUcu = (() => {
    const { mn } = sinirKutusu(kuyruk.v)
    return ortalama(kuyruk, (p) => p[2] < mn[2] + 0.02)
  })()
  const kuyrukBoy = uzun(cik(kuyrukUcu, OS.tail_base)) * GENEL
  const kuyrukYon = birim(cik(AT.tail_03, AT.tail_01))
  donustur(kuyruk, segmentDonusumu('kuyruk', { a: OS.tail_base, b: kuyrukUcu, A: AT.tail_01, B: ek(AT.tail_01, kat(kuyrukYon, kuyrukBoy)), t: 0, ...ayar('kuyruk') }))
  parcalarListesi.push({ ad: 'kuyruk', ag: kuyruk, extras: { katman: 'iskelet', kemikler: ['tail_01', 'tail_02', 'tail_03', 'tail_04'] } })

  console.log(rapor.join('\n'))
  await glbYaz('iskelet.glb', parcalarListesi, 0.22)
}

// ---------- 2) Edinburgh CT kafatası ve alt çene ----------
async function kafatasi() {
  const ham = gltfOku(KAYNAK + 'horse_equus_ferus_caballus/scene.gltf', { matrisiYoksay: true })
  // Sketchfab ağı 65 bin köşede böldüğü için aynı yerdeki köşeleri birleştir
  const ag = kaynastir(ham)
  const { grup } = parcalar(ag)
  const boy = new Map()
  for (const g of grup) boy.set(g, (boy.get(g) || 0) + 1)
  const [kafaG, ceneG] = [...boy.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g)
  const kafa = altKume(ag, (i) => grup[i] === kafaG)
  const cene = altKume(ag, (i) => grup[i] === ceneG)
  // Ham koordinatlar (mm): x enine, y boyuna (burun +y), z dikey (yukarı +z).
  // Standart duruş: burun +z, sırt +y, köken kafatasının arka ucu (ense) — metre.
  const { mn, mx } = sinirKutusu(kafa.v)
  const cx = (mn[0] + mx[0]) / 2
  const cz = (mn[2] + mx[2]) / 2
  const standart = ([x, y, z]) => [-(x - cx) * 0.001, (z - cz) * 0.001, (y - mn[1]) * 0.001]
  const uzunlukHam = (mx[1] - mn[1]) * 0.001
  const k = AYAR.kafatasi
  const eksen = birim(cik(AT['lip_upper.C'], AT.head))
  // Gözlerin ortası başın orta hattı (baş hafif yana dönük)
  const ortaX = (AT['eye.L'][0] + AT['eye.R'][0]) / 2 - AT.head[0]
  const yerlesim = (egim, uzunluk, dy, dz) => {
    const s = uzunluk / uzunlukHam
    const R = carpR(enKisaDonus([0, 0, 1], eksen), carpR(eksenAci([0, 1, 0], derece(k.sapma)), eksenAci([1, 0, 0], derece(-egim))))
    const T = ek(AT.head, [ortaX, dy, dz])
    return (p) => ek(T, uygula(R, kat(p, s)))
  }
  // Kafatasını, deriden en az taşacak açı/konum/boyda yerleştir (önce kaba, sonra ince arama)
  const ornek = [...ornekle(altKume(kafa, () => true), 900), ...ornekle(altKume(cene, () => true), 400)].map(standart)
  const maliyet = (prm) => {
    const f = yerlesim(...prm)
    let t = 0
    for (const p of ornek) t += Math.max(0, DERI.tasma(f(p)) + 0.004) ** 2
    return t + 0.02 * (0.55 - prm[1]) // aynı uyumda daha gerçekçi (büyük) kafatasını tercih et
  }
  let en = [k.egim, k.uzunluk, 0, 0]
  let enM = maliyet(en)
  for (const [eAdim, dAdim] of [[6, 0.03], [2, 0.01]]) {
    const merkez = en.slice()
    for (let e = -3; e <= 3; e++)
      for (const L of [0.48, 0.5, 0.52, 0.54])
        for (let y = -3; y <= 3; y++)
          for (let z = -3; z <= 3; z++) {
            const prm = [merkez[0] + e * eAdim, L, merkez[2] + y * dAdim, merkez[3] + z * dAdim]
            const m = maliyet(prm)
            if (m < enM) {
              enM = m
              en = prm
            }
          }
  }
  const yerlestir = yerlesim(...en)
  console.log(`kafatası: eğim ${en[0]}°, uzunluk ${en[1]} m, kaydırma y ${(en[2] * 100).toFixed(0)} cm z ${(en[3] * 100).toFixed(0)} cm`)
  donustur(kafa, standart)
  donustur(cene, standart)
  donustur(kafa, yerlestir)
  donustur(cene, yerlestir)
  tasmaRaporu('kafatasi', kafa)
  tasmaRaporu('alt_cene', cene)
  await glbYaz(
    'kafatasi.glb',
    [
      { ad: 'kafatasi', ag: kafa, extras: { katman: 'iskelet', kemikler: ['head'] } },
      { ad: 'alt_cene', ag: cene, extras: { katman: 'iskelet', kemikler: ['jaw'] } },
    ],
    0.08,
  )
}

function kaynastir(ag) {
  const anahtar = new Map()
  const yeni = new Int32Array(ag.v.length / 3)
  const v = []
  const renk = []
  for (let i = 0; i < yeni.length; i++) {
    const k = `${ag.v[i * 3].toFixed(4)},${ag.v[i * 3 + 1].toFixed(4)},${ag.v[i * 3 + 2].toFixed(4)}`
    if (!anahtar.has(k)) {
      anahtar.set(k, anahtar.size)
      v.push(ag.v[i * 3], ag.v[i * 3 + 1], ag.v[i * 3 + 2])
      if (ag.renk) renk.push(ag.renk[i * 3], ag.renk[i * 3 + 1], ag.renk[i * 3 + 2])
    }
    yeni[i] = anahtar.get(k)
  }
  return { v: Float64Array.from(v), f: ag.f.map((i) => yeni[i]), renk: ag.renk ? Float32Array.from(renk) : null }
}

// ---------- Ana eksenler (PCA) ----------
function anaEksenler(v) {
  const n = v.length / 3
  let m = [0, 0, 0]
  for (let i = 0; i < v.length; i += 3) m = ek(m, [v[i], v[i + 1], v[i + 2]])
  m = kat(m, 1 / n)
  const C = new Array(9).fill(0)
  for (let i = 0; i < v.length; i += 3) {
    const d = [v[i] - m[0], v[i + 1] - m[1], v[i + 2] - m[2]]
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a * 3 + b] += (d[a] * d[b]) / n
  }
  // Jacobi özdeğer ayrıştırması
  const A = C.slice()
  let V = BIRIM3.slice()
  for (let tur = 0; tur < 50; tur++)
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(A[p * 3 + q]) < 1e-12) continue
      const th = 0.5 * Math.atan2(2 * A[p * 3 + q], A[q * 3 + q] - A[p * 3 + p])
      const c = Math.cos(th)
      const s = Math.sin(th)
      const J = BIRIM3.slice()
      J[p * 3 + p] = c
      J[q * 3 + q] = c
      J[p * 3 + q] = s
      J[q * 3 + p] = -s
      const Jt = [J[0], J[3], J[6], J[1], J[4], J[7], J[2], J[5], J[8]]
      const yeniA = carpR(carpR(Jt, A), J)
      for (let i = 0; i < 9; i++) A[i] = yeniA[i]
      V = carpR(V, J)
    }
  const eksenler = [0, 1, 2].map((i) => ({ deger: A[i * 4], yon: [V[i], V[3 + i], V[6 + i]] })).sort((a, b) => b.deger - a.deger)
  return { merkez: m, eksenler: eksenler.map((e) => birim(e.yon)) }
}

function uzanim(v, merkez, yon) {
  let mn = Infinity
  let mx = -Infinity
  for (let i = 0; i < v.length; i += 3) {
    const t = ic(cik([v[i], v[i + 1], v[i + 2]], merkez), yon)
    mn = Math.min(mn, t)
    mx = Math.max(mx, t)
  }
  return { mn, mx }
}

// Bir ucun ne kadar "sivri" olduğu: o uçtaki köşelerin eksene uzaklık ortalaması
function ucGenisligi(v, merkez, yon, uc) {
  const { mn, mx } = uzanim(v, merkez, yon)
  const esik = uc > 0 ? mx - 0.15 * (mx - mn) : mn + 0.15 * (mx - mn)
  let t = 0
  let n = 0
  for (let i = 0; i < v.length; i += 3) {
    const d = cik([v[i], v[i + 1], v[i + 2]], merkez)
    const e = ic(d, yon)
    if (uc > 0 ? e > esik : e < esik) {
      t += uzun(cik(d, kat(yon, e)))
      n++
    }
  }
  return t / n
}

// ---------- 3) Kalp ----------
async function kalp() {
  const yolu = KAYNAK + 'heart_horse_plastinated/'
  const ham = gltfOku(yolu + 'scene.gltf', { matrisiYoksay: true, uvler: true })
  // Fotoğraf dokusunu köşe renklerine aktar (web'de tek dosya, doku yok)
  const { data, info } = await sharp(yolu + 'textures/material_0_baseColor.png').removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const renk = new Float32Array(ham.v.length)
  for (let i = 0; i < ham.v.length / 3; i++) {
    const u = ((ham.uv[i * 2] % 1) + 1) % 1
    const w = ((ham.uv[i * 2 + 1] % 1) + 1) % 1
    const px = Math.min(info.width - 1, Math.floor(u * info.width))
    const py = Math.min(info.height - 1, Math.floor(w * info.height))
    const o = (py * info.width + px) * 3
    for (let c = 0; c < 3; c++) renk[i * 3 + c] = (data[o + c] / 255) ** 2.2 // sRGB → doğrusal
  }
  ham.renk = renk
  const ag = kaynastir(ham)
  const k = AYAR.kalp
  const { merkez, eksenler } = anaEksenler(ag.v)
  let [e1, e2] = eksenler
  // Uzun eksenin sivri ucu tepe (apex) olsun
  if (ucGenisligi(ag.v, merkez, e1, 1) > ucGenisligi(ag.v, merkez, e1, -1)) e1 = kat(e1, -1)
  const e3 = dis(e1, e2)
  const { mn, mx } = uzanim(ag.v, merkez, e1)
  const s = k.boy / (mx - mn)
  // Atın kalbi: taban yukarıda-önde, tepe aşağıda-hafif geride ve sola
  const tepeYonu = birim([0.1, -1, -0.3])
  const R0 = enKisaDonus(e1, tepeYonu)
  const R = carpR(eulerR(k.donus), R0)
  donustur(ag, (p) => ek(k.merkez, uygula(R, kat(cik(p, merkez), s))))
  void e3
  console.log(`kalp: boy ${(mx - mn).toFixed(1)} birim → ${k.boy} m`)
  await glbYaz('kalp.glb', [{ ad: 'kalp', ag, extras: { katman: 'organlar', kemikler: ['spine_03'] } }], 0.1)
}

// ---------- 4) Sindirim kanalı ----------
async function bagirsak() {
  const ham = gltfOku(KAYNAK + 'equine_gi_tract/scene.gltf', { matrisiYoksay: true, renkler: true })
  const ag = kaynastir(ham)
  const k = AYAR.bagirsak
  const { merkez, eksenler } = anaEksenler(ag.v)
  const [e1, e2] = eksenler
  const e3 = dis(e1, e2) // sağ el kuralı: yansıma olmasın
  const u1 = uzanim(ag.v, merkez, e1)
  const u2 = uzanim(ag.v, merkez, e2)
  const u3 = uzanim(ag.v, merkez, e3)
  // En uzun eksen boyuna (z), ikincisi enine (x), üçüncüsü dikey (y)
  const s = Math.min(k.kutu[2] / (u1.mx - u1.mn), k.kutu[0] / (u2.mx - u2.mn), k.kutu[1] / (u3.mx - u3.mn))
  const R = carpR(eulerR(k.donus), [e2[0], e2[1], e2[2], e3[0], e3[1], e3[2], e1[0], e1[1], e1[2]])
  donustur(ag, (p) => ek(k.merkez, uygula(R, kat(cik(p, merkez), s))))
  console.log(`bağırsak: ölçek ${s.toFixed(5)} m/birim`)
  await glbYaz('bagirsak.glb', [{ ad: 'bagirsak', ag, extras: { katman: 'organlar', kemikler: ['spine_02'] } }], 0.05)
}

const hangi = process.argv[2]
if (!hangi || hangi === 'iskelet') await iskelet()
if (!hangi || hangi === 'kafatasi') await kafatasi()
if (!hangi || hangi === 'kalp') await kalp()
if (!hangi || hangi === 'bagirsak') await bagirsak()
