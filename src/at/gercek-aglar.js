import * as THREE from 'three'
import { glbYukle, kemikAnahtari } from './model.js'
import { vurguEkle } from './vurgu.js'

// Gerçek taramalar: iskelet (SHADOWFAX), kafatası (Edinburgh CT), kalp ve bağırsak.
// Dosyalar araclar/iskelet-donustur.mjs ile atın dinlenme pozuna oturtulmuş olarak gelir.
// Burada her ağı, kendi katmanındaki atın kemiklerine "deri" gibi bağlıyoruz (skinning):
// at yürürken kemikler ve organlar da onunla birlikte hareket eder.

const DOSYALAR = ['/models/iskelet.glb', '/models/kafatasi.glb', '/models/kalp.glb', '/models/bagirsak.glb']

const KEMIK_MALZEMESI = () =>
  new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 0.55, metalness: 0, transparent: false })
// Bağırsak taraması soluk gri-mavi renkte; doğal pembe-ten tonuyla çarpıyoruz
const ORGAN_RENGI = { bagirsak: '#f3b9a3', kalp: '#ffffff' }
const ORGAN_MALZEMESI = (ad) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, color: ORGAN_RENGI[ad] || '#ffffff', roughness: 0.5, metalness: 0, transparent: false })

export async function dosyaVarMi(url) {
  try {
    const c = await fetch(url, { method: 'HEAD' })
    return c.ok && !(c.headers.get('content-type') || '').includes('text/html')
  } catch {
    return false
  }
}

// Bir kemiğin "boyu": başından en uzaktaki alt kemiğe kadar (kafa için burun, leğen için kuyruk kökü…)
function kemikParcasi(kemik) {
  const bas = kemik.getWorldPosition(new THREE.Vector3())
  let son = null
  let enUzak = 0.01
  for (const c of kemik.children) {
    if (!c.isBone) continue
    const p = c.getWorldPosition(new THREE.Vector3())
    const d = p.distanceTo(bas)
    if (d > enUzak) {
      enUzak = d
      son = p
    }
  }
  return { bas, son: son || bas.clone().add(new THREE.Vector3(0, -0.05, 0)) }
}

const gecici = new THREE.Vector3()
function parcayaUzaklik(p, { bas, son }) {
  const ab = gecici.subVectors(son, bas)
  const t = THREE.MathUtils.clamp(p.clone().sub(bas).dot(ab) / ab.lengthSq(), 0, 1)
  return p.distanceTo(bas.clone().addScaledVector(ab, t))
}

// Sıkıştırılmış (nicemlenmiş) geometriyi dünya koordinatlarında düz Float32 geometriye çevirir
function dunyaGeometrisi(ag) {
  ag.updateWorldMatrix(true, false)
  const g = ag.geometry
  const n = g.attributes.position.count
  const konum = new Float32Array(n * 3)
  const normal = new Float32Array(n * 3)
  const v = new THREE.Vector3()
  const normalMatrisi = new THREE.Matrix3().getNormalMatrix(ag.matrixWorld)
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(ag.matrixWorld)
    konum.set([v.x, v.y, v.z], i * 3)
    if (g.attributes.normal) {
      v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(normalMatrisi).normalize()
      normal.set([v.x, v.y, v.z], i * 3)
    }
  }
  const yeni = new THREE.BufferGeometry()
  yeni.setAttribute('position', new THREE.BufferAttribute(konum, 3))
  yeni.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  if (g.attributes.color) yeni.setAttribute('color', g.attributes.color)
  yeni.setIndex(g.index)
  if (!g.attributes.normal) yeni.computeVertexNormals()
  return yeni
}

// Katmanın kemiklerinden, dünya koordinatlarında bağlanmış bir iskelet nesnesi
export function katmanIskeleti(L) {
  if (L.iskelet) return L.iskelet
  let kaynak = null
  L.hayalet.traverse((o) => {
    if (o.isSkinnedMesh && !kaynak) kaynak = o.skeleton
  })
  L.hayalet.updateMatrixWorld(true)
  const terslar = kaynak.bones.map((b) => b.matrixWorld.clone().invert())
  L.iskelet = new THREE.Skeleton(kaynak.bones, terslar)
  return L.iskelet
}

export function deriAgirliklari(geo, iskelet, adaylar) {
  const n = geo.attributes.position.count
  const indeks = new Uint16Array(n * 4)
  const agirlik = new Float32Array(n * 4)
  const sira = adaylar.map((k) => iskelet.bones.indexOf(k))
  const parcalar = adaylar.map(kemikParcasi)
  const p = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    if (adaylar.length === 1) {
      indeks[i * 4] = sira[0]
      agirlik[i * 4] = 1
      continue
    }
    p.fromBufferAttribute(geo.attributes.position, i)
    const d = parcalar.map((s, k) => ({ k, d: parcayaUzaklik(p, s) })).sort((a, b) => a.d - b.d)
    // En yakın iki kemik; yakın olan daha ağır basar (geçişler yumuşak olsun)
    const w0 = 1 / (d[0].d ** 4 + 1e-8)
    const w1 = 1 / (d[1].d ** 4 + 1e-8)
    indeks[i * 4] = sira[d[0].k]
    indeks[i * 4 + 1] = sira[d[1].k]
    agirlik[i * 4] = w0 / (w0 + w1)
    agirlik[i * 4 + 1] = w1 / (w0 + w1)
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(indeks, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(agirlik, 4))
}

// Taramaları yükler, katmanlara ekler. İskelet noktalarının oturtulacağı kemik yüzeyi köşelerini döndürür.
export async function gercekAglariEkle(katmanlar) {
  const iskeletKoseleri = []
  for (const url of DOSYALAR) {
    if (!(await dosyaVarMi(url))) continue
    let gltf
    try {
      gltf = await glbYukle(url)
    } catch (h) {
      console.warn('Yüklenemedi:', url, h)
      continue
    }
    gltf.scene.updateMatrixWorld(true)
    const aglar = []
    gltf.scene.traverse((o) => {
      if (o.isMesh) aglar.push(o)
    })
    for (const ag of aglar) {
      // Bilgiler düğümün "extras" alanında: hangi katman, hangi kemikler
      const bilgi = ag.userData.katman ? ag.userData : ag.parent?.userData || {}
      const L = katmanlar.find((k) => k.tanim.id === bilgi.katman)
      if (!L) continue
      const iskelet = katmanIskeleti(L)
      const adaylar = (bilgi.kemikler || []).map((k) => L.kemikler.get(kemikAnahtari(k))).filter(Boolean)
      if (!adaylar.length) continue
      const geo = dunyaGeometrisi(ag)
      deriAgirliklari(geo, iskelet, adaylar)
      const malzeme = bilgi.katman === 'iskelet' ? KEMIK_MALZEMESI() : ORGAN_MALZEMESI(ag.name)
      vurguEkle(malzeme, L.i)
      const yeni = new THREE.SkinnedMesh(geo, malzeme)
      yeni.name = ag.name
      yeni.frustumCulled = false
      yeni.userData.katmanId = L.tanim.id
      yeni.bind(iskelet, new THREE.Matrix4())
      L.kok.add(yeni)
      L.aglar.push(yeni)
      if (bilgi.katman === 'iskelet') {
        const pos = geo.attributes.position
        const liste = []
        for (let i = 0; i < pos.count; i += 3) {
          const v = new THREE.Vector3().fromBufferAttribute(pos, i)
          iskeletKoseleri.push(v)
          liste.push(v)
        }
        // Kart belli bir taramaya oturmak isterse (ör. "kafatasi") onun köşeleri ayrıca tutulur
        iskeletKoseleri[ag.name] = liste
      }
    }
  }
  return iskeletKoseleri
}
