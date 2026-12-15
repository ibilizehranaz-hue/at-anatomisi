import * as THREE from 'three'

// Noktaları deri yüzeyine hızlıca oturtmak için yardımcı.
// Dinlenme pozundaki üçgenleri (y, z) düzleminde küçük hücrelere dağıtır; böylece
// x ekseni boyunca atılan bir ışın sadece kendi hücresindeki birkaç üçgeni dener.
// (Her nokta için 160 bin üçgeni tek tek denemekten yüzlerce kat hızlı.)
const HUCRE = 0.02 // 2 cm

export class YuzeyIzgarasi {
  constructor(aglar) {
    this.p = [] // üçgen köşeleri: [ax,ay,az,bx,by,bz,cx,cy,cz] düz dizi
    this.hucreler = new Map()
    const v = new THREE.Vector3()
    for (const ag of aglar) {
      ag.updateWorldMatrix(true, false)
      const konum = ag.geometry.attributes.position
      const indeks = ag.geometry.index
      const ucgenSayisi = indeks ? indeks.count / 3 : konum.count / 3
      // Sıkıştırılmış modelde köşeler kemik dönüşümleriyle birlikte gerçek yerini bulur;
      // bu yüzden iskelet hareketini (skinning) uygulayarak dünya konumunu hesaplıyoruz.
      // (Çağrıldığı anda at dinlenme pozunda olmalı.)
      const dunya = []
      for (let i = 0; i < konum.count; i++) {
        ag.getVertexPosition(i, v).applyMatrix4(ag.matrixWorld)
        dunya.push(v.x, v.y, v.z)
      }
      for (let t = 0; t < ucgenSayisi; t++) {
        const k = [0, 1, 2].map((j) => (indeks ? indeks.getX(t * 3 + j) : t * 3 + j))
        const tri = k.flatMap((i) => [dunya[i * 3], dunya[i * 3 + 1], dunya[i * 3 + 2]])
        const no = this.p.length / 9
        this.p.push(...tri)
        const y0 = Math.floor(Math.min(tri[1], tri[4], tri[7]) / HUCRE)
        const y1 = Math.floor(Math.max(tri[1], tri[4], tri[7]) / HUCRE)
        const z0 = Math.floor(Math.min(tri[2], tri[5], tri[8]) / HUCRE)
        const z1 = Math.floor(Math.max(tri[2], tri[5], tri[8]) / HUCRE)
        for (let a = y0; a <= y1; a++)
          for (let b = z0; b <= z1; b++) {
            const anahtar = a * 100000 + b
            let liste = this.hucreler.get(anahtar)
            if (!liste) this.hucreler.set(anahtar, (liste = []))
            liste.push(no)
          }
      }
    }
  }

  // (y, z) noktasından geçen x-ekseni çizgisinin yüzeyle kesiştiği yerler
  kesisimler(y, z) {
    const liste = this.hucreler.get(Math.floor(y / HUCRE) * 100000 + Math.floor(z / HUCRE)) || []
    const p = this.p
    const sonuc = []
    for (const no of liste) {
      const o = no * 9
      const [ay, az, by, bz, cy, cz] = [p[o + 1], p[o + 2], p[o + 4], p[o + 5], p[o + 7], p[o + 8]]
      // (y,z) düzleminde ağırlık merkezi koordinatları
      const d = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
      if (Math.abs(d) < 1e-12) continue
      const u = ((y - ay) * (cz - az) - (z - az) * (cy - ay)) / d
      const w = ((by - ay) * (z - az) - (bz - az) * (y - ay)) / d
      if (u < 0 || w < 0 || u + w > 1) continue
      const x = p[o] + u * (p[o + 3] - p[o]) + w * (p[o + 6] - p[o])
      // Üçgenin normali (dışa bakan yön)
      const e1 = new THREE.Vector3(p[o + 3] - p[o], by - ay, bz - az)
      const e2 = new THREE.Vector3(p[o + 6] - p[o], cy - ay, cz - az)
      const n = e1.cross(e2).normalize()
      sonuc.push({ nokta: new THREE.Vector3(x, y, z), normal: n })
    }
    return sonuc
  }

  // Sol (+x) tarafa bakan yüzeylerden, verilen x'e en yakın olanı
  solYuzey(P) {
    let en = null
    for (const k of this.kesisimler(P.y, P.z)) {
      if (k.normal.x <= 0.05) continue
      if (!en || Math.abs(k.nokta.x - P.x) < Math.abs(en.nokta.x - P.x)) en = k
    }
    return en
  }

  // Tüm köşeler (en yakın yüzey noktasını bulmak için)
  koseler() {
    const sonuc = []
    for (let i = 0; i < this.p.length; i += 3) sonuc.push(new THREE.Vector3(this.p[i], this.p[i + 1], this.p[i + 2]))
    return sonuc
  }
}
