// Ham at modelinden kemiklerin dinlenme pozundaki dünya matrislerini çıkarır (araclar/ara-veri/kemik-matrisleri.json)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const buf = readFileSync(yol('../kaynak-modeller/akhal-teke.glb'))
const n = buf.readUInt32LE(12)
const g = JSON.parse(buf.subarray(20, 20 + n).toString('utf8'))
const ebeveyn = {}
g.nodes.forEach((d, i) => (d.children || []).forEach((c) => (ebeveyn[c] = i)))
const yerel = (i) => {
  const d = g.nodes[i]
  const m = new THREE.Matrix4()
  if (d.matrix) return m.fromArray(d.matrix)
  return m.compose(new THREE.Vector3(...(d.translation || [0, 0, 0])), new THREE.Quaternion(...(d.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(d.scale || [1, 1, 1])))
}
const dunya = (i) => {
  let m = yerel(i)
  for (let p = ebeveyn[i]; p !== undefined; p = ebeveyn[p]) m = yerel(p).multiply(m)
  return m
}
const cikti = {}
for (const j of g.skins[0].joints) {
  const ad = g.nodes[j].name.replace(/^DEF-/, '').replace(/_\d+$/, '')
  cikti[ad] = dunya(j).toArray().map((x) => +x.toFixed(6))
}
writeFileSync(yol('./ara-veri/kemik-matrisleri.json'), JSON.stringify(cikti))
console.log(Object.keys(cikti).length, 'kemik')
