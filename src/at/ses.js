// Sesler — Web Audio API.
// - Katman tıklama sesleri (deri, kas, kemik…) kodla üretilir: kısa arayüz sesleri.
// - At sesleri (kişneme, nal, burun soluğu) gerçek kayıtlardır: public/sesler/ klasöründe,
//   hepsi CC0 / kamu malı / CC BY 4.0 lisanslı. Kaynakları katman-tanimlari.js → EMEK listesinde.
// API anahtarı ya da kütüphane yok.

let ctx = null // AudioContext: tüm seslerin geçtiği "ses kartı"
let ana = null // ana ses düğmesi (toplam ses seviyesi)

// Tarayıcılar sesi ancak kullanıcı bir şeye tıkladıktan sonra açar.
// Bu yüzden AudioContext'i ilk tıklamada kuruyoruz; kayıtlar da o an yüklenmeye başlar.
function hazirla() {
  if (!ctx) {
    ctx = new AudioContext()
    ana = ctx.createGain()
    ana.gain.value = 0.35
    ana.connect(ctx.destination)
    kayitlariYukle()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx.currentTime
}

// ---------- Kayıtlar ----------

const KLASOR = import.meta.env.BASE_URL + 'sesler/'
const DOSYALAR = {
  kisneme: ['kisneme-1.mp3', 'kisneme-2.mp3', 'kisneme-3.mp3'],
  // Nal sesleri WAV: MP3 dosyanın başına birkaç ms sessizlik ekler, bu da toynakla sesin eşleşmesini bozar
  nal: ['nal-1.wav', 'nal-2.wav', 'nal-3.wav', 'nal-4.wav', 'nal-5.wav', 'nal-6.wav'],
  soluk: ['soluk.mp3'],
}
const kayitlar = { kisneme: [], nal: [], soluk: [] } // çözülmüş ses verileri (AudioBuffer)
let yuklendi = null // tüm kayıtlar yüklenince biten Promise

// Her dosyayı indirip Web Audio'nun çalabileceği hale getirir (decodeAudioData)
function kayitlariYukle() {
  const isler = []
  for (const [tur, adlar] of Object.entries(DOSYALAR)) {
    adlar.forEach((ad, i) => {
      isler.push(
        fetch(KLASOR + ad)
          .then((c) => c.arrayBuffer())
          .then((veri) => ctx.decodeAudioData(veri))
          .then((tampon) => (kayitlar[tur][i] = tampon))
          .catch(() => {}), // bir dosya yüklenemezse diğerleri yine çalışsın
      )
    })
  }
  yuklendi = Promise.all(isler)
}

// Aynı kaydın üst üste iki kez çalmaması için her türün son seçimini hatırla
const sonSecim = {}
function rastgeleKayit(tur) {
  const liste = kayitlar[tur].filter(Boolean)
  if (!liste.length) return null
  let i = Math.floor(Math.random() * liste.length)
  if (liste.length > 1 && i === sonSecim[tur]) i = (i + 1) % liste.length
  sonSecim[tur] = i
  return liste[i]
}

// Bir kaydı çalar. hiz: 1 = orijinal; 1'in altı daha kalın ve yavaş, üstü daha ince ve hızlı.
// yon: -1 sol … +1 sağ (stereo konum)
function cal(tampon, { guc = 1, hiz = 1, yon = 0, gecikme = 0 } = {}) {
  const kaynak = ctx.createBufferSource()
  kaynak.buffer = tampon
  kaynak.playbackRate.value = hiz
  const g = ctx.createGain()
  g.gain.value = guc
  const p = ctx.createStereoPanner()
  p.pan.value = yon
  kaynak.connect(g).connect(p).connect(ana)
  kaynak.start(ctx.currentTime + gecikme)
  return tampon.duration / hiz
}

// Küçük rastgele sapma: her çalışta ses biraz farklı olsun, makine gibi tekrarlamasın
const sapma = (miktar) => 1 + (Math.random() * 2 - 1) * miktar

// ---------- Katman tıklama sesleri (kodla üretilir) ----------

// Tek bir nota: osilatör → zarf (sesin yükselip sönmesi) → ana çıkış
function nota({ t, dalga = 'sine', frekans, bitis = frekans, sure = 0.25, guc = 1 }) {
  const osc = ctx.createOscillator()
  const zarf = ctx.createGain()
  osc.type = dalga
  osc.frequency.setValueAtTime(frekans, t)
  osc.frequency.exponentialRampToValueAtTime(bitis, t + sure)
  zarf.gain.setValueAtTime(0.0001, t)
  zarf.gain.exponentialRampToValueAtTime(guc, t + 0.01) // hızlı başlangıç
  zarf.gain.exponentialRampToValueAtTime(0.0001, t + sure) // yavaş sönme
  osc.connect(zarf).connect(ana)
  osc.start(t)
  osc.stop(t + sure + 0.05)
}

// Kısa gürültü patlaması (vuruş, tıkırtı gibi sesler için), bir filtreden geçirilir
function gurultu({ t, sure = 0.08, filtre = 'bandpass', frekans = 1500, q = 4, guc = 1 }) {
  const uzunluk = Math.ceil(ctx.sampleRate * sure)
  const tampon = ctx.createBuffer(1, uzunluk, ctx.sampleRate)
  const veri = tampon.getChannelData(0)
  for (let i = 0; i < uzunluk; i++) veri[i] = Math.random() * 2 - 1
  const kaynak = ctx.createBufferSource()
  kaynak.buffer = tampon
  const f = ctx.createBiquadFilter()
  f.type = filtre
  f.frequency.value = frekans
  f.Q.value = q
  const zarf = ctx.createGain()
  zarf.gain.setValueAtTime(guc, t)
  zarf.gain.exponentialRampToValueAtTime(0.0001, t + sure)
  kaynak.connect(f).connect(zarf).connect(ana)
  kaynak.start(t)
}

// Her katmanın kendine özgü sesi
const SESLER = {
  // Deri: yumuşak, kısa bir "pıt"
  deri: (t) => nota({ t, frekans: 660, bitis: 520, sure: 0.18, guc: 0.6 }),
  // Kaslar: tok ve kalın bir "güm"
  kaslar: (t) => nota({ t, dalga: 'triangle', frekans: 180, bitis: 90, sure: 0.3 }),
  // Tendon ve bağlar: gerilmiş tel gibi çekilen ses
  'tendon-baglar': (t) => {
    nota({ t, dalga: 'sawtooth', frekans: 330, sure: 0.35, guc: 0.25 })
    nota({ t, frekans: 660, sure: 0.25, guc: 0.3 })
  },
  // Damarlar: kalp atışı gibi çift vuruş ("tık-tık")
  damarlar: (t) => {
    nota({ t, frekans: 110, bitis: 60, sure: 0.15 })
    nota({ t: t + 0.16, frekans: 95, bitis: 55, sure: 0.18, guc: 0.8 })
  },
  // Sinirler: elektrik çarpması gibi hızla incelen ses
  sinirler: (t) => nota({ t, dalga: 'square', frekans: 400, bitis: 1800, sure: 0.12, guc: 0.25 }),
  // İskelet: tahtaya vurur gibi kuru bir "tok"
  iskelet: (t) => {
    gurultu({ t, frekans: 1800, q: 8, sure: 0.06 })
    nota({ t, frekans: 900, bitis: 700, sure: 0.08, guc: 0.5 })
  },
  // Organlar: su içinde kabarcık gibi
  organlar: (t) => {
    nota({ t, frekans: 300, bitis: 700, sure: 0.12, guc: 0.6 })
    nota({ t: t + 0.09, frekans: 380, bitis: 900, sure: 0.12, guc: 0.4 })
  },
}

// ---------- Dışarıya açılan fonksiyonlar ----------

// Ses kartını bir tıklama anında açar (nal sesleri sonradan, animasyon sırasında çalacağı için)
export function sesiAc() {
  try {
    hazirla()
  } catch {
    // ses desteklenmiyor
  }
}

// Katmanın sesini çal. Katman bilinmiyorsa (modele tıklandı ama yakında yapı yok) at kişner.
export function tiklamaSesi(katmanId) {
  try {
    const t = hazirla()
    if (SESLER[katmanId]) SESLER[katmanId](t)
    else atSesi()
  } catch {
    // Ses desteklenmiyorsa sayfa sessizce çalışmaya devam etsin
  }
}

// At kişner: 3 gerçek kayıttan biri, perdesi her seferinde biraz farklı.
// Önceki kişneme bitmeden yenisi başlamaz.
let kisniyorKadar = 0
export async function atSesi() {
  try {
    hazirla()
    if (ctx.currentTime < kisniyorKadar) return
    kisniyorKadar = ctx.currentTime + 0.5 // yüklenirken art arda basılırsa çift çalmasın
    await yuklendi // ilk tıklamada kayıtlar daha inerken çağrılmış olabilir
    const tampon = rastgeleKayit('kisneme')
    if (!tampon) return
    const sure = cal(tampon, { guc: 0.9, hiz: sapma(0.04) })
    kisniyorKadar = ctx.currentTime + sure
  } catch {
    // Ses desteklenmiyorsa sessiz kal
  }
}

// Nal sesi: 6 gerçek nal vuruşundan biri.
// guc: 0–1 (dörtnalda daha sert), yon: -1 sol … +1 sağ, hiz: dörtnalda biraz daha kalın (ağır)
export function nalSesi(guc = 1, yon = 0, hiz = 1) {
  // Ses kartı ancak bir tıklamayla açılır; açık değilse ya da kayıtlar inmediyse sessiz kal
  if (!ctx || ctx.state !== 'running') return
  const tampon = rastgeleKayit('nal')
  if (!tampon) return
  cal(tampon, { guc: guc * sapma(0.15), hiz: hiz * sapma(0.06), yon: yon * 0.5 })
}

// At burnundan solur (ör. dörtnaldan sonra durunca)
export function burunSolugu(gecikme = 0) {
  if (!ctx || ctx.state !== 'running') return
  const tampon = rastgeleKayit('soluk')
  if (tampon) cal(tampon, { guc: 0.8, hiz: sapma(0.05), gecikme })
}
