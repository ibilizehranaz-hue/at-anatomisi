import * as THREE from 'three'

// Modelin kendi "dinlenme" pozunda başı havada ve ağzı açık; anatomi için uygun değil.
// "Çiğneme" klibinin son karesi dört ayağı dengeli, başı rahat ve ağzı kapalı
// doğal bir duruş; "Dur" denince bu kareyi gösteriyoruz.
const DURUS_KLIBI = 'Chewing'
const DURUS_ANI = 9.3

// Bütün katman kopyaları aynı animasyonu aynı anda oynatır,
// böylece kas, kemik ve organ noktaları birlikte hareket eder.
export class Hareket {
  constructor(klipler) {
    this.klipler = new Map(klipler.map((k) => [k.name, k]))
    this.modeller = []
    this.mikserler = []
    this.aktif = null
    this.duraklatildi = false
  }

  ekle(model) {
    this.modeller.push(model)
    this.mikserler.push(new THREE.AnimationMixer(model))
  }

  oynat(klipAdi) {
    if (!klipAdi) return this.durus()
    const klip = this.klipler.get(klipAdi)
    if (!klip) return
    for (const m of this.mikserler) {
      m.stopAllAction()
      m.clipAction(klip).reset().play()
      m.update(0)
    }
    this.aktif = klipAdi
    this.duraklatildi = false
  }

  // Doğal duruş pozu (hareketsiz)
  durus() {
    const klip = this.klipler.get(DURUS_KLIBI)
    for (const m of this.mikserler) {
      m.stopAllAction()
      if (!klip) continue
      const a = m.clipAction(klip).reset()
      a.time = Math.min(DURUS_ANI, klip.duration)
      a.paused = true
      a.play()
      m.update(0)
    }
    this.aktif = null
    this.duraklatildi = false
  }

  duraklat(evet) {
    this.duraklatildi = evet && !!this.aktif
  }

  guncelle(dt) {
    if (!this.aktif || this.duraklatildi) return
    for (const m of this.mikserler) m.update(dt)
  }
}
