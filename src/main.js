import * as THREE from 'three'
import './style.css'

// Sahne, kamera ve renderer
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x111111)

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100)
camera.position.z = 3

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
document.querySelector('#app').appendChild(renderer.domElement)

// Her yüzü farklı renkte bir küp
const colors = [0xff4d4d, 0xffa64d, 0xffff4d, 0x4dff88, 0x4da6ff, 0xb84dff]
const materials = colors.map((color) => new THREE.MeshStandardMaterial({ color }))
const cube = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), materials)
scene.add(cube)

// Işıklar
scene.add(new THREE.AmbientLight(0xffffff, 0.5))
const light = new THREE.DirectionalLight(0xffffff, 2)
light.position.set(2, 3, 4)
scene.add(light)

// Pencere boyutu değişince uyarla
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

// Animasyon döngüsü
const clock = new THREE.Clock()
renderer.setAnimationLoop(() => {
  const delta = clock.getDelta()
  cube.rotation.x += delta * 0.8
  cube.rotation.y += delta * 1.2
  renderer.render(scene, camera)
})
