// Katmanlar dıştan içe sıralı. "Derinlik" kaydırıcısı bu sırayla soyar.
export const KATMANLAR = [
  { id: 'deri', ad: 'Deri', renk: '#c8a07a' },
  { id: 'kaslar', ad: 'Kaslar', renk: '#e05a4f' },
  { id: 'tendon-baglar', ad: 'Tendon ve Bağlar', renk: '#6fc7b4' },
  { id: 'damarlar', ad: 'Damarlar', renk: '#e8508a' },
  { id: 'sinirler', ad: 'Sinirler', renk: '#f2c94c' },
  { id: 'iskelet', ad: 'İskelet', renk: '#e9e2cf' },
  { id: 'organlar', ad: 'Organlar', renk: '#a98ce6' },
]

export const katmanSirasi = (id) => KATMANLAR.findIndex((k) => k.id === id)

// Hareket düğmeleri: modeldeki animasyon adları → Türkçe ad
export const HAREKETLER = [
  { klip: null, ad: 'Dur' },
  { klip: 'Trot', ad: 'Tırıs' },
  { klip: 'Run_Gallop', ad: 'Dörtnal' },
  { klip: 'Chewing', ad: 'Çiğneme' },
]

// Kullanılan modeller ve lisansları (CC BY: yazar, başlık, bağlantı, lisans ve yapılan değişiklik belirtilmeli)
export const EMEK = [
  {
    ne: 'At (dış görünüş ve hareketler)',
    baslik: 'Akhal-Teke Stallion — Rigged & Animated 3D Model',
    yazar: 'Animal Animator',
    url: 'https://sketchfab.com/3d-models/akhal-teke-stallion-rigged-animated-3d-model-3d6e93ffd4154c308ee2e35cfde3bc42',
    lisans: 'CC BY 4.0',
    lisansUrl: 'https://creativecommons.org/licenses/by/4.0/',
    degisiklik: 'Web için sıkıştırıldı (doku boyutu ve geometri sıkıştırması).',
  },
  {
    ne: 'İskelet (gerçek tarama)',
    baslik: 'SHADOWFAX — horse musculoskeletal model (van Bijlert ve ark., 2024, Integr. Comp. Biol.)',
    yazar: 'P. van Bijlert, T. Geijtenbeek, I. Smit, A. Schulp, K. Bates; Utrecht Üniversitesi Veteriner Fakültesi iskeletinin taraması',
    url: 'https://simtk.org/projects/shadowfax',
    lisans: 'MIT Use Agreement (SimTK)',
    lisansUrl: 'https://simtk.org/projects/shadowfax',
    degisiklik: 'Kemikler bu atın eklemlerine oturtuldu, ölçeklendi ve sadeleştirildi; kafası yerine aşağıdaki CT kafatası kullanıldı.',
  },
  {
    ne: 'Kafatası ve alt çene (CT)',
    baslik: 'Horse (Equus ferus caballus)',
    yazar: 'The University of Edinburgh Open.Ed (R(D)SVS)',
    url: 'https://sketchfab.com/3d-models/horse-equus-ferus-caballus-ea9a974658fc4cab9860b75024f51791',
    lisans: 'CC BY 4.0',
    lisansUrl: 'https://creativecommons.org/licenses/by/4.0/',
    degisiklik: 'Ölçeklendi, atın başına yerleştirildi, sadeleştirildi.',
  },
  {
    ne: 'Kalp',
    baslik: 'Heart (horse) Plastinated',
    yazar: 'University of Sarajevo — Veterinary faculty',
    url: 'https://sketchfab.com/3d-models/heart-horse-plastinated-fce338c614f44b5aae3ddd38226b97b7',
    lisans: 'CC BY 4.0',
    lisansUrl: 'https://creativecommons.org/licenses/by/4.0/',
    degisiklik: 'Ölçeklendi, göğüs boşluğuna yerleştirildi, doku köşe renklerine aktarıldı, sadeleştirildi.',
  },
  {
    ne: 'Çiftlik arka planı (360° fotoğraf)',
    baslik: 'Belfast Farmhouse',
    yazar: 'Dimitrios Savva (fotoğraf), Jarod Guest (işleme) — Poly Haven',
    url: 'https://polyhaven.com/a/belfast_farmhouse',
    lisans: 'CC0',
    lisansUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    degisiklik: 'Arka plan fotoğrafı web için küçültüldü.',
  },
  {
    ne: 'Sindirim kanalı',
    baslik: 'Equine GI Tract',
    yazar: 'auburton2021',
    url: 'https://sketchfab.com/3d-models/equine-gi-tract-3692febcfa34423d9bd9b598f4fe8d04',
    lisans: 'CC BY 4.0',
    lisansUrl: 'https://creativecommons.org/licenses/by/4.0/',
    degisiklik: 'Karın boşluğuna sığacak şekilde ölçeklendi ve yerleştirildi, sadeleştirildi.',
  },
  {
    ne: 'Kişneme sesleri (1 ve 2)',
    baslik: 'Mares Prefer the Voices of Highly Fertile Stallions — ses örnekleri S1 ve S3 (PLOS ONE, 2015)',
    yazar: 'A. Lemasson, K. Remeuf, M. Trabalon, F. Cuir, M. Hausberger',
    url: 'https://commons.wikimedia.org/wiki/File:Mares-Prefer-the-Voices-of-Highly-Fertile-Stallions-pone.0118468.s001.oga',
    lisans: 'CC BY 4.0',
    lisansUrl: 'https://creativecommons.org/licenses/by/4.0/',
    degisiklik: 'Baş ve sondaki sessizlik kırpıldı, ses seviyesi eşitlendi, MP3’e çevrildi.',
  },
  {
    ne: 'Kişneme sesi (3)',
    baslik: 'Wiehern.ogg',
    yazar: 'Hü. (Wikimedia Commons)',
    url: 'https://commons.wikimedia.org/wiki/File:Wiehern.ogg',
    lisans: 'Kamu malı',
    lisansUrl: 'https://commons.wikimedia.org/wiki/File:Wiehern.ogg',
    degisiklik: 'Ses seviyesi yükseltildi, MP3’e çevrildi.',
  },
  {
    ne: 'Nal sesleri',
    baslik: 'SFX - Horse - Trot.wav',
    yazar: 'MrFizzywig (Freesound)',
    url: 'https://freesound.org/people/MrFizzywig/sounds/581834/',
    lisans: 'CC0',
    lisansUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    degisiklik: 'Kayıttan 6 ayrı nal vuruşu kesildi ve ses seviyeleri eşitlendi.',
  },
  {
    ne: 'Burun soluğu',
    baslik: 'Horse Snort.wav',
    yazar: 'black_trillium (Freesound)',
    url: 'https://freesound.org/people/black_trillium/sounds/397236/',
    lisans: 'CC0',
    lisansUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    degisiklik: 'Tek bir soluk kesildi, ses seviyesi yükseltildi.',
  },
]
