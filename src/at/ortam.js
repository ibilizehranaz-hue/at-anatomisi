import * as THREE from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js'

// Çiftlik ortamı: Poly Haven "Belfast Farmhouse" (CC0) 360° fotoğrafı.
//  - isik.hdr  → atı aydınlatan gerçek gün ışığı ve yansımalar
//  - arka-plan.jpg → görünen gökyüzü ve çayır; zemine "yapıştırılarak" at çimenin üstünde durur
// Güneşin yönü HDR'deki en parlak noktadan bulunur; at çimene o yönde gölge düşürür.

const FOTO_YUKSEKLIGI = 1.8 // fotoğrafı çeken kameranın yerden yüksekliği (m), zemin yansıtması için
const YARICAP = 140
// Ortamın döndürülmesi: çiftlik evi varsayılan yandan bakışta atın arkasında (sol çaprazda),
// güneş ise atın kameraya dönük sol yanını aydınlatacak şekilde
const DONUS = THREE.MathUtils.degToRad(74)

export async function ciftlikOrtamiKur({ scene, renderer, gunes }) {
  const hdr = await new HDRLoader().setDataType(THREE.FloatType).loadAsync('/models/ciftlik/isik.hdr')
  hdr.mapping = THREE.EquirectangularReflectionMapping
  const pmrem = new THREE.PMREMGenerator(renderer)
  const ortamIsigi = pmrem.fromEquirectangular(hdr).texture

  const foto = await new THREE.TextureLoader().loadAsync('/models/ciftlik/arka-plan.jpg')
  foto.colorSpace = THREE.SRGBColorSpace
  foto.mapping = THREE.EquirectangularReflectionMapping
  foto.anisotropy = renderer.capabilities.getMaxAnisotropy()

  const gok = new GroundedSkybox(foto, FOTO_YUKSEKLIGI, YARICAP)
  gok.position.y = FOTO_YUKSEKLIGI - 0.01
  gok.rotation.y = DONUS
  gok.material.toneMapped = false // fotoğraf zaten ton eşlemeli; ikinci kez koyulaşmasın
  gok.material.depthWrite = false
  gok.renderOrder = -1

  // Atın gölgesini çimene düşüren görünmez zemin
  const golgeZemini = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  )
  golgeZemini.rotation.x = -Math.PI / 2
  golgeZemini.position.y = 0.002
  golgeZemini.receiveShadow = true

  // Güneş yönü: HDR'nin en parlak pikseli
  const { width: w, height: h, data } = hdr.image
  let en = 0
  let enI = 0
  for (let i = 0; i < w * h; i++) {
    const l = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]
    if (l > en) {
      en = l
      enI = i
    }
  }
  const u = ((enI % w) + 0.5) / w
  const v = (Math.floor(enI / w) + 0.5) / h
  // three.js eşdikdörtgen eşleme: u = atan2(z, x) / 2π + 0.5 ; v = asin(y) / π + 0.5 (görüntü üstten başlar)
  const az = (u - 0.5) * Math.PI * 2 - DONUS
  const yukseklik = (0.5 - v) * Math.PI
  const yon = new THREE.Vector3(Math.cos(yukseklik) * Math.cos(az), Math.sin(yukseklik), Math.cos(yukseklik) * Math.sin(az))

  return {
    gok,
    golgeZemini,
    ortamIsigi,
    gunesYonu: yon,
    // Güneş ışığını ve gölgeyi gerçek güneşe hizala
    gunesiHizala(hedef = new THREE.Vector3(0, 1, 0)) {
      gunes.position.copy(hedef).addScaledVector(yon, 12)
      gunes.target.position.copy(hedef)
      gunes.target.updateMatrixWorld()
    },
    donus: DONUS,
  }
}
