import * as THREE from 'three'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import './stil.css'
import { KATMANLAR } from './katman-tanimlari.js'
import { sahneKur, kameraUcusu } from './sahne.js'
import { hayaletMalzemesi } from './hayalet.js'
import { glbYukle, kemikHaritasi, govdeAglari, kemikAnahtari } from './model.js'
import { Hareket } from './hareket.js'
import { YuzeyIzgarasi } from './deri-izgarasi.js'
import { secimHalkasi, konumHesapla, deriyeOturt, iskeleteOturt, noktaOlustur, enYakinNokta } from './noktalar.js'
import { gercekAglariEkle } from './gercek-aglar.js'
import { VURGU, vurguEkle, agiParlat } from './vurgu.js'
import { vekilHazirla, vekilOlustur } from './tiklama-vekili.js'
import { ciftlikOrtamiKur } from './ortam.js'
import { arayuzKur } from './arayuz.js'
import { tiklamaSesi, atSesi, sesiAc, burunSolugu } from './ses.js'
import { NalSesleri } from './nal-sesleri.js'
import kartVerisi from './veri/kartlar.json'
import seritVerisi from './veri/seritler.json'
import { seritleriEkle } from './seritler.js'

const ARALIK = 3.1 // "Katmanları ayır" %100 iken katmanlar arası mesafe (metre)
const MERKEZ_Y = 1.1 // atın gövde yüksekliği civarı (kamera hedefi)
const SOL_PANEL = 324 // sol liste + boşluk (px)
const SAG_PANEL = 394 // sağ kart + boşluk (px)

const kap = document.getElementById('sahne')
const { renderer, etiketRenderer, scene, camera, controls, gunes, arkaIsik, zemin, izgara, odaOrtami } = sahneKur(kap)
const ucus = kameraUcusu(camera, controls)
controls.addEventListener('start', () => ucus.iptal())

const durum = {
  derinlik: 0, // 0 = deri, 1 = kaslar … 6 = organlar (en dıştaki görünür katman)
  ayristir: 0, // 0 = birleşik, 1 = tamamen ayrık
  acik: new Set(KATMANLAR.map((k) => k.id)),
  secili: null,
  odak: 0, // ayrık görünümde kameranın baktığı katman
  arkaPlan: 'ciftlik', // 'ciftlik' | 'studyo'
}
let ciftlik = null // çiftlik ortamı (yüklenince)

const kartlar = kartVerisi.filter((k) => KATMANLAR.some((t) => t.id === k.katman))
const kartHaritasi = new Map(kartlar.map((k) => [k.id, k]))

const ui = arayuzKur(kartlar, {
  katmanAcKapa,
  kartSec,
  kartKapat,
  hareket: hareketSec,
  kisne: atSesi,
  gorunum,
  derinlik: (d) => {
    durum.derinlik = d
    gorunurlukGuncelle()
  },
  ayristir: (e) => {
    durum.ayristir = e
    gorunurlukGuncelle()
    hepsiniSigdir(false)
  },
  arkaPlan: (secim) => {
    durum.arkaPlan = secim
    arkaPlanUygula()
  },
})

const katmanlar = []
const noktaHaritasi = new Map()
const tumNoktalar = []
let hareket = null
let nallar = null // koşarken nal sesleri (dış görünüşlü atın toynaklarından)
const dokuluMalzemeler = []
const dokuluAglar = []
const halka = secimHalkasi()
scene.add(halka)

basla().catch((h) => {
  console.error(h)
  document.getElementById('yukleniyor').textContent = 'Model yüklenemedi: ' + h.message
})

async function basla() {
  const gltf = await glbYukle('/models/at.glb', (o) => ui.yuklemeYaz(o))
  hareket = new Hareket(gltf.animations)

  // Her katman için atın bir kopyası: deri katmanı dokulu asıl model,
  // diğerleri saydam "hayalet" gövde. Noktalar kendi kopyasının kemiklerine bağlanır.
  for (const [i, tanim] of KATMANLAR.entries()) {
    const kok = new THREE.Group()
    kok.name = tanim.id
    scene.add(kok)

    const hayalet = SkeletonUtils.clone(gltf.scene)
    const hMalzeme = hayaletMalzemesi(tanim.id === 'deri' ? '#d8c3a8' : tanim.renk)
    vurguEkle(hMalzeme, i, { hayalet: true })
    const hayaletAglari = []
    hayalet.traverse((o) => {
      if (!o.isMesh) return
      o.frustumCulled = false
      if (/Baked/.test(o.material.name)) {
        o.material = hMalzeme
        o.userData.katmanId = tanim.id
        o.userData.hayalet = true
        hayaletAglari.push(o)
      } else o.visible = false // göz, yele, dil hayalette gösterilmez
    })
    kok.add(hayalet)
    hareket.ekle(hayalet)

    let dokulu = null
    if (tanim.id === 'deri') {
      dokulu = gltf.scene
      dokulu.traverse((o) => {
        if (!o.isMesh) return
        o.frustumCulled = false
        o.userData.katmanId = 'deri'
        dokuluAglar.push(o)
        const m = o.material
        if (dokuluMalzemeler.includes(m)) return
        m.userData.aslindaSaydam = m.transparent
        if (/Baked/.test(m.name)) vurguEkle(m, 0)
        dokuluMalzemeler.push(m)
      })
      kok.add(dokulu)
      hareket.ekle(dokulu)
      nallar = new NalSesleri(dokulu)
    }

    // Ayrık görünümde katmanın üstünde adı yazan, tıklanabilir etiket
    const dugme = document.createElement('button')
    dugme.className = 'katman-etiketi3d'
    dugme.textContent = tanim.ad
    dugme.style.setProperty('--renk', tanim.renk)
    dugme.addEventListener('click', () => katmanaOdaklan(i))
    const etiket = new CSS2DObject(dugme)
    etiket.position.set(0, 2.55, 0.1)
    kok.add(etiket)

    const model = dokulu || hayalet
    katmanlar.push({
      tanim,
      i,
      kok,
      hayalet,
      hayaletAglari,
      hMalzeme,
      dokulu,
      model,
      kemikler: kemikHaritasi(model),
      noktaMalzemesi: new THREE.MeshBasicMaterial({ color: tanim.renk, transparent: true }),
      noktalar: [],
      aglar: [], // gerçek taramalar (kemik, kalp, bağırsak…)
      etiket,
    })
  }
  scene.updateMatrixWorld(true)

  // Gerçek taramalar (iskelet, kafatası, organlar) — dosyalar varsa yüklenir
  const deri = katmanlar[0]
  const iskeletKoseleri = await gercekAglariEkle(katmanlar, deri.kemikler)
  // Tendon, bağ, damar ve sinir şeritleri (dinlenme pozunda kemiklere bağlanır)
  seritleriEkle(katmanlar, seritVerisi, kemikAnahtari)

  // Kart noktalarını yerleştir
  const izgara = new YuzeyIzgarasi(govdeAglari(deri.dokulu))
  for (const kart of kartlar) {
    const L = katmanlar.find((x) => x.tanim.id === kart.katman)
    const P = konumHesapla(kart, deri.kemikler)
    if (!P) continue
    let s = { nokta: P, normal: null }
    if (kart.konum.yuzey === 'deri') s = deriyeOturt(P, izgara)
    else if (kart.konum.yuzey === 'iskelet') s = iskeleteOturt(P, iskeletKoseleri[kart.konum.ag] || iskeletKoseleri)
    const kemik =
      L.kemikler.get(kemikAnahtari(kart.konum.kemik || '')) || L.kemikler.get(kemikAnahtari(kart.konum.ref))
    const n = noktaOlustur(kart, L.noktaMalzemesi, s.nokta, s.normal, kemik)
    n.userData.katman = L
    L.noktalar.push(n)
    tumNoktalar.push(n)
    noktaHaritasi.set(kart.id, n)
  }

  // Tıklama için sadeleştirilmiş görünmez kopyalar; sınır küreleri dinlenme pozunda hesaplanıp
  // hareket payıyla büyütülür
  await vekilHazirla()
  scene.updateMatrixWorld(true)
  for (const ag of tiklanabilirAglar()) {
    const vekil = vekilOlustur(ag)
    vekil.computeBoundingSphere()
    vekil.boundingSphere.radius *= 1.6
    vekil.computeBoundingBox()
    vekil.boundingBox.expandByScalar(vekil.boundingSphere.radius * 0.3)
  }

  // Çiftlik ortamı (gökyüzü, çayır, gün ışığı ve gölge); yüklenemezse stüdyo görünümünde kalır
  try {
    ciftlik = await ciftlikOrtamiKur({ scene, renderer, gunes })
    scene.add(ciftlik.gok, ciftlik.golgeZemini)
    // Deri, iskelet, organlar ve şeritler çimene gölge düşürür (deri soyulunca da at "yerde" dursun)
    for (const ag of dokuluAglar) ag.castShadow = true
    for (const L of katmanlar) for (const ag of L.aglar) ag.castShadow = true
  } catch (h) {
    console.warn('Çiftlik ortamı yüklenemedi, stüdyo görünümü kullanılıyor:', h)
    durum.arkaPlan = 'studyo'
  }
  arkaPlanUygula()

  // Noktalar dinlenme pozunda yerleştirildi ve kemiklere bağlandı; artık doğal duruşa geçebiliriz
  hareket.durus()
  gorunurlukGuncelle()
  ui.kaydiricilariYaz(durum.derinlik, durum.ayristir)
  ui.hareketGoster(null, false)
  ui.yuklemeYaz(1, true)
  etkilesimKur()
  renderer.setAnimationLoop(dongu)
  // Geliştirme sırasında konsoldan incelemek için
  if (import.meta.env.DEV) {
    window.__at = { THREE, katmanlar, scene, camera, controls, hareket, durum, tumNoktalar, gltf, VURGU, dokuluAglar }
    const kontrol = new URLSearchParams(location.search).get('kontrol')
    if (kontrol) kontrolModu(kontrol)
  }
}

// Geliştirici kontrolü: ?kontrol=kaslar → o katmanın tüm noktaları adlarıyla görünür
// (noktaların anatomik olarak doğru yerde olup olmadığını gözle denetlemek için)
function kontrolModu(katmanId) {
  const L = katmanlar.find((x) => x.tanim.id === katmanId)
  if (!L) return
  durum.derinlik = L.i === 0 ? 0 : Math.max(1, L.i)
  for (const K of katmanlar) if (K !== L) durum.acik.delete(K.tanim.id)
  gorunurlukGuncelle()
  for (const n of L.noktalar) {
    const e = document.createElement('div')
    e.className = 'kontrol-etiketi'
    e.textContent = n.userData.kart.ad
    const o = new CSS2DObject(e)
    o.center.set(0, 0.5)
    n.add(o)
  }
}

// ---------- Arka plan: çiftlik ya da stüdyo ----------

function arkaPlanUygula() {
  const ciftlikMi = durum.arkaPlan === 'ciftlik' && !!ciftlik
  if (ciftlik) {
    ciftlik.gok.visible = ciftlikMi
    ciftlik.golgeZemini.visible = ciftlikMi
  }
  zemin.visible = !ciftlikMi
  izgara.visible = !ciftlikMi
  gunes.castShadow = ciftlikMi
  if (ciftlikMi) {
    scene.environment = ciftlik.ortamIsigi
    scene.environmentRotation.y = ciftlik.donus
    scene.environmentIntensity = 1.0
    gunes.intensity = 2.4
    arkaIsik.intensity = 0.2
    ciftlik.gunesiHizala()
  } else {
    scene.environment = odaOrtami
    scene.environmentRotation.y = 0
    scene.environmentIntensity = 0.7
    gunes.intensity = 1.6
    arkaIsik.intensity = 0.5
    gunes.position.set(4, 6, 3)
    gunes.target.position.set(0, 0, 0)
    gunes.target.updateMatrixWorld()
  }
  ui.arkaPlanGoster(durum.arkaPlan)
  if (katmanlar.length) gorunurlukGuncelle()
}

// ---------- Görünürlük: derinlik ve ayrıştırma ----------

const sinirla = (x, a, b) => Math.min(b, Math.max(a, x))
const yumusak = (a, b, x) => {
  const t = sinirla((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function dokuluOpaklik(o) {
  for (const m of dokuluMalzemeler) {
    const saydam = m.userData.aslindaSaydam || o < 0.999
    if (m.transparent !== saydam) {
      m.transparent = saydam
      m.needsUpdate = true
    }
    m.opacity = o
    m.depthWrite = o > 0.6
  }
  // Kök nesneyi değil sadece ağları gizliyoruz: noktalar kemiklere bağlı, onlar görünür kalmalı
  for (const ag of dokuluAglar) ag.visible = o > 0.01 && ag.userData.gizli !== true
}

function gorunurlukGuncelle() {
  const d = durum.derinlik
  const s = yumusak(0, 0.15, durum.ayristir) // 0 = birleşik, 1 = ayrık
  const v = (i) => sinirla(i + 1 - d, 0, 1) // derinliğe göre soyulma (1 = duruyor)
  const ic = yumusak(0.3, 0.7, d) // deri soyulmaya başlayınca iç katmanlar belirir
  let sira = 0
  for (const L of katmanlar) {
    const acik = durum.acik.has(L.tanim.id)
    L.kok.position.z = acik ? -sira * ARALIK * durum.ayristir : 0
    if (acik) sira++

    const birlesik = L.i === 0 ? v(0) : ic * v(L.i)
    const gor = acik ? birlesik + (1 - birlesik) * s : 0
    L.noktaMalzemesi.opacity = gor
    for (const n of L.noktalar) n.visible = gor > 0.02
    for (const a of L.aglar) {
      a.traverse((o) => {
        if (!o.isMesh) return
        o.material.opacity = gor
        const saydam = gor < 0.999
        if (o.material.transparent !== saydam) {
          o.material.transparent = saydam
          o.material.needsUpdate = true
        }
      })
      a.visible = gor > 0.02
    }

    if (L.i === 0) {
      const doku = acik ? v(0) + (1 - v(0)) * s : 0
      dokuluOpaklik(doku)
      L.hMalzeme.opacity = (1 - s) * (1 - (acik ? v(0) : 0)) // birleşikte gövde silueti
    } else {
      L.hMalzeme.opacity = acik ? s : 0
    }
    for (const ag of L.hayaletAglari) ag.visible = L.hMalzeme.opacity > 0.01
    L.etiket.visible = acik && s > 0.5
  }
  // Deri soyulup röntgen görünümüne geçildikçe ya da katmanlar ayrıldıkça çiftlik fotoğrafı
  // hafifçe karartılır: saydam katmanlar ve noktalar parlak gökyüzünde kaybolmasın
  if (ciftlik) {
    const karart = Math.max(yumusak(0.2, 1.0, d) * (1 - s), s) * 0.55
    ciftlik.gok.material.color.setScalar(1 - karart)
  }
  ui.kaydiricilariYaz(durum.derinlik, durum.ayristir)
}

function katmanAcKapa(id, zorlaAc = false) {
  if (zorlaAc) durum.acik.add(id)
  else if (durum.acik.has(id)) durum.acik.delete(id)
  else durum.acik.add(id)
  ui.katmanDugmesiYaz(id, durum.acik.has(id))
  gorunurlukGuncelle()
  if (durum.ayristir > 0.01 && !zorlaAc) hepsiniSigdir(true)
}

// ---------- Kamera ----------

function katmanMerkezi(L) {
  return new THREE.Vector3(0, MERKEZ_Y, L.kok.position.z + 0.2)
}

function hepsiniSigdir(animasyonlu) {
  const aciklar = katmanlar.filter((L) => durum.acik.has(L.tanim.id))
  if (!aciklar.length) return
  const zler = aciklar.map((L) => L.kok.position.z)
  const zMin = Math.min(...zler) - 1.3
  const zMax = Math.max(...zler) + 1.7
  const merkez = new THREE.Vector3(0, MERKEZ_Y, (zMin + zMax) / 2)
  const yariUzunluk = (zMax - zMin) / 2
  const dikey = THREE.MathUtils.degToRad(camera.fov)
  const W = kap.clientWidth
  const bosOran = (W - SOL_PANEL - (durum.secili ? SAG_PANEL : 12)) / W // panellerin kapatmadığı kısım
  const yatay = 2 * Math.atan(Math.tan(dikey / 2) * camera.aspect * bosOran)
  const uzaklik = Math.max(yariUzunluk / Math.tan(yatay / 2), 1.4 / Math.tan(dikey / 2)) * 1.05
  let yon = camera.position.clone().sub(controls.target).normalize()
  if (Math.abs(yon.z) > 0.8) yon = new THREE.Vector3(1, 0.2, 0).normalize() // önden bakarken sıra görünmez
  const konum = merkez.clone().addScaledVector(yon, uzaklik)
  if (animasyonlu) ucus.basla(merkez, konum)
  else {
    ucus.iptal()
    controls.target.copy(merkez)
    camera.position.copy(konum)
  }
}

function gorunum(yon) {
  if (yon === 'hepsi') return hepsiniSigdir(true)
  const L = katmanlar[durum.odak] || katmanlar[0]
  const m = durum.ayristir > 0.01 ? katmanMerkezi(L) : new THREE.Vector3(0, MERKEZ_Y, 0.2)
  const kayma = {
    sol: [4.8, 0.4, 0],
    sag: [-4.8, 0.4, 0],
    on: [0.6, 0.5, 4.8],
    arka: [0.6, 0.5, -4.8],
    ust: [1.2, 5.2, 0],
  }[yon]
  ucus.basla(m, m.clone().add(new THREE.Vector3(...kayma)))
}

function katmanaOdaklan(i) {
  durum.odak = i
  const m = katmanMerkezi(katmanlar[i])
  ucus.basla(m, m.clone().add(new THREE.Vector3(4.8, 0.4, 0)))
}

// ---------- Seçim ----------

// Seçilen yapının çevresindeki parlayan bölgenin yarıçapı (metre)
const VURGU_YARICAP = {
  deri: 0.09,
  kaslar: 0.13,
  'tendon-baglar': 0.05,
  damarlar: 0.05,
  sinirler: 0.05,
  iskelet: 0.07,
  organlar: 0.18,
}
let parlayanAg = null

function kartSec(id, listeden) {
  const kart = kartHaritasi.get(id)
  const n = noktaHaritasi.get(id)
  if (!kart || !n) return
  durum.secili = id
  const L = n.userData.katman
  VURGU.uVurguKatman.value = L.i
  VURGU.uVurguYaricap.value = kart.vurguYaricap || VURGU_YARICAP[L.tanim.id] || 0.08
  if (parlayanAg) agiParlat(parlayanAg, false)
  parlayanAg = L.aglar.find((a) => a.userData.kartId === id) || null
  if (parlayanAg) agiParlat(parlayanAg, true)
  if (!durum.acik.has(kart.katman)) katmanAcKapa(kart.katman, true)

  if (durum.ayristir < 0.01) {
    // Birleşik görünümde katmanı görünür yap (gerekirse dış katmanları soy)
    let d = durum.derinlik
    if (L.i === 0) {
      if (d >= 1) d = 0
    } else {
      if (d < 0.7) d = 1
      if (d >= L.i + 1) d = L.i
    }
    durum.derinlik = d
    gorunurlukGuncelle()
  } else {
    durum.odak = L.i
  }

  n.add(halka)
  halka.visible = true
  ui.kartGoster(kart)
  hareket.duraklat(true)
  ui.hareketGoster(hareket.aktif, hareket.duraklatildi)

  if (listeden) {
    const P = n.getWorldPosition(new THREE.Vector3())
    const yon = n.userData.normal ? n.userData.normal.clone() : new THREE.Vector3(1, 0, 0)
    yon.y += 0.15
    yon.normalize()
    ucus.basla(P, P.clone().addScaledVector(yon, 2.0))
  }
}

function kartKapat() {
  durum.secili = null
  VURGU.uVurguGuc.value = 0
  VURGU.uVurguKatman.value = -1
  if (parlayanAg) agiParlat(parlayanAg, false)
  parlayanAg = null
  halka.visible = false
  halka.removeFromParent()
  scene.add(halka)
  ui.kartGizle()
  hareket.duraklat(false)
  ui.hareketGoster(hareket.aktif, hareket.duraklatildi)
}

// Nal sesi ayarları: dörtnalda nallar daha sert vurur ve ağırlıkla biraz daha kalın duyulur
const NAL_AYARI = { Trot: { guc: 0.7, hiz: 1 }, Run_Gallop: { guc: 1, hiz: 0.92 } }

function hareketSec(klip) {
  sesiAc() // nal sesleri animasyon sırasında çalacağı için ses kartını bu tıklamada aç
  // Dörtnaldan durunca ya da yavaşlayınca at nefeslenir, burnundan solur
  if (hareket.aktif === 'Run_Gallop' && klip !== 'Run_Gallop') burunSolugu(0.25)
  if (klip && hareket.aktif === klip) {
    hareket.duraklat(!hareket.duraklatildi) // aynı düğmeye tekrar basınca dur/devam
  } else hareket.oynat(klip)
  ui.hareketGoster(hareket.aktif, hareket.duraklatildi)
}

// ---------- Yüzeye tıklama ----------

// Tıklanınca kontrol edilen ağlar: dokulu deri, hayalet gövdeler, gerçek taramalar ve şeritler
function tiklanabilirAglar() {
  const liste = dokuluAglar.filter((a) => /Baked/.test(a.material.name) && !a.userData.asil)
  for (const L of katmanlar) liste.push(...L.hayaletAglari, ...L.aglar.filter((a) => a.isMesh))
  return liste
}

const isin = new THREE.Raycaster()
const gecici2 = new THREE.Vector3()

// İmlecin altındaki yüzeyi bulur ve oradaki en yakın yapının kartını döndürür.
// ayrintili: { kart, serit } döndürür (serit = tıklanan şey bir tendon/damar/sinir şeridi mi)
function yuzeydekiKart(e, ayrintili = false) {
  const sonuc = yuzeyBul(e)
  return ayrintili ? sonuc : sonuc && sonuc.kart
}

function yuzeyBul(e) {
  const r = renderer.domElement.getBoundingClientRect()
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  isin.setFromCamera(ndc, camera)
  const adaylar = tiklanabilirAglar().filter((a) => {
    if (!a.visible || !durum.acik.has(a.userData.katmanId)) return false
    if (a.userData.hayalet) return a.material.opacity > 0.2
    return a.material.opacity > 0.4
  })
  const vuruslar = isin.intersectObjects(
    adaylar.map((a) => a.userData.vekil || a),
    false,
  )
  if (!vuruslar.length) return null
  // Saydam hayalet gövdenin arkasındaki kemik/organ öncelikli
  const v = vuruslar.find((x) => !x.object.userData.hayalet) || vuruslar[0]
  const ag = v.object.userData.asil || v.object
  if (ag.userData.kartId) return { kart: kartHaritasi.get(ag.userData.kartId), serit: true }

  let aranan
  if (!ag.userData.hayalet || durum.ayristir > 0.01) aranan = [ag.userData.katmanId]
  else {
    // Birleşik görünümde soyulmuş derinin siluetine tıklandı: görünür iç katmanlarda ara
    aranan = katmanlar
      .filter((L) => L.i > 0 && L.i >= Math.floor(durum.derinlik) && durum.acik.has(L.tanim.id))
      .map((L) => L.tanim.id)
  }
  return { kart: enYakinKart(v.point, aranan), serit: false }
}

function enYakinKart(P, katmanIdleri) {
  let en = null
  let enD = Infinity
  for (const n of tumNoktalar) {
    if (!katmanIdleri.includes(n.userData.katman.tanim.id)) continue
    const d = n.getWorldPosition(gecici2).distanceTo(P)
    if (d < enD) {
      enD = d
      en = n
    }
  }
  // Tıklanan yer en yakın yapıya bu kadar yakınsa onun kartı açılır.
  // Deri bütün gövdeyi kaplar ama noktaları seyrektir: 0.25 ile deriye tıklamaların
  // ancak yarısı bir karta denk geliyordu; 0.5 (atın boyunun ~1/6'sı) ile %89'u geliyor.
  const ESIKLER = { deri: 0.5, organlar: 0.4 }
  const esik = (katmanIdleri.length === 1 && ESIKLER[katmanIdleri[0]]) || 0.25
  return en && enD < esik ? en.userData.kart : null
}

// ---------- Fare ----------

function etkilesimKur() {
  const tuval = renderer.domElement
  let basilan = null
  let bekleyen = null
  const noktaBul = (e, esik = 14) => {
    const r = tuval.getBoundingClientRect()
    return enYakinNokta(tumNoktalar, camera, e.clientX - r.left, e.clientY - r.top, r.width, r.height, esik)
  }
  tuval.addEventListener('pointermove', (e) => {
    if (bekleyen) return
    bekleyen = requestAnimationFrame(() => {
      bekleyen = null
      const n = basilan ? null : noktaBul(e)
      tuval.style.cursor = n ? 'pointer' : ''
      ui.ipucuGoster(n && n.userData.kart, e.clientX, e.clientY)
    })
  })
  tuval.addEventListener('pointerleave', () => ui.ipucuGoster(null))
  tuval.addEventListener('pointerdown', (e) => (basilan = { x: e.clientX, y: e.clientY }))
  tuval.addEventListener('pointerup', (e) => {
    if (!basilan) return
    const surukleme = Math.hypot(e.clientX - basilan.x, e.clientY - basilan.y) > 5
    basilan = null
    if (surukleme) return
    // 1) İmlecin tam üstündeki nokta  2) tıklanan şerit (tendon, damar, sinir)
    // 3) yakındaki nokta  4) tıklanan yüzeydeki en yakın yapı
    // Seçilen yapının kartını açar ve o katmanın sesini çalar
    const sec = (kart) => {
      tiklamaSesi(kart.katman)
      kartSec(kart.id, false)
    }
    const tam = noktaBul(e, 6)
    if (tam) return sec(tam.userData.kart)
    const yuzey = yuzeydekiKart(e, true)
    if (yuzey && yuzey.serit) return sec(yuzey.kart)
    const yakin = noktaBul(e)
    if (yakin) return sec(yakin.userData.kart)
    if (yuzey && yuzey.kart) sec(yuzey.kart)
    else if (yuzey) tiklamaSesi(null) // modele tıklandı ama yakında yapı yok: at kişner
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && durum.secili) kartKapat()
  })
}

// ---------- Döngü ----------

const saat = new THREE.Timer()
const gecici = new THREE.Vector3()
let kayma = 0

// Görüntünün merkezini paneller arasındaki boş alana kaydırır (kart açılınca yumuşakça)
function gorusOrtala(dt) {
  const W = kap.clientWidth
  const H = kap.clientHeight
  const hedef = (SOL_PANEL - (durum.secili ? SAG_PANEL : 12)) / 2
  kayma += (hedef - kayma) * Math.min(1, dt * 8)
  camera.setViewOffset(W, H, -kayma, 0, W, H)
}

function dongu(zaman) {
  saat.update(zaman)
  const dt = Math.min(saat.getDelta(), 0.05)
  hareket.guncelle(dt)
  if (nallar) {
    const ayar = NAL_AYARI[hareket.aktif]
    nallar.guncelle(!!ayar && !hareket.duraklatildi, ayar)
  }
  ucus.guncelle(dt)
  gorusOrtala(dt)
  controls.update()

  // Noktalar uzaktan da görünsün: kameraya uzaklıkla büyüsün
  for (const n of tumNoktalar) {
    if (!n.visible) continue
    n.getWorldPosition(gecici)
    const k = sinirla(gecici.distanceTo(camera.position) / 2.5, 0.8, 6)
    n.scale.copy(n.userData.temelOlcek).multiplyScalar(k)
  }
  // Seçili yapının parlayan bölgesi noktayı takip eder (at hareket ederken de) ve hafifçe nabız atar
  if (durum.secili) {
    const n = noktaHaritasi.get(durum.secili)
    if (n) n.getWorldPosition(VURGU.uVurguMerkez.value)
    VURGU.uVurguGuc.value = 0.8 + 0.2 * Math.sin(saat.getElapsed() * 3)
  }

  if (halka.visible && halka.parent) {
    halka.parent.getWorldPosition(gecici)
    const k = sinirla(gecici.distanceTo(camera.position) / 3, 0.7, 7)
    const ebeveynOlcek = halka.parent.getWorldScale(new THREE.Vector3())
    halka.scale.setScalar((0.07 * k) / ebeveynOlcek.x)
  }

  renderer.render(scene, camera)
  etiketRenderer.render(scene, camera)
}
