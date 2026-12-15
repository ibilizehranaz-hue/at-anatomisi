import { KATMANLAR, HAREKETLER, EMEK } from './katman-tanimlari.js'

// Arayüz: liste, kart, katman düğmeleri ve kontroller.
// Veriler her zaman textContent ile yazılır (HTML olarak yorumlanmaz).

const $ = (id) => document.getElementById(id)
const el = (etiket, sinif, metin) => {
  const e = document.createElement(etiket)
  if (sinif) e.className = sinif
  if (metin !== undefined) e.textContent = metin
  return e
}
const kucult = (s) => (s || '').toLocaleLowerCase('tr')

export function arayuzKur(kartlar, olaylar) {
  // --- Katman düğmeleri (üstte) ---
  const katmanDugmeleri = new Map()
  for (const k of KATMANLAR) {
    const d = el('button', 'katman-dugmesi acik')
    d.style.setProperty('--renk', k.renk)
    d.append(el('span', 'nokta'), el('span', '', k.ad))
    d.title = `${k.ad} katmanını göster/gizle`
    d.addEventListener('click', () => olaylar.katmanAcKapa(k.id))
    $('katmanlar').append(d)
    katmanDugmeleri.set(k.id, d)
  }

  // --- Liste (solda) ---
  const listeOgeleri = []
  const gruplar = new Map()
  for (const k of KATMANLAR) {
    const grup = el('details', 'grup')
    grup.style.setProperty('--renk', k.renk)
    const ozet = el('summary')
    const sayi = el('span', 'sayi')
    ozet.append(el('span', 'nokta'), el('span', 'ad', k.ad), sayi)
    const ul = el('ul')
    grup.append(ozet, ul)
    $('gruplar').append(grup)
    gruplar.set(k.id, { grup, ul, sayi })
  }
  for (const kart of kartlar) {
    const g = gruplar.get(kart.katman)
    if (!g) continue
    const li = el('li')
    const b = el('button', 'oge')
    b.append(el('span', 'ad', kart.ad), el('span', 'latince', kart.latince))
    b.addEventListener('click', () => olaylar.kartSec(kart.id, true))
    li.append(b)
    g.ul.append(li)
    listeOgeleri.push({ kart, li, b, aranacak: kucult([kart.ad, kart.halk_adi, kart.latince, kart.ingilizce].join(' ')) })
  }
  const sayilariYaz = () => {
    for (const [id, g] of gruplar) {
      const gorunur = listeOgeleri.filter((o) => o.kart.katman === id && !o.li.hidden).length
      g.sayi.textContent = gorunur
      g.grup.hidden = gorunur === 0
    }
  }
  sayilariYaz()
  $('ara').addEventListener('input', (e) => {
    const q = kucult(e.target.value.trim())
    for (const o of listeOgeleri) o.li.hidden = q !== '' && !o.aranacak.includes(q)
    for (const g of gruplar.values()) g.grup.open = q !== ''
    sayilariYaz()
  })

  // --- Kart (sağda) ---
  const kartGoster = (kart) => {
    const tanim = KATMANLAR.find((k) => k.id === kart.katman)
    $('kart').hidden = false
    $('kart').style.setProperty('--renk', tanim.renk)
    $('kart-katman').textContent = tanim.ad
    $('kart-ad').textContent = kart.ad
    $('kart-halk').textContent = kart.halk_adi ? `Halk arasında: ${kart.halk_adi}` : ''
    $('kart-latince').textContent = kart.latince
    $('kart-ingilizce').textContent = kart.ingilizce ? `İng. ${kart.ingilizce}` : ''
    $('kart-kisa').textContent = kart.kisa
    $('kart-binici').textContent = kart.binici
    $('kart-veteriner').textContent = kart.veteriner
    const ul = $('kart-kaynaklar')
    ul.replaceChildren()
    for (const k of kart.kaynaklar || []) {
      const li = el('li')
      const a = el('a', '', k.ad)
      // Sadece http(s) bağlantılarına izin ver
      if (/^https?:\/\//.test(k.url)) {
        a.href = k.url
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
      }
      li.append(a)
      ul.append(li)
    }
    for (const o of listeOgeleri) o.b.classList.toggle('secili', o.kart.id === kart.id)
    const secili = listeOgeleri.find((o) => o.kart.id === kart.id)
    if (secili) {
      const g = gruplar.get(kart.katman)
      g.grup.open = true
      secili.b.scrollIntoView({ block: 'nearest' })
    }
  }
  const kartGizle = () => {
    $('kart').hidden = true
    for (const o of listeOgeleri) o.b.classList.remove('secili')
  }
  $('kart-kapat').addEventListener('click', () => olaylar.kartKapat())

  // --- Hareket düğmeleri ---
  const hareketDugmeleri = []
  for (const h of HAREKETLER) {
    const b = el('button', 'hap', h.ad)
    b.addEventListener('click', () => olaylar.hareket(h.klip))
    $('hareketler').append(b)
    hareketDugmeleri.push({ h, b })
  }
  // Kişneme düğmesi: hareketlerden bağımsız, sadece ses çalar
  const kisne = el('button', 'hap', 'Kişne')
  kisne.addEventListener('click', () => olaylar.kisne())
  $('hareketler').append(kisne)
  const hareketGoster = (aktif, duraklatildi) => {
    for (const { h, b } of hareketDugmeleri) {
      b.classList.toggle('secili', h.klip === aktif)
      b.textContent = h.ad + (h.klip && h.klip === aktif && duraklatildi ? ' (durdu)' : '')
    }
  }

  // --- Görünüm düğmeleri ---
  for (const [ad, yon] of [['Sol', 'sol'], ['Sağ', 'sag'], ['Ön', 'on'], ['Arka', 'arka'], ['Üst', 'ust'], ['Hepsi', 'hepsi']]) {
    const b = el('button', 'hap', ad)
    b.addEventListener('click', () => olaylar.gorunum(yon))
    $('gorunumler').append(b)
  }

  // --- Arka plan ---
  const arkaPlanDugmeleri = []
  for (const [ad, deger] of [['Çiftlik', 'ciftlik'], ['Stüdyo', 'studyo']]) {
    const b = el('button', 'hap', ad)
    b.addEventListener('click', () => olaylar.arkaPlan(deger))
    $('arka-planlar').append(b)
    arkaPlanDugmeleri.push({ deger, b })
  }
  const arkaPlanGoster = (secili) => {
    for (const { deger, b } of arkaPlanDugmeleri) b.classList.toggle('secili', deger === secili)
  }

  // --- Kaydırıcılar ---
  $('derinlik').addEventListener('input', (e) => olaylar.derinlik(+e.target.value))
  $('ayristir').addEventListener('input', (e) => olaylar.ayristir(+e.target.value))
  const kaydiricilariYaz = (derinlik, ayristir) => {
    $('derinlik').value = derinlik
    $('ayristir').value = ayristir
    const enDis = KATMANLAR[Math.min(KATMANLAR.length - 1, Math.floor(derinlik + 0.001))]
    $('derinlik-deger').textContent = ayristir > 0.01 ? '(ayrık görünümde kapalı)' : `en dışta: ${enDis.ad}`
    $('derinlik').disabled = ayristir > 0.01
    $('ayristir-deger').textContent = ayristir < 0.01 ? 'birleşik' : `%${Math.round(ayristir * 100)}`
  }

  const katmanDugmesiYaz = (id, acik) => katmanDugmeleri.get(id).classList.toggle('acik', acik)

  // --- İmleç ipucu ---
  const ipucu = $('ipucu')
  const ipucuGoster = (kart, x, y) => {
    if (!kart) {
      ipucu.style.display = 'none'
      return
    }
    ipucu.replaceChildren(el('strong', '', kart.ad), el('em', '', kart.latince))
    ipucu.style.display = 'block'
    ipucu.style.left = `${x + 14}px`
    ipucu.style.top = `${y + 14}px`
  }

  // --- Emeği geçenler ---
  for (const e of EMEK) {
    const li = el('li')
    li.append(el('span', 'ne', `${e.ne}: `))
    const a = el('a', '', `“${e.baslik}”`)
    a.href = e.url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    const l = el('a', '', e.lisans)
    l.href = e.lisansUrl
    l.target = '_blank'
    l.rel = 'noopener noreferrer'
    li.append(a, ` — ${e.yazar}, `, l, `. ${e.degisiklik}`)
    $('emek-listesi').append(li)
  }

  const yuklemeYaz = (oran, bitti) => {
    if (bitti) $('yukleniyor').hidden = true
    else $('yuzde').textContent = oran ? `%${Math.round(oran * 100)}` : ''
  }

  return { kartGoster, kartGizle, hareketGoster, kaydiricilariYaz, katmanDugmesiYaz, ipucuGoster, yuklemeYaz, arkaPlanGoster }
}
