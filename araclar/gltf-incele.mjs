// Kullanım: node araclar/gltf-incele.mjs scene.gltf  → kök matrisi olmadan boyut ve parçalar
import { gltfOku } from './gltf.mjs'
import { parcalar, sinirKutusu } from './obj.mjs'
for (const yol of process.argv.slice(2)) {
  const ag = gltfOku(yol, { matrisiYoksay: true })
  // aynı konumdaki köşeleri birleştir (Sketchfab ağları 65k köşede bölüyor)
  const anahtar = new Map(); const yeni = new Int32Array(ag.v.length / 3)
  for (let i = 0; i < yeni.length; i++) { const k = `${ag.v[i*3].toFixed(4)},${ag.v[i*3+1].toFixed(4)},${ag.v[i*3+2].toFixed(4)}`; if (!anahtar.has(k)) anahtar.set(k, anahtar.size); yeni[i] = anahtar.get(k) }
  const v2 = new Float64Array(anahtar.size * 3); for (let i = 0; i < yeni.length; i++) v2.set(ag.v.subarray(i*3, i*3+3), yeni[i]*3)
  const f2 = ag.f.map(i => yeni[i])
  const { grup, sayi } = parcalar({ v: v2, f: f2 })
  const boy = new Map(); for (const gr of grup) boy.set(gr, (boy.get(gr) || 0) + 1)
  const buyuk = [...boy.entries()].filter(([, s]) => s > 2000).sort((a, b) => b[1] - a[1])
  const { mn, mx } = sinirKutusu(v2)
  console.log(yol, 'köşe', anahtar.size, 'üçgen', f2.length / 3, 'parça', sayi, 'min', mn.map(x => x.toFixed(1)).join(','), 'max', mx.map(x => x.toFixed(1)).join(','))
  for (const [gr, s] of buyuk.slice(0, 6)) {
    const vv = []; for (let i = 0; i < grup.length; i++) if (grup[i] === gr) vv.push(v2[i*3], v2[i*3+1], v2[i*3+2])
    const b = sinirKutusu(vv); console.log('   parça', gr, 'köşe', s, 'min', b.mn.map(x => x.toFixed(1)).join(','), 'max', b.mx.map(x => x.toFixed(1)).join(','))
  }
}
