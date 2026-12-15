import * as THREE from 'three'
import { katmanIskeleti, deriAgirliklari } from './gercek-aglar.js'
import { vurguEkle } from './vurgu.js'

// Tendon, bağ, damar ve sinirler: ücretsiz 3D modelleri olmadığı için, gerçek iskelete göre
// konumlanmış ince şeritler (tüpler) olarak çizilir. Her şerit en yakın kemiklere bağlanır;
// at yürürken bükülür. Şeride tıklanınca kendi kartı açılır.

const RENK = {
  // Gerçekte sedef beyazıdırlar; kemikten ayırt edilsinler diye katman rengine (turkuaz) çalan tonlar
  tendon: '#c4ece2',
  bag: '#86d3bf',
  atardamar: '#c62832',
  toplardamar: '#3c5fc4',
  sinir: '#f2cf4a',
  lenf: '#8fd18a',
}

// Şeridin bağlanabileceği kemikler: bulunduğu bölgeye göre en yakın iki kemik seçilir
const ADAY_KEMIKLER = [
  'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'neck_02', 'neck_03', 'neck_04', 'neck_05', 'head', 'jaw',
  'tail_01', 'tail_02',
  'scapula.L', 'humerus.L', 'radius.L', 'metacarpus.L', 'fore_pastern.L', 'fore_hoof.L',
  'femur.L', 'tibia.L', 'metatarsus.L', 'hind_pastern.L', 'hind_hoof.L',
  'scapula.R', 'humerus.R', 'radius.R', 'metacarpus.R', 'fore_pastern.R', 'fore_hoof.R',
  'femur.R', 'tibia.R', 'metatarsus.R', 'hind_pastern.R', 'hind_hoof.R',
]

export function seritleriEkle(katmanlar, seritVerisi, kemikAnahtari) {
  const eklenen = []
  for (const s of seritVerisi) {
    const L = katmanlar.find((k) => k.tanim.id === s.katman)
    if (!L || !s.yol || s.yol.length < 2) continue
    const noktalar = s.yol.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    const egri = new THREE.CatmullRomCurve3(noktalar, false, 'centripetal')
    const parca = Math.max(12, Math.round(egri.getLength() / 0.008))
    const geo = new THREE.TubeGeometry(egri, parca, s.yaricap || 0.006, 10, false)

    // Yolun geçtiği bölgedeki kemikler (çok uzaktakileri eleyerek hızlandır)
    const iskelet = katmanIskeleti(L)
    const kutu = new THREE.Box3().setFromPoints(noktalar).expandByScalar(0.35)
    const adaylar = ADAY_KEMIKLER.map((k) => L.kemikler.get(kemikAnahtari(k)))
      .filter((k) => k && kutu.containsPoint(k.getWorldPosition(new THREE.Vector3())))
    if (adaylar.length < 2) adaylar.push(...ADAY_KEMIKLER.map((k) => L.kemikler.get(kemikAnahtari(k))).filter(Boolean))
    deriAgirliklari(geo, iskelet, [...new Set(adaylar)])

    const malzeme = new THREE.MeshStandardMaterial({
      color: RENK[s.tur] || L.tanim.renk,
      roughness: s.tur === 'tendon' || s.tur === 'bag' ? 0.35 : 0.5,
      metalness: 0,
      emissive: '#000000',
    })
    vurguEkle(malzeme, L.i)
    const ag = new THREE.SkinnedMesh(geo, malzeme)
    ag.name = 'serit:' + s.kartId
    ag.frustumCulled = false
    ag.userData.katmanId = L.tanim.id
    ag.userData.kartId = s.kartId
    ag.bind(iskelet, new THREE.Matrix4())
    L.kok.add(ag)
    L.aglar.push(ag)
    eklenen.push(ag)
  }
  return eklenen
}
