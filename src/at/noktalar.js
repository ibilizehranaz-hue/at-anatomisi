import * as THREE from 'three'
import { kemikAnahtari, v3 } from './model.js'

// Her kart, atın üzerinde küçük bir küre (nokta) olarak gösterilir.
// Nokta bir kemiğe bağlanır; at yürürken o kemikle birlikte hareket eder.

const KURE = new THREE.SphereGeometry(0.009, 16, 12)

// Seçili noktanın etrafındaki halka (hep kameraya bakar, arkada kalsa da görünür)
export function secimHalkasi() {
  const tuval = document.createElement('canvas')
  tuval.width = tuval.height = 128
  const c = tuval.getContext('2d')
  c.strokeStyle = '#ffffff'
  c.lineWidth = 10
  c.beginPath()
  c.arc(64, 64, 50, 0, Math.PI * 2)
  c.stroke()
  const doku = new THREE.CanvasTexture(tuval)
  doku.colorSpace = THREE.SRGBColorSpace
  const halka = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: doku, depthTest: false, transparent: true }),
  )
  halka.renderOrder = 10
  halka.visible = false
  return halka
}

// Ajanların verdiği konum: bir eklemin dinlenme pozundaki yeri + metre cinsinden kaydırma
export function konumHesapla(kart, kemikler) {
  const ref = kemikler.get(kemikAnahtari(kart.konum.ref))
  if (!ref) {
    console.warn('Bilinmeyen kemik:', kart.konum.ref, kart.id)
    return null
  }
  return ref.getWorldPosition(new THREE.Vector3()).add(v3(kart.konum.ofs))
}

// Noktayı atın sol deri yüzeyine oturtur (x ekseni boyunca).
// Önde bir bacak varsa yanlış yüzeye oturmasın diye, verilen x'e en yakın dış yüzeyi seçer.
export function deriyeOturt(P, izgara) {
  const en = izgara.solYuzey(P)
  if (!en) return { nokta: P, normal: null }
  return { nokta: en.nokta.clone().addScaledVector(en.normal, 0.005), normal: en.normal }
}

// Noktayı en yakın kemik yüzeyine oturtur (gerçek iskelet taraması yüklüyse)
export function iskeleteOturt(P, kemikNoktalari) {
  if (!kemikNoktalari || !kemikNoktalari.length) return { nokta: P, normal: null }
  let en = null
  let enUzaklik = Infinity
  for (const k of kemikNoktalari) {
    const d = k.distanceToSquared(P)
    if (d < enUzaklik) {
      enUzaklik = d
      en = k
    }
  }
  return { nokta: en.clone(), normal: null }
}

export function noktaOlustur(kart, malzeme, P, normal, kemik) {
  const nokta = new THREE.Mesh(KURE, malzeme)
  nokta.userData = { kart, normal }
  kemik.updateWorldMatrix(true, false)
  nokta.position.copy(kemik.worldToLocal(P.clone()))
  // Kemik ölçekliyse kürenin boyutu bozulmasın
  const olcek = kemik.getWorldScale(new THREE.Vector3())
  nokta.scale.set(1 / olcek.x, 1 / olcek.y, 1 / olcek.z)
  nokta.userData.temelOlcek = nokta.scale.clone()
  kemik.add(nokta)
  return nokta
}

// Ekranda imlece en yakın görünür noktayı bulur (küçük küreleri tutturmak kolay olsun diye)
const gecici = new THREE.Vector3()
const kameraYonu = new THREE.Vector3()
export function enYakinNokta(noktalar, camera, x, y, genislik, yukseklik, esik = 14) {
  let en = null
  let enD = esik * esik
  for (const n of noktalar) {
    if (!n.visible || !n.parent || n.material.opacity < 0.3) continue
    n.getWorldPosition(gecici)
    // Deri yüzeyindeki nokta kameraya arkasını dönmüşse (atın öbür yüzü) seçilmesin
    if (n.userData.normal) {
      kameraYonu.copy(camera.position).sub(gecici)
      if (kameraYonu.dot(n.userData.normal) < 0) continue
    }
    gecici.project(camera)
    if (gecici.z > 1) continue
    const sx = ((gecici.x + 1) / 2) * genislik
    const sy = ((1 - gecici.y) / 2) * yukseklik
    const d = (sx - x) ** 2 + (sy - y) ** 2
    if (d < enD) {
      enD = d
      en = n
    }
  }
  return en
}
