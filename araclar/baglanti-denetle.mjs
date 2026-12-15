// Kaynak bağlantılarının açılıp açılmadığını denetler. Kullanım: node araclar/baglanti-denetle.mjs liste.txt > durum.txt
import { readFileSync } from 'node:fs'
const liste = readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean)
const denetle = async (u) => {
  for (const yontem of ['HEAD', 'GET']) {
    try {
      const c = await fetch(u, { method: yontem, redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 Chrome/130 Safari/537.36' } })
      if (c.ok || yontem === 'GET') return c.status
    } catch (h) {
      if (yontem === 'GET') return 'HATA:' + (h.cause?.code || h.name)
    }
  }
}
let i = 0
const isci = async () => { while (i < liste.length) { const u = liste[i++]; console.log(`${await denetle(u)} ${u}`) } }
await Promise.all(Array.from({ length: 12 }, isci))
