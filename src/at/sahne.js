import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'

// Renderer, kamera, ışıklar ve zemin
export function sahneKur(kap) {
  const genislik = () => kap.clientWidth
  const yukseklik = () => kap.clientHeight

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(genislik(), yukseklik())
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  kap.appendChild(renderer.domElement)

  // Katman adlarını 3D sahnenin üstünde HTML olarak göstermek için
  const etiketRenderer = new CSS2DRenderer()
  etiketRenderer.setSize(genislik(), yukseklik())
  etiketRenderer.domElement.className = 'etiket-katmani'
  kap.appendChild(etiketRenderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x15171c)

  // Stüdyo ortamı: odadan yansıyan yumuşak ışık (çiftlik ortamı yüklenene kadar ve "Stüdyo" seçilince)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const odaOrtami = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = odaOrtami
  scene.environmentIntensity = 0.7

  const gunes = new THREE.DirectionalLight(0xffffff, 1.6)
  gunes.position.set(4, 6, 3)
  // Gölge sadece atın durduğu bölgeyi kapsar (ayrık görünümde öndeki deri katmanı)
  gunes.shadow.mapSize.set(2048, 2048)
  gunes.shadow.camera.left = -2.6
  gunes.shadow.camera.right = 2.6
  gunes.shadow.camera.top = 2.6
  gunes.shadow.camera.bottom = -2.6
  gunes.shadow.camera.near = 2
  gunes.shadow.camera.far = 25
  gunes.shadow.bias = -0.0004
  gunes.shadow.normalBias = 0.02
  scene.add(gunes, gunes.target)
  const arkaIsik = new THREE.DirectionalLight(0x9fb4ff, 0.5)
  arkaIsik.position.set(-4, 3, -5)
  scene.add(arkaIsik)

  const zemin = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64),
    new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 1 }),
  )
  zemin.rotation.x = -Math.PI / 2
  scene.add(zemin)
  const izgara = new THREE.GridHelper(120, 120, 0x2b2f38, 0x22252c)
  izgara.position.y = 0.002
  scene.add(izgara)

  const camera = new THREE.PerspectiveCamera(38, genislik() / yukseklik(), 0.05, 300)
  camera.position.set(5.2, 1.5, 0.3)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 1.05, 0.2)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 0.3
  controls.maxDistance = 80
  controls.maxPolarAngle = Math.PI * 0.495 // zeminin altına inme

  window.addEventListener('resize', () => {
    camera.aspect = genislik() / yukseklik()
    camera.updateProjectionMatrix()
    renderer.setSize(genislik(), yukseklik())
    etiketRenderer.setSize(genislik(), yukseklik())
  })

  return { renderer, etiketRenderer, scene, camera, controls, gunes, arkaIsik, zemin, izgara, odaOrtami }
}

// Kamerayı yumuşakça yeni bir hedefe götürür
export function kameraUcusu(camera, controls) {
  let ucus = null
  const basla = (hedef, konum, sure = 0.9) => {
    ucus = {
      t: 0,
      sure,
      hedef0: controls.target.clone(),
      konum0: camera.position.clone(),
      hedef1: hedef.clone(),
      konum1: konum.clone(),
    }
  }
  const guncelle = (dt) => {
    if (!ucus) return
    ucus.t = Math.min(1, ucus.t + dt / ucus.sure)
    const k = ucus.t < 0.5 ? 4 * ucus.t ** 3 : 1 - (-2 * ucus.t + 2) ** 3 / 2 // yumuşak hızlanıp yavaşlama
    controls.target.lerpVectors(ucus.hedef0, ucus.hedef1, k)
    camera.position.lerpVectors(ucus.konum0, ucus.konum1, k)
    if (ucus.t >= 1) ucus = null
  }
  const iptal = () => (ucus = null)
  return { basla, guncelle, iptal, aktif: () => !!ucus }
}
