import * as THREE from 'three'
import { nalSesi } from './ses.js'

// At yürürken/koşarken her toynağın yere değdiği anı yakalar ve nal sesi çalar.
// Zamanlama animasyondan tahmin edilmez; toynak kemiklerinin yüksekliği her karede ölçülür.
// Böylece hangi hareket oynarsa oynasın ses ayakla tam aynı anda gelir.

const TOYNAKLAR = [
  { ad: 'DEF-fore_hoofL_52', yon: -1 }, // ön sol
  { ad: 'DEF-fore_hoofR_60', yon: 1 }, // ön sağ
  { ad: 'DEF-hind_hoofL_76', yon: -1 }, // arka sol
  { ad: 'DEF-hind_hoofR_81', yon: 1 }, // arka sağ
]

// Yere değme eşikleri (modelin kendi ölçüsünde). Toynak yerdeyken ~0.068'de durur.
// İki ayrı eşik ("histerezis") toynak yerde titrerse aynı adımın iki kez çalmasını önler.
const YERE_DEGDI = 0.015 // zemine bu kadar yaklaşınca "bastı"
const HAVALANDI = 0.04 // zeminden bu kadar uzaklaşınca "kalktı"

export class NalSesleri {
  constructor(model) {
    this.model = model
    this.toynaklar = TOYNAKLAR.map((t) => ({
      ...t,
      kemik: model.getObjectByName(t.ad),
      zemin: Infinity, // şimdiye kadar görülen en alçak yükseklik = zemin
      havada: false,
    })).filter((t) => t.kemik)
    this.p = new THREE.Vector3()
    this.kok = new THREE.Vector3()
  }

  // Her karede çağrılır. kosuyor: at hareket ediyor mu; ayar: { guc, hiz } (sesin sertliği ve perdesi)
  guncelle(kosuyor, ayar) {
    this.model.getWorldPosition(this.kok)
    for (const t of this.toynaklar) {
      // Yüksekliği modelin kendi konumuna göre ölç ("Katmanları ayır" atı kaydırsa da bozulmasın)
      const y = t.kemik.getWorldPosition(this.p).y - this.kok.y
      t.zemin = Math.min(t.zemin, y)
      const yukseklik = y - t.zemin
      if (t.havada && yukseklik < YERE_DEGDI) {
        t.havada = false
        if (kosuyor) nalSesi(ayar.guc, t.yon, ayar.hiz)
      } else if (!t.havada && yukseklik > HAVALANDI) {
        t.havada = true
      }
    }
  }
}
