import * as THREE from 'three'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'

// Tıklama hızlansın diye her ağın görünmeyen, sadeleştirilmiş bir kopyası ("vekil").
// Vekil aynı kemiklere bağlı olduğundan at hareket ederken de doğru yerdedir,
// ama üçgen sayısı ~%8 olduğu için ışın testi çok daha hızlıdır.

const ORAN = 0.08
const onbellek = new Map() // aynı geometriyi paylaşan kopyalar için tek sadeleştirme

function sadelestir(geo) {
  if (onbellek.has(geo)) return onbellek.get(geo)
  // İnce şeritler (tendon, damar…) zaten hafif; sadeleştirilirse tüp çöker ve tıklanamaz
  const ucgen = (geo.index ? geo.index.count : geo.attributes.position.count) / 3
  if (ucgen < 20000) {
    onbellek.set(geo, geo)
    return geo
  }
  const konum = geo.attributes.position
  const duz = new Float32Array(konum.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < konum.count; i++) {
    v.fromBufferAttribute(konum, i)
    duz.set([v.x, v.y, v.z], i * 3)
  }
  const indeks = geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: konum.count }, (_, i) => i)
  const hedef = Math.max(3, Math.floor((indeks.length * ORAN) / 3) * 3)
  const [yeniIndeks] = MeshoptSimplifier.simplify(indeks, duz, 3, hedef, 0.01, ['LockBorder'])
  const vekilGeo = new THREE.BufferGeometry()
  for (const ad of ['position', 'skinIndex', 'skinWeight']) if (geo.attributes[ad]) vekilGeo.setAttribute(ad, geo.attributes[ad])
  vekilGeo.morphAttributes = geo.morphAttributes
  vekilGeo.setIndex(new THREE.BufferAttribute(yeniIndeks, 1))
  onbellek.set(geo, vekilGeo)
  return vekilGeo
}

export async function vekilHazirla() {
  await MeshoptSimplifier.ready
}

export function vekilOlustur(ag) {
  const geo = sadelestir(ag.geometry)
  const vekil = new THREE.SkinnedMesh(geo, ag.material)
  vekil.name = ag.name + ' (tıklama)'
  vekil.visible = false // çizilmez, sadece ışın testinde kullanılır
  vekil.position.copy(ag.position)
  vekil.quaternion.copy(ag.quaternion)
  vekil.scale.copy(ag.scale)
  vekil.morphTargetInfluences = ag.morphTargetInfluences
  vekil.morphTargetDictionary = ag.morphTargetDictionary
  vekil.bind(ag.skeleton, ag.bindMatrix)
  vekil.userData = { ...ag.userData, asil: ag }
  ag.parent.add(vekil)
  ag.userData.vekil = vekil
  return vekil
}
