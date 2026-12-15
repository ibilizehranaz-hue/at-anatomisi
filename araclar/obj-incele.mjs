// Kullanım: node araclar/obj-incele.mjs dosya1.obj dosya2.obj …
import { objOku, parcalar, sinirKutusu } from './obj.mjs'

for (const yol of process.argv.slice(2)) {
  const ag = objOku(yol)
  const { grup, sayi } = parcalar(ag)
  const boy = new Map()
  for (const g of grup) boy.set(g, (boy.get(g) || 0) + 1)
  const buyukler = [...boy.values()].filter((s) => s > 300).sort((a, b) => b - a)
  const { mn, mx } = sinirKutusu(ag.v)
  console.log(
    yol.split('/').pop().padEnd(28),
    'köşe', String(ag.v.length / 3).padStart(7),
    'üçgen', String(ag.f.length / 3).padStart(7),
    'parça', String(sayi).padStart(4),
    'büyük', String(buyukler.length).padStart(3),
    'min', mn.map((x) => x.toFixed(3)).join(','),
    'max', mx.map((x) => x.toFixed(3)).join(','),
  )
}
