// Sıkıştırılmamış .gltf + .bin dosyasından tüm üçgenleri (dünya koordinatında) okur.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const carp = (a, b) => {
  const r = new Array(16).fill(0)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]
  return r
}
const birim = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
function yerelMatris(n) {
  if (n.matrix) return n.matrix
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1]
  const [sx, sy, sz] = n.scale || [1, 1, 1]
  const [tx, ty, tz] = n.translation || [0, 0, 0]
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ]
}

function erisimci(g, bin, i) {
  const a = g.accessors[i]
  const bv = g.bufferViews[a.bufferView]
  const bilesen = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
  const Tur = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType]
  const adim = bv.byteStride ? bv.byteStride / Tur.BYTES_PER_ELEMENT : bilesen
  const bas = (bv.byteOffset || 0) + (a.byteOffset || 0)
  const dizi = new Tur(bin.buffer, bin.byteOffset + bas, (a.count - 1) * adim + bilesen)
  const sonuc = new Float64Array(a.count * bilesen)
  for (let k = 0; k < a.count; k++) for (let c = 0; c < bilesen; c++) sonuc[k * bilesen + c] = dizi[k * adim + c]
  return { veri: sonuc, bilesen, normalize: a.normalized }
}

// .glb (tek dosya) okur: JSON ve BIN bölümlerini ayırıp aynı okuyucuya verir
export function glbOku(yol, secenek = {}) {
  const buf = readFileSync(yol)
  const jsonUzunluk = buf.readUInt32LE(12)
  const g = JSON.parse(buf.subarray(20, 20 + jsonUzunluk).toString('utf8'))
  const binBas = 20 + jsonUzunluk + 8
  const bin = buf.subarray(binBas)
  return oku(g, bin, secenek)
}

// matrisiYoksay: Sketchfab'in eklediği kök ölçek/dönüşünü atlamak için kök düğüm matrisini kullanmaz
export function gltfOku(yol, secenek = {}) {
  const g = JSON.parse(readFileSync(yol, 'utf8'))
  const bin = readFileSync(join(dirname(yol), g.buffers[0].uri))
  return oku(g, bin, secenek)
}

function oku(g, bin, { matrisiYoksay = false, renkler = false, uvler = false, normaller = false, malzeme = null } = {}) {
  const v = []
  const nrm = []
  const f = []
  const renk = []
  const uv = []
  const gez = (i, ust, derinlik) => {
    const n = g.nodes[i]
    const m = matrisiYoksay && derinlik === 0 ? birim() : carp(ust, yerelMatris(n))
    if (n.mesh !== undefined) {
      for (const p of g.meshes[n.mesh].primitives) {
        if (malzeme && !malzeme.test(g.materials?.[p.material]?.name || '')) continue
        const pos = erisimci(g, bin, p.attributes.POSITION).veri
        if (normaller && p.attributes.NORMAL !== undefined) {
          const nn = erisimci(g, bin, p.attributes.NORMAL).veri
          for (let k = 0; k < nn.length; k += 3) {
            const [x, y, z] = [nn[k], nn[k + 1], nn[k + 2]]
            const a = m[0] * x + m[4] * y + m[8] * z
            const b = m[1] * x + m[5] * y + m[9] * z
            const c = m[2] * x + m[6] * y + m[10] * z
            const l = Math.hypot(a, b, c) || 1
            nrm.push(a / l, b / l, c / l)
          }
        }
        const taban = v.length / 3
        for (let k = 0; k < pos.length; k += 3) {
          const [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]]
          v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])
        }
        if (uvler && p.attributes.TEXCOORD_0 !== undefined) {
          const t = erisimci(g, bin, p.attributes.TEXCOORD_0).veri
          for (let k = 0; k < t.length; k++) uv.push(t[k])
        }
        if (renkler && p.attributes.COLOR_0 !== undefined) {
          const c = erisimci(g, bin, p.attributes.COLOR_0)
          const olcek = c.normalize ? (c.veri.BYTES_PER_ELEMENT === 1 ? 255 : 65535) : 1
          for (let k = 0; k < c.veri.length; k += c.bilesen) renk.push(c.veri[k] / olcek, c.veri[k + 1] / olcek, c.veri[k + 2] / olcek)
        }
        const ind = p.indices !== undefined ? erisimci(g, bin, p.indices).veri : null
        const say = ind ? ind.length : pos.length / 3
        for (let k = 0; k < say; k++) f.push(taban + (ind ? ind[k] : k))
      }
    }
    for (const c of n.children || []) gez(c, m, derinlik + 1)
  }
  for (const r of g.scenes[g.scene || 0].nodes) gez(r, birim(), 0)
  return {
    v: Float64Array.from(v),
    f: Uint32Array.from(f),
    renk: renk.length ? Float32Array.from(renk) : null,
    uv: uv.length ? Float32Array.from(uv) : null,
    n: nrm.length ? Float32Array.from(nrm) : null,
    g,
  }
}
