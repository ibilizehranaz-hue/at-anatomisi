// Tendon, bağ, damar ve sinir şeritlerinin yollarını anatomik kurallardan üretir.
// Koordinatlar atın dinlenme pozunda (metre; x sol, y yukarı, z ileri). Bacak yapıları
// ölçülmüş deri ve kemik kesitlerine göre konumlanır (araclar/ara-veri/bacak-*.txt).
// Çıktı: araclar/ara-veri/serit-ham.json → ardından: node araclar/serit-denetle.mjs …
// Sol taraf çizilir (orta hattaki yapılar hariç); anatomi geleneksel olarak soldan gösterilir.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))

// ---------- Kesit tabloları ----------
function tabloOku(metin, baslik) {
  const satirlar = metin.split('\n')
  const bas = satirlar.findIndex((s) => s.startsWith(baslik))
  const t = []
  for (let i = bas + 1; i < satirlar.length; i++) {
    const m = satirlar[i].match(/^y ([\d.]+) x ([-\d.]+)\.\.([-\d.]+) z ([-\d.]+)\.\.([-\d.]+)/)
    if (!m) {
      if (/^[A-ZÖÇŞİĞÜ]/.test(satirlar[i])) break
      continue
    }
    t.push(m.slice(1).map(Number))
  }
  return t
}
const deriMetin = readFileSync(yol('./ara-veri/bacak-deri.txt'), 'utf8')
const kemikMetin = readFileSync(yol('./ara-veri/bacak-kemik.txt'), 'utf8')
const T = {
  onDeri: tabloOku(deriMetin, 'ÖN SOL BACAK'),
  arkaDeri: tabloOku(deriMetin, 'ARKA SOL BACAK'),
  onKemik: tabloOku(kemikMetin, 'ÖN SOL BACAK'),
  arkaKemik: tabloOku(kemikMetin, 'ARKA SOL BACAK'),
}
// y yüksekliğinde kesit: [x0, x1, z0, z1] (doğrusal ara değer)
function kesit(tablo, y) {
  let a = tablo[0]
  let b = tablo[tablo.length - 1]
  for (let i = 0; i + 1 < tablo.length; i++)
    if (tablo[i][0] <= y && tablo[i + 1][0] >= y) {
      a = tablo[i]
      b = tablo[i + 1]
      break
    }
  const t = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))
  return [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * t)
}
const r4 = (v) => v.map((x) => +x.toFixed(4))

// Bacakta bir noktanın konumu. bacak: 'on' | 'arka'.
// yan: 'orta' | 'dis' (lateral, +x) | 'ic' (medial, -x yönü). Derinlik tanımları:
//  arkaDeri(d): palmar/plantar deriden d kadar içeride; onDeri(d): dorsal deriden d kadar içeride
//  arkaKemik(d): kemiğin arka yüzünden d kadar geride; onKemik(d): kemiğin ön yüzünden d kadar önde
function bacak(b, y, { z, yan = 'orta', xKayma = 0 }) {
  const D = kesit(b === 'on' ? T.onDeri : T.arkaDeri, y)
  const K = kesit(b === 'on' ? T.onKemik : T.arkaKemik, y)
  const ortaX = (K[0] + K[1]) / 2
  let x = ortaX
  if (yan === 'dis') x = D[1] - 0.012
  if (yan === 'ic') x = D[0] + 0.012
  let zz
  if (z.arkaDeri !== undefined) zz = D[2] + z.arkaDeri
  else if (z.onDeri !== undefined) zz = D[3] - z.onDeri
  else if (z.arkaKemik !== undefined) zz = K[2] - z.arkaKemik
  else if (z.onKemik !== undefined) zz = K[3] + z.onKemik
  else zz = z.mutlak
  return r4([x + xKayma, y, zz])
}
const boyunca = (b, ylar, secenek) => ylar.map((y) => bacak(b, y, typeof secenek === 'function' ? secenek(y) : secenek))

// ---------- Şeritler ----------
const S = []
const ekle = (kartId, tur, yaricap, yolNoktalari, ek = {}) => S.push({ kartId, tur, yaricap, yol: yolNoktalari, ...ek })

// ===== Ön bacak tendon ve bağları =====
// Yüzeysel parmak bükücü tendon: önkol arkası → karpal kanal → incik arkasında deri altında → bukağı arkası → P1/P2
ekle('tb-ydft-on', 'tendon', 0.007, [
  ...boyunca('on', [0.64, 0.56, 0.5, 0.44, 0.36, 0.28, 0.22], { z: { arkaDeri: 0.009 } }),
  bacak('on', 0.17, { z: { arkaDeri: 0.008 } }),
  bacak('on', 0.13, { z: { arkaDeri: 0.009 } }),
  bacak('on', 0.105, { z: { arkaKemik: 0.004 } }),
])
// Derin parmak bükücü tendon: yüzeyselin hemen önünde; bukağı arkasından naviküler kemiğin üzerinden P3 tabanına
ekle('tb-ddft-on', 'tendon', 0.0065, [
  ...boyunca('on', [0.64, 0.56, 0.5, 0.44, 0.36, 0.28, 0.22], { z: { arkaDeri: 0.022 } }),
  bacak('on', 0.17, { z: { arkaDeri: 0.02 } }),
  bacak('on', 0.12, { z: { arkaDeri: 0.016 } }),
  bacak('on', 0.07, { z: { arkaKemik: 0.004 } }),
  bacak('on', 0.035, { z: { mutlak: 0.815 } }),
])
// Askı bağı gövdesi: incik kemiğinin hemen arkasında, karpusun altından sesamoidlerin üstüne
ekle('tb-aski-bagi-on', 'bag', 0.0065, boyunca('on', [0.47, 0.42, 0.36, 0.3, 0.255], { z: { arkaKemik: 0.009 } }))
// Askı bağı dalı (dış dal): sesamoidin dış yüzüne, oradan ekstansör dal olarak P1'in önüne
ekle('tb-aski-bagi-dallari', 'bag', 0.0045, [
  bacak('on', 0.255, { z: { arkaKemik: 0.009 } }),
  bacak('on', 0.215, { z: { arkaKemik: 0.004 }, xKayma: 0.022 }),
  bacak('on', 0.185, { z: { arkaKemik: -0.004 }, xKayma: 0.03 }),
  bacak('on', 0.15, { z: { onKemik: -0.03 }, xKayma: 0.03 }),
  bacak('on', 0.13, { z: { onKemik: 0.004 }, xKayma: 0.012 }),
])
// Yüzeysel bükücünün yardımcı bağı (üst kontrol bağı): radiusun iç-arka yüzünden tendona
ekle('tb-ydft-yardimci-bag', 'bag', 0.005, [
  bacak('on', 0.66, { z: { arkaKemik: 0.004 }, xKayma: -0.02 }),
  bacak('on', 0.62, { z: { arkaKemik: 0.012 }, xKayma: -0.01 }),
  bacak('on', 0.58, { z: { arkaDeri: 0.012 } }),
])
// Derin bükücünün yardımcı bağı (alt kontrol bağı): karpusun arka bağından incik ortasında tendona
ekle('tb-ddft-yardimci-bag', 'bag', 0.0045, [
  bacak('on', 0.46, { z: { arkaKemik: 0.004 } }),
  bacak('on', 0.4, { z: { arkaKemik: 0.012 } }),
  bacak('on', 0.33, { z: { arkaDeri: 0.022 } }),
])
// Distal sesamoid bağları: sesamoid tabanından P1/P2 arkasına
ekle('tb-distal-sesamoid-baglari', 'bag', 0.005, [
  bacak('on', 0.175, { z: { arkaKemik: -0.012 } }),
  bacak('on', 0.145, { z: { arkaKemik: 0.002 } }),
  bacak('on', 0.115, { z: { arkaKemik: 0.002 } }),
])
// Ortak parmak açıcı tendon: önkolun ön-dış yüzünden incik önünde deri altında P3'ün ekstansör çıkıntısına
ekle('tb-ortak-dijital-ekstansor-tendon', 'tendon', 0.005, [
  bacak('on', 0.66, { z: { onDeri: 0.012 }, xKayma: 0.008 }),
  ...boyunca('on', [0.58, 0.5, 0.44, 0.36, 0.28, 0.22, 0.17, 0.13], { z: { onDeri: 0.007 } }),
  bacak('on', 0.085, { z: { onKemik: 0.004 } }),
])
// Yan parmak açıcı tendon: dış yüzde, ortak açıcının biraz arkasında, P1'in ön-dış üst kısmına
ekle('tb-lateral-dijital-ekstansor-tendon', 'tendon', 0.0035, [
  bacak('on', 0.66, { z: { onKemik: 0.002 }, yan: 'dis' }),
  ...boyunca('on', [0.58, 0.5, 0.42, 0.34, 0.26, 0.2], { z: { onKemik: -0.012 }, yan: 'dis' }),
  bacak('on', 0.16, { z: { onKemik: -0.006 }, yan: 'dis' }),
])
// Palmar halka bağ: bukağının arkasında, iki sesamoid arasında tendonları saran yay
ekle('tb-palmar-halka-bag', 'bag', 0.0035, [
  bacak('on', 0.19, { z: { arkaKemik: -0.006 }, yan: 'dis' }),
  bacak('on', 0.19, { z: { arkaDeri: 0.004 }, xKayma: 0.012 }),
  bacak('on', 0.19, { z: { arkaDeri: 0.004 } }),
  bacak('on', 0.19, { z: { arkaDeri: 0.004 }, xKayma: -0.012 }),
  bacak('on', 0.19, { z: { arkaKemik: -0.006 }, yan: 'ic' }),
])
// Bukağı ekleminin dış yan bağı
ekle('tb-topuk-eklemi-yan-baglari', 'bag', 0.004, [
  bacak('on', 0.24, { z: { arkaKemik: -0.016 }, yan: 'dis', xKayma: -0.004 }),
  bacak('on', 0.2, { z: { arkaKemik: -0.02 }, yan: 'dis', xKayma: -0.004 }),
  bacak('on', 0.16, { z: { arkaKemik: -0.022 }, yan: 'dis', xKayma: -0.006 }),
])
// Tırnak ekleminin dış yan bağı (toynak içinde)
ekle('tb-tirnak-eklemi-yan-baglari', 'bag', 0.0035, [
  bacak('on', 0.105, { z: { onKemik: -0.025 }, yan: 'dis', xKayma: -0.008 }),
  bacak('on', 0.075, { z: { onKemik: -0.028 }, yan: 'dis', xKayma: -0.008 }),
  bacak('on', 0.05, { z: { onKemik: -0.032 }, yan: 'dis', xKayma: -0.006 }),
])
// Naviküler kemiğin yan (askı) bağı: P1'in alt yanından naviküler kemiğe
ekle('tb-navikuler-baglar', 'bag', 0.003, [
  bacak('on', 0.13, { z: { arkaKemik: -0.012 }, yan: 'dis', xKayma: -0.006 }),
  bacak('on', 0.095, { z: { arkaKemik: -0.006 }, xKayma: 0.018 }),
  bacak('on', 0.06, { z: { mutlak: 0.805 }, xKayma: 0.008 }),
])
// Fleksör retinakulum: karpusun arkasında karpal kanalı örten yay (aksesuar karpal kemikten içe)
ekle('tb-fleksor-retinakulum-karpal-kanal', 'bag', 0.0035, [
  bacak('on', 0.52, { z: { arkaKemik: -0.002 }, yan: 'dis', xKayma: -0.01 }),
  bacak('on', 0.52, { z: { arkaDeri: 0.005 }, xKayma: 0.015 }),
  bacak('on', 0.52, { z: { arkaDeri: 0.005 }, xKayma: -0.015 }),
  bacak('on', 0.52, { z: { arkaKemik: 0.004 }, yan: 'ic' }),
])

// ===== Arka bacak tendon ve bağları =====
// Yüzeysel parmak bükücü (arka): baldır arkası → hanep ucunu (kalkaneus) başlık gibi örter → incik arkası → P1/P2
ekle('tb-ydft-arka', 'tendon', 0.007, [
  [0.145, 0.9, -0.735],
  [0.14, 0.8, -0.78],
  [0.135, 0.72, -0.84],
  ...boyunca('arka', [0.66, 0.6, 0.54, 0.46, 0.38, 0.3, 0.24], { z: { arkaDeri: 0.009 } }),
  bacak('arka', 0.19, { z: { arkaDeri: 0.008 } }),
  bacak('arka', 0.14, { z: { arkaDeri: 0.009 } }),
  bacak('arka', 0.105, { z: { arkaKemik: 0.004 } }),
])
// Derin parmak bükücü (arka): tibianın arkasından tarsal kanaldan (iç yan, sustentaculum tali) → incik arkası → P3
ekle('tb-ddft-arka-tarsal-kanal', 'tendon', 0.0065, [
  [0.13, 0.82, -0.72],
  [0.115, 0.7, -0.8],
  bacak('arka', 0.6, { z: { arkaKemik: 0.004 }, yan: 'ic' }),
  bacak('arka', 0.53, { z: { arkaKemik: 0.006 }, xKayma: -0.012 }),
  ...boyunca('arka', [0.46, 0.38, 0.3, 0.24], { z: { arkaDeri: 0.022 } }),
  bacak('arka', 0.19, { z: { arkaDeri: 0.02 } }),
  bacak('arka', 0.12, { z: { arkaDeri: 0.016 } }),
  bacak('arka', 0.07, { z: { arkaKemik: 0.004 } }),
  bacak('arka', 0.035, { z: { arkaKemik: -0.02 } }),
])
// Askı bağı (arka): arka incik kemiğinin hemen arkasında
ekle('tb-aski-bagi-arka', 'bag', 0.0065, boyunca('arka', [0.48, 0.42, 0.36, 0.3, 0.255], { z: { arkaKemik: 0.009 } }))
// Ortak kalkaneal tendo (Aşil): baldır arkasından hanep ucuna
ekle('tb-ortak-kalkaneal-tendo', 'tendon', 0.009, [
  [0.14, 0.92, -0.73],
  [0.135, 0.84, -0.77],
  [0.13, 0.76, -0.82],
  bacak('arka', 0.69, { z: { arkaDeri: 0.016 } }),
  bacak('arka', 0.65, { z: { arkaDeri: 0.018 } }),
])
// Yüzeysel bükücünün kalkaneal başlığı: hanep ucunu örten yassı yay
ekle('tb-ydft-kalkaneal-baslik', 'tendon', 0.0055, [
  bacak('arka', 0.69, { z: { arkaDeri: 0.007 }, xKayma: 0.012 }),
  bacak('arka', 0.665, { z: { arkaDeri: 0.006 } }),
  bacak('arka', 0.64, { z: { arkaDeri: 0.006 }, xKayma: -0.01 }),
  bacak('arka', 0.6, { z: { arkaDeri: 0.007 } }),
])
// M. fibularis tertius: uyluk kemiğinin alt-ön ucundan baldırın önünden tarsus ve arka incik başına
ekle('tb-m-fibularis-tertius', 'tendon', 0.005, [
  [0.175, 0.95, -0.54],
  [0.17, 0.86, -0.575],
  [0.165, 0.78, -0.625],
  bacak('arka', 0.68, { z: { onKemik: 0.008 } }),
  bacak('arka', 0.58, { z: { onKemik: 0.006 } }),
  bacak('arka', 0.5, { z: { onKemik: 0.004 } }),
  bacak('arka', 0.46, { z: { onKemik: 0.003 }, yan: 'dis' }),
])
// Uzun plantar bağ: kalkaneusun arka-dış yüzünden 4. tarsal ve arka incik başına
ekle('tb-uzun-plantar-bag', 'bag', 0.005, [
  bacak('arka', 0.63, { z: { arkaDeri: 0.016 }, yan: 'dis', xKayma: -0.006 }),
  bacak('arka', 0.57, { z: { arkaDeri: 0.014 }, yan: 'dis', xKayma: -0.006 }),
  bacak('arka', 0.51, { z: { arkaDeri: 0.016 }, yan: 'dis', xKayma: -0.008 }),
  bacak('arka', 0.46, { z: { arkaKemik: 0.004 }, yan: 'dis', xKayma: -0.01 }),
])
// Diz kapağı bağları: patelladan tibia yumrusuna (iç, orta, dış)
for (const [id, x] of [['tb-lig-patellae-mediale', 0.135], ['tb-lig-patellae-intermedium', 0.168], ['tb-lig-patellae-laterale', 0.2]]) {
  ekle(id, 'bag', 0.006, [
    [x, 0.965, -0.525],
    [x, 0.93, -0.535],
    [x + (0.168 - x) * 0.3, 0.89, -0.565],
    [x + (0.168 - x) * 0.5, 0.855, -0.6],
  ])
}
// Ense bağı, kordon kısmı: enseden boyun sırtı boyunca cidagoya (orta hat)
ekle('tb-ense-bagi-funikuler', 'bag', 0.01, [
  [0.068, 2.0, 1.04],
  [0.055, 1.94, 0.94],
  [0.04, 1.85, 0.84],
  [0.03, 1.76, 0.75],
  [0.018, 1.68, 0.65],
  [0.008, 1.63, 0.55],
  [0.0, 1.6, 0.47],
])
// Supraspinal bağ: cidagodan sağrıya dikensi çıkıntıların tepesi boyunca
ekle('tb-supraspinal-bag', 'bag', 0.006, [
  [0.0, 1.6, 0.47],
  [0.0, 1.575, 0.36],
  [0.0, 1.545, 0.2],
  [0.0, 1.538, 0.0],
  [0.0, 1.548, -0.2],
  [0.0, 1.558, -0.35],
])
// Geniş sakrotuberal bağın kaudal serbest kenarı: sakrum yanından oturak yumrusuna
ekle('tb-genis-sakrotuberal-bag', 'bag', 0.006, [
  [0.06, 1.5, -0.46],
  [0.085, 1.45, -0.58],
  [0.105, 1.39, -0.69],
  [0.12, 1.33, -0.77],
])

// ===== Damarlar =====
const ens = (p) => r4(p)
ekle('dmr-aorta-ascendens', 'atardamar', 0.014, [[0.025, 1.12, 0.64], [0.02, 1.18, 0.645], [0.01, 1.24, 0.645]].map(ens))
ekle('dmr-arcus-aortae', 'atardamar', 0.014, [[0.01, 1.24, 0.645], [0.018, 1.29, 0.62], [0.025, 1.31, 0.57], [0.025, 1.315, 0.52]].map(ens))
ekle('dmr-aorta-thoracica', 'atardamar', 0.013, [[0.025, 1.315, 0.52], [0.022, 1.345, 0.42], [0.02, 1.36, 0.3], [0.018, 1.37, 0.2]].map(ens))
ekle('dmr-aorta-abdominalis', 'atardamar', 0.012, [[0.018, 1.37, 0.2], [0.015, 1.38, 0.05], [0.012, 1.385, -0.1], [0.01, 1.385, -0.26]].map(ens))
ekle('dmr-truncus-brachiocephalicus', 'atardamar', 0.011, [[0.01, 1.24, 0.65], [0.005, 1.235, 0.72], [0.004, 1.225, 0.8], [0.004, 1.215, 0.86]].map(ens))
ekle('dmr-a-carotis-communis', 'atardamar', 0.0055, [[0.012, 1.22, 0.87], [0.03, 1.32, 0.93], [0.035, 1.44, 0.97], [0.04, 1.56, 1.0], [0.05, 1.67, 1.05], [0.06, 1.76, 1.1], [0.065, 1.82, 1.13]].map(ens))
ekle('dmr-v-jugularis-externa', 'toplardamar', 0.009, [[0.06, 1.2, 0.93], [0.075, 1.32, 0.98], [0.08, 1.44, 1.01], [0.085, 1.56, 1.04], [0.095, 1.67, 1.09], [0.11, 1.76, 1.15], [0.12, 1.81, 1.2]].map(ens), { deriAlti: 0.012 })
ekle('dmr-a-facialis', 'atardamar', 0.003, [[0.12, 1.76, 1.24], [0.12, 1.7, 1.31], [0.135, 1.75, 1.37], [0.135, 1.81, 1.42], [0.125, 1.85, 1.47]].map(ens), { deriAlti: 0.006 })
ekle('dmr-v-facialis', 'toplardamar', 0.0035, [[0.125, 1.77, 1.22], [0.125, 1.71, 1.29], [0.14, 1.76, 1.355], [0.14, 1.82, 1.4], [0.13, 1.87, 1.45]].map(ens), { deriAlti: 0.008 })
ekle('dmr-a-v-transversa-faciei', 'atardamar', 0.0025, [[0.15, 1.92, 1.23], [0.16, 1.9, 1.29], [0.16, 1.89, 1.34]].map(ens), { deriAlti: 0.006 })
ekle('dmr-a-mesenterica-cranialis', 'atardamar', 0.008, [[0.015, 1.375, 0.12], [0.01, 1.32, 0.11], [0.005, 1.25, 0.1], [0.0, 1.18, 0.09]].map(ens))
ekle('dmr-v-cava-caudalis', 'toplardamar', 0.014, [[-0.025, 1.16, 0.58], [-0.05, 1.21, 0.46], [-0.06, 1.26, 0.34], [-0.05, 1.32, 0.18], [-0.04, 1.36, 0.02], [-0.03, 1.37, -0.18]].map(ens))
ekle('dmr-v-portae', 'toplardamar', 0.01, [[-0.06, 1.2, 0.36], [-0.04, 1.17, 0.27], [-0.02, 1.15, 0.17]].map(ens))
ekle('dmr-truncus-pulmonalis', 'atardamar', 0.012, [[0.05, 1.13, 0.67], [0.04, 1.2, 0.665], [0.02, 1.24, 0.62], [0.0, 1.25, 0.57]].map(ens))
ekle('dmr-a-axillaris', 'atardamar', 0.0075, [[0.004, 1.215, 0.82], [0.04, 1.18, 0.83], [0.08, 1.13, 0.81], [0.11, 1.09, 0.79]].map(ens))
ekle('dmr-a-brachialis', 'atardamar', 0.006, [[0.11, 1.09, 0.79], [0.115, 1.03, 0.76], [0.12, 0.98, 0.735], [0.125, 0.94, 0.725]].map(ens))
ekle('dmr-a-mediana', 'atardamar', 0.005, [bacak('on', 0.93, { z: { arkaKemik: 0.004 }, yan: 'ic' }), ...boyunca('on', [0.84, 0.74, 0.64, 0.56], { z: { arkaKemik: 0.006 }, yan: 'ic', xKayma: 0.006 })])
ekle('dmr-v-cephalica', 'toplardamar', 0.0045, [
  ...boyunca('on', [0.56, 0.66, 0.76, 0.86], { z: { arkaKemik: -0.02 }, yan: 'ic' }),
  [0.115, 0.98, 0.78],
  [0.11, 1.07, 0.85],
  [0.09, 1.16, 0.91],
  [0.07, 1.22, 0.94],
].map(ens), { deriAlti: 0.007 })
ekle('dmr-v-cephalica-accessoria', 'toplardamar', 0.0035, boyunca('on', [0.44, 0.52, 0.6, 0.68], { z: { onDeri: 0.006 }, xKayma: -0.006 }), { deriAlti: 0.006 })
ekle('dmr-a-digitalis-palmaris-communis-ii', 'atardamar', 0.0035, boyunca('on', [0.48, 0.4, 0.32, 0.25], { z: { arkaDeri: 0.03 }, yan: 'ic' }))
ekle('dmr-aa-digitales-palmares', 'atardamar', 0.0025, [
  bacak('on', 0.24, { z: { arkaDeri: 0.016 }, yan: 'dis' }),
  bacak('on', 0.19, { z: { arkaKemik: -0.006 }, yan: 'dis' }),
  bacak('on', 0.14, { z: { arkaDeri: 0.012 }, yan: 'dis' }),
  bacak('on', 0.09, { z: { arkaKemik: -0.004 }, yan: 'dis' }),
], { deriAlti: 0.005 })
ekle('dmr-v-saphena-medialis', 'toplardamar', 0.005, [
  bacak('arka', 0.5, { z: { onKemik: -0.01 }, yan: 'ic' }),
  bacak('arka', 0.62, { z: { onKemik: -0.03 }, yan: 'ic' }),
  [0.095, 0.75, -0.69],
  [0.085, 0.88, -0.62],
  [0.075, 1.0, -0.58],
  [0.065, 1.12, -0.52],
].map(ens), { deriAlti: 0.006 })
ekle('dmr-a-femoralis', 'atardamar', 0.0075, [[0.055, 1.22, -0.42], [0.07, 1.14, -0.48], [0.09, 1.04, -0.56], [0.11, 0.96, -0.63]].map(ens))
ekle('dmr-a-metatarsea-dorsalis-iii', 'atardamar', 0.0035, [
  bacak('arka', 0.5, { z: { onKemik: 0.004 }, yan: 'dis', xKayma: -0.006 }),
  ...boyunca('arka', [0.42, 0.34, 0.27], { z: { onKemik: -0.012 }, yan: 'dis', xKayma: -0.004 }),
  bacak('arka', 0.22, { z: { arkaKemik: -0.01 }, yan: 'dis', xKayma: -0.006 }),
])
ekle('dmr-a-iliaca-externa', 'atardamar', 0.009, [[0.01, 1.385, -0.26], [0.035, 1.34, -0.32], [0.05, 1.27, -0.38], [0.055, 1.22, -0.42]].map(ens))
ekle('dmr-a-thoracica-interna', 'atardamar', 0.004, [[0.03, 1.2, 0.83], [0.04, 1.08, 0.79], [0.045, 1.0, 0.72], [0.05, 0.98, 0.6], [0.055, 0.975, 0.48]].map(ens))
ekle('dmr-a-caudalis-mediana', 'atardamar', 0.0035, [[0.0, 1.49, -0.7], [-0.005, 1.465, -0.82], [-0.012, 1.445, -0.95], [-0.015, 1.425, -1.08]].map(ens))
ekle('dmr-v-thoracica-superficialis', 'toplardamar', 0.0045, [[0.2, 1.0, 0.12], [0.22, 0.99, 0.28], [0.22, 1.0, 0.44], [0.2, 1.02, 0.58], [0.17, 1.05, 0.66]].map(ens), { deriAlti: 0.006 })

// ===== Sinirler =====
ekle('snr-n-facialis-rr-buccales', 'sinir', 0.0022, [[0.155, 1.9, 1.22], [0.16, 1.86, 1.28], [0.155, 1.82, 1.35], [0.145, 1.79, 1.42]].map(ens), { deriAlti: 0.007 })
ekle('snr-n-infraorbitalis', 'sinir', 0.0025, [[0.13, 1.87, 1.42], [0.12, 1.83, 1.49], [0.105, 1.8, 1.555]].map(ens), { deriAlti: 0.008 })
ekle('snr-n-mentalis', 'sinir', 0.0018, [[0.075, 1.635, 1.42], [0.07, 1.62, 1.46], [0.068, 1.615, 1.5]].map(ens), { deriAlti: 0.006 })
ekle('snr-n-vagus', 'sinir', 0.0028, [[0.06, 1.82, 1.12], [0.05, 1.7, 1.06], [0.04, 1.57, 1.0], [0.033, 1.44, 0.96], [0.026, 1.32, 0.92], [0.02, 1.23, 0.86], [0.022, 1.26, 0.7], [0.02, 1.29, 0.56], [0.012, 1.3, 0.42]].map(ens))
ekle('snr-n-laryngeus-recurrens', 'sinir', 0.0018, [[0.03, 1.33, 0.55], [0.03, 1.29, 0.6], [0.03, 1.25, 0.72], [0.02, 1.24, 0.85], [0.03, 1.36, 0.96], [0.045, 1.5, 1.01], [0.055, 1.64, 1.07], [0.065, 1.75, 1.13]].map(ens))
ekle('snr-truncus-sympathicus', 'sinir', 0.002, [[0.04, 1.3, 0.78], [0.04, 1.35, 0.62], [0.038, 1.38, 0.47], [0.036, 1.4, 0.3], [0.034, 1.41, 0.1], [0.032, 1.415, -0.1], [0.03, 1.415, -0.25]].map(ens))
ekle('snr-n-phrenicus', 'sinir', 0.0022, [[0.035, 1.27, 0.86], [0.045, 1.2, 0.72], [0.06, 1.13, 0.62], [0.065, 1.12, 0.5], [0.06, 1.15, 0.42]].map(ens))
ekle('snr-n-suprascapularis', 'sinir', 0.0028, [[0.11, 1.37, 0.88], [0.15, 1.38, 0.87], [0.175, 1.39, 0.83], [0.185, 1.43, 0.78]].map(ens))
ekle('snr-n-radialis', 'sinir', 0.0035, [[0.105, 1.15, 0.8], [0.12, 1.1, 0.75], [0.15, 1.06, 0.74], [0.18, 1.02, 0.76], [0.19, 0.96, 0.765], [0.19, 0.9, 0.765]].map(ens))
ekle('snr-n-medianus', 'sinir', 0.003, [[0.105, 1.13, 0.8], [0.115, 1.05, 0.765], [0.12, 0.97, 0.735], bacak('on', 0.88, { z: { arkaKemik: 0.004 }, yan: 'ic' }), ...boyunca('on', [0.76, 0.64, 0.55], { z: { arkaKemik: 0.009 }, yan: 'ic', xKayma: 0.01 })].map(ens))
ekle('snr-n-ulnaris', 'sinir', 0.0028, [[0.105, 1.14, 0.78], [0.12, 1.06, 0.71], [0.135, 0.97, 0.67], bacak('on', 0.86, { z: { arkaDeri: 0.02 }, xKayma: 0.01 }), bacak('on', 0.72, { z: { arkaDeri: 0.016 }, yan: 'dis' }), bacak('on', 0.58, { z: { arkaDeri: 0.012 }, yan: 'dis' })].map(ens))
ekle('snr-n-musculocutaneus', 'sinir', 0.0022, [[0.105, 1.16, 0.83], [0.115, 1.08, 0.82], [0.12, 1.0, 0.8], [0.125, 0.93, 0.79]].map(ens))
ekle('snr-nn-palmares', 'sinir', 0.002, boyunca('on', [0.5, 0.42, 0.34, 0.26, 0.21], { z: { arkaDeri: 0.03 }, yan: 'dis' }))
ekle('snr-nn-metacarpei-palmares', 'sinir', 0.0015, boyunca('on', [0.46, 0.38, 0.3, 0.23], { z: { arkaKemik: 0.002 }, yan: 'dis', xKayma: -0.008 }))
ekle('snr-n-digitalis-palmaris', 'sinir', 0.0018, [
  bacak('on', 0.21, { z: { arkaDeri: 0.02 }, yan: 'dis' }),
  bacak('on', 0.17, { z: { arkaKemik: -0.002 }, yan: 'dis' }),
  bacak('on', 0.13, { z: { arkaDeri: 0.014 }, yan: 'dis' }),
  bacak('on', 0.08, { z: { arkaKemik: -0.006 }, yan: 'dis' }),
], { deriAlti: 0.006 })
ekle('snr-n-femoralis', 'sinir', 0.0035, [[0.04, 1.38, -0.25], [0.06, 1.3, -0.36], [0.085, 1.2, -0.45], [0.115, 1.12, -0.5], [0.14, 1.08, -0.52]].map(ens))
ekle('snr-n-obturatorius', 'sinir', 0.0028, [[0.035, 1.38, -0.32], [0.05, 1.3, -0.44], [0.06, 1.22, -0.55], [0.075, 1.12, -0.6]].map(ens))
ekle('snr-n-ischiadicus', 'sinir', 0.006, [[0.06, 1.47, -0.42], [0.1, 1.4, -0.52], [0.125, 1.3, -0.62], [0.135, 1.18, -0.68], [0.14, 1.05, -0.7], [0.142, 0.96, -0.71]].map(ens))
ekle('snr-n-tibialis', 'sinir', 0.0035, [[0.142, 0.96, -0.71], [0.13, 0.86, -0.76], [0.12, 0.76, -0.81], [0.11, 0.68, -0.86], bacak('arka', 0.6, { z: { arkaKemik: 0.006 }, yan: 'ic' })].map(ens))
ekle('snr-n-fibularis-communis', 'sinir', 0.003, [[0.145, 0.96, -0.71], [0.18, 0.9, -0.67], [0.195, 0.84, -0.64], [0.185, 0.74, -0.66], [0.17, 0.64, -0.74], bacak('arka', 0.54, { z: { onKemik: 0.008 }, yan: 'dis' })].map(ens))
ekle('snr-nn-plantares', 'sinir', 0.002, boyunca('arka', [0.52, 0.44, 0.36, 0.28, 0.21], { z: { arkaDeri: 0.03 }, yan: 'dis' }))
ekle('snr-medulla-spinalis', 'sinir', 0.008, [[0.07, 1.975, 1.1], [0.055, 1.9, 1.05], [0.04, 1.8, 0.97], [0.03, 1.7, 0.925], [0.025, 1.6, 0.885], [0.02, 1.5, 0.84], [0.012, 1.4, 0.8], [0.004, 1.34, 0.76], [0.0, 1.38, 0.66], [0.0, 1.42, 0.5], [0.0, 1.46, 0.3], [0.0, 1.485, 0.1], [0.0, 1.495, -0.1], [0.0, 1.5, -0.3], [0.0, 1.5, -0.4]].map(ens))
ekle('snr-cauda-equina', 'sinir', 0.005, [[0.0, 1.5, -0.3], [0.0, 1.505, -0.45], [0.0, 1.51, -0.58], [0.0, 1.5, -0.68]].map(ens))

// ===== Sağ taraf: çift yapıların aynası =====
// Sol bacak kemikleriyle sağ bacak kemikleri adım pozunda farklı durur; bu yüzden her nokta, yakın
// kemiklerin yerel koordinatına çevrilir, yan ekseni ters çevrilir ve karşı kemiğe taşınır.
// (Modelde iki tarafın kemik eksenleri ayna değil, aynı yöne bakıyor: yan eksen = yerel x.)
// Orta hattaki kemikler (omurga, boyun, baş) kendi orta düzlemlerine göre aynalanır.
const TEK = new Set([
  'dmr-aorta-ascendens', 'dmr-arcus-aortae', 'dmr-aorta-thoracica', 'dmr-aorta-abdominalis', 'dmr-truncus-brachiocephalicus',
  'dmr-a-mesenterica-cranialis', 'dmr-v-cava-caudalis', 'dmr-v-portae', 'dmr-truncus-pulmonalis', 'dmr-a-caudalis-mediana',
  'snr-medulla-spinalis', 'snr-cauda-equina', 'snr-n-laryngeus-recurrens', 'tb-ense-bagi-funikuler', 'tb-supraspinal-bag',
])
const MATRIS = JSON.parse(readFileSync(yol('./ara-veri/kemik-matrisleri.json'), 'utf8'))
const carp = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
]
// 4x4 afin matris tersi (dönme+ölçek+öteleme)
function ters(m) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  const r = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det]
  const t = [m[12], m[13], m[14]]
  const tt = [-(r[0] * t[0] + r[1] * t[1] + r[2] * t[2]), -(r[3] * t[0] + r[4] * t[1] + r[5] * t[2]), -(r[6] * t[0] + r[7] * t[1] + r[8] * t[2])]
  return [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, tt[0], tt[1], tt[2], 1]
}
const konum = (k) => [MATRIS[k][12], MATRIS[k][13], MATRIS[k][14]]
// Kemik parçaları (baş → uç); yakınlık bu parçalara göre ölçülür
const PARCA = [
  ['scapula.L', 'humerus.L'], ['humerus.L', 'radius.L'], ['radius.L', 'metacarpus.L'], ['metacarpus.L', 'fore_pastern.L'],
  ['fore_pastern.L', 'fore_hoof.L'], ['fore_hoof.L', null],
  ['femur.L', 'tibia.L'], ['tibia.L', 'metatarsus.L'], ['metatarsus.L', 'hind_pastern.L'], ['hind_pastern.L', 'hind_hoof.L'], ['hind_hoof.L', null],
  ['pelvis', 'tail_01'], ['spine_01', 'spine_02'], ['spine_02', 'spine_03'], ['spine_03', 'neck_01'],
  ['neck_01', 'neck_02'], ['neck_02', 'neck_03'], ['neck_03', 'neck_04'], ['neck_04', 'neck_05'], ['neck_05', 'head'], ['head', 'muzzle'],
].map(([a, b]) => ({ ad: a, bas: konum(a), son: b ? konum(b) : [konum(a)[0], 0, konum(a)[2] + 0.04] }))
function parcaUzaklik(p, { bas, son }) {
  const ab = son.map((x, i) => x - bas[i])
  const ap = p.map((x, i) => x - bas[i])
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)))
  return Math.hypot(...p.map((x, i) => x - (bas[i] + ab[i] * t)))
}
function aynala(p) {
  const d = PARCA.map((s) => ({ s, d: parcaUzaklik(p, s) })).sort((a, b) => a.d - b.d).slice(0, 2)
  const w = d.map((x) => 1 / (x.d ** 4 + 1e-9))
  const top = w[0] + w[1]
  const sonuc = [0, 0, 0]
  d.forEach(({ s }, k) => {
    const sol = MATRIS[s.ad]
    const sag = MATRIS[s.ad.endsWith('.L') ? s.ad.replace('.L', '.R') : s.ad]
    const yerel = carp(ters(sol), p)
    yerel[0] = -yerel[0] // yan ekseni ters çevir
    const q = carp(sag, yerel)
    for (let i = 0; i < 3; i++) sonuc[i] += (q[i] * w[k]) / top
  })
  return r4(sonuc)
}
const sagSeritler = S.filter((s) => !TEK.has(s.kartId)).map((s) => ({ ...s, yol: s.yol.map(aynala), taraf: 'sag' }))
S.push(...sagSeritler)

writeFileSync(yol('./ara-veri/serit-ham.json'), JSON.stringify(S, null, 1))
console.log(`${S.length} şerit üretildi (${sagSeritler.length} tanesi sağ taraf)`)
