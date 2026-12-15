import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const yukleyici = new GLTFLoader()
yukleyici.setMeshoptDecoder(MeshoptDecoder) // sıkıştırılmış geometriyi açar

export async function glbYukle(url, ilerleme) {
  return yukleyici.loadAsync(url, (e) => {
    if (ilerleme && e.total) ilerleme(e.loaded / e.total)
  })
}

// Modeldeki kemik adları "DEF-spine_03_72" ya da "DEF-humerus.L_57" gibi; three.js noktaları
// siler ("DEF-humerusL_57"). Veride "spine_03" ve "humerus.L" yazıyoruz.
// İkisini de aynı anahtara çeviriyoruz: "spine_03", "humerusL".
const modelKemikAnahtari = (ad) => ad.replace(/^DEF-/, '').replace(/_\d+$/, '').replace(/\./g, '')
export const kemikAnahtari = (veriAdi) => (veriAdi || '').replace(/\./g, '')

export function kemikHaritasi(kok) {
  const harita = new Map()
  kok.traverse((o) => {
    if (o.isBone) harita.set(modelKemikAnahtari(o.name), o)
  })
  return harita
}

// Gövde (deri) ağını bulur: dokulu ana malzeme
export function govdeAglari(kok) {
  const aglar = []
  kok.traverse((o) => {
    if (o.isSkinnedMesh && /Baked/.test(o.material.name)) aglar.push(o)
  })
  return aglar
}

export const v3 = (dizi) => new THREE.Vector3(dizi[0], dizi[1], dizi[2])
