# At Anatomisi

Binici ve veteriner öğrencileri için tarayıcıda çalışan, etkileşimli 3B at anatomisi atlası. Deri, kas, iskelet ve iç organ katmanlarını açıp kapatabilir, yapıları Türkçe, Latince veya İngilizce adlarıyla arayabilirsin.

Three.js ve Vite ile yapıldı.

**Canlı site:** [at-anatomisi.vercel.app](https://at-anatomisi.vercel.app)

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173/at.html
npm run build    # yayın dosyaları dist/ klasörüne
```

Yayınlanan site yalnızca `at.html` sayfasıdır. `index.html` (dönen küp) ilk deneme sayfasıdır ve yalnızca yerelde açılır.

Site Vercel'de bu depoya bağlıdır: `main` dalına gönderilen her değişiklik otomatik olarak derlenip yayınlanır. Derleme ayarları kökteki `vercel.json` dosyasındadır.

## Klasörler

| Klasör | İçerik |
| --- | --- |
| `src/at/` | Uygulama kodu: sahne, katmanlar, arayüz, sesler |
| `src/at/veri/` | Yapı kartları ve kaynakları |
| `public/models/` | Web için sıkıştırılmış 3B modeller |
| `public/sesler/` | At sesleri |
| `araclar/` | Modelleri dönüştürme ve denetleme betikleri |
| `kaynak-modeller/` | Modellerin indirilen özgün hâlleri ve lisans dosyaları |

## Kaynaklar ve atıf

Bu projedeki 3B modeller, görüntüler ve sesler aşağıdaki eserlere dayanır. Hepsinin lisansı, kaynak gösterilerek paylaşılmasına izin verir. Özgün dosyalar ve lisans metinleri `kaynak-modeller/` klasöründedir.

| Ne | Eser | Yazar | Lisans | Yapılan değişiklik |
| --- | --- | --- | --- | --- |
| At (dış görünüş ve hareketler) | [Akhal-Teke Stallion — Rigged & Animated 3D Model](https://sketchfab.com/3d-models/akhal-teke-stallion-rigged-animated-3d-model-3d6e93ffd4154c308ee2e35cfde3bc42) | Animal Animator | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Web için sıkıştırıldı (doku boyutu ve geometri sıkıştırması). |
| İskelet (gerçek tarama) | [SHADOWFAX — horse musculoskeletal model (van Bijlert ve ark., 2024, Integr. Comp. Biol.)](https://simtk.org/projects/shadowfax) | P. van Bijlert, T. Geijtenbeek, I. Smit, A. Schulp, K. Bates; Utrecht Üniversitesi Veteriner Fakültesi iskeletinin taraması | [MIT Use Agreement (SimTK)](https://simtk.org/projects/shadowfax) | Kemikler bu atın eklemlerine oturtuldu, ölçeklendi ve sadeleştirildi; kafası yerine aşağıdaki CT kafatası kullanıldı. |
| Kafatası ve alt çene (CT) | [Horse (Equus ferus caballus)](https://sketchfab.com/3d-models/horse-equus-ferus-caballus-ea9a974658fc4cab9860b75024f51791) | The University of Edinburgh Open.Ed (R(D)SVS) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Ölçeklendi, atın başına yerleştirildi, sadeleştirildi. |
| Kalp | [Heart (horse) Plastinated](https://sketchfab.com/3d-models/heart-horse-plastinated-fce338c614f44b5aae3ddd38226b97b7) | University of Sarajevo — Veterinary faculty | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Ölçeklendi, göğüs boşluğuna yerleştirildi, doku köşe renklerine aktarıldı, sadeleştirildi. |
| Çiftlik arka planı (360° fotoğraf) | [Belfast Farmhouse](https://polyhaven.com/a/belfast_farmhouse) | Dimitrios Savva (fotoğraf), Jarod Guest (işleme) — Poly Haven | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Arka plan fotoğrafı web için küçültüldü. |
| Sindirim kanalı | [Equine GI Tract](https://sketchfab.com/3d-models/equine-gi-tract-3692febcfa34423d9bd9b598f4fe8d04) | auburton2021 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Karın boşluğuna sığacak şekilde ölçeklendi ve yerleştirildi, sadeleştirildi. |
| Kişneme sesleri (1 ve 2) | [Mares Prefer the Voices of Highly Fertile Stallions — ses örnekleri S1 ve S3 (PLOS ONE, 2015)](https://commons.wikimedia.org/wiki/File:Mares-Prefer-the-Voices-of-Highly-Fertile-Stallions-pone.0118468.s001.oga) | A. Lemasson, K. Remeuf, M. Trabalon, F. Cuir, M. Hausberger | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Baş ve sondaki sessizlik kırpıldı, ses seviyesi eşitlendi, MP3’e çevrildi. |
| Kişneme sesi (3) | [Wiehern.ogg](https://commons.wikimedia.org/wiki/File:Wiehern.ogg) | Hü. (Wikimedia Commons) | [Kamu malı](https://commons.wikimedia.org/wiki/File:Wiehern.ogg) | Ses seviyesi yükseltildi, MP3’e çevrildi. |
| Nal sesleri | [SFX - Horse - Trot.wav](https://freesound.org/people/MrFizzywig/sounds/581834/) | MrFizzywig (Freesound) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Kayıttan 6 ayrı nal vuruşu kesildi ve ses seviyeleri eşitlendi. |
| Burun soluğu | [Horse Snort.wav](https://freesound.org/people/black_trillium/sounds/397236/) | black_trillium (Freesound) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Tek bir soluk kesildi, ses seviyesi yükseltildi. |

Yapı kartlarındaki anatomi bilgilerinin kaynakları her kartta ayrıca listelenir (`src/at/veri/kartlar.json`).

SHADOWFAX verisinin özgün arşivi (`Horse ICB.zip`, 229 MB) GitHub'ın 100 MB dosya sınırını aştığı için depoya eklenmedi; aynı içerik açılmış hâliyle `kaynak-modeller/shadowfax/` klasöründedir.


---

## Yapımcı

Bu proje **[@cosmonotivy](https://x.com/cosmonotivy)** tarafından yapıldı.
Yeni projelerimden haberdar olmak için beni X'te (Twitter) takip edebilirsin: [x.com/cosmonotivy](https://x.com/cosmonotivy)
