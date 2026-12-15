# Elle gözden geçirme sonrası kart düzeltmeleri (terim tutarlılığı ve iki bilgi hatası).
# Kullanım: python3 -I araclar/kart-duzeltmeleri.py   (src/at/veri/kartlar.json üzerinde çalışır)
import json

YOL = 'src/at/veri/kartlar.json'
k = json.load(open(YOL))
m = {c['id']: c for c in k}

def ayarla(kid, **alanlar):
    if kid in m:
        m[kid].update(alanlar)

def degistir(kid, alan, eski, yeni):
    if kid in m and eski in m[kid][alan]:
        m[kid][alan] = m[kid][alan].replace(eski, yeni)
    elif kid in m:
        print('UYARI: bulunamadı', kid, alan, eski[:40])

# Türk veteriner anatomisindeki "tırnak kemiği / tırnak eklemi" ile tutarlılık
ayarla('isk-phalanx-distalis', ad='Tırnak kemiği (P3)', halk_adi='toynak kemiği, ayak kemiği')
ayarla('isk-art-interphalangea-distalis', ad='Tırnak eklemi', halk_adi='ayak eklemi, coffin eklemi')
for c in k:
    for alan in ('kisa', 'binici', 'veteriner'):
        c[alan] = c[alan].replace('ayak (P3) kemikleri', 'tırnak (P3) kemikleri')

# Doğrulanamayan / İngilizce halk adları
ayarla('deri-arka-diz', halk_adi='diz')
ayarla('tb-ydft-kalkaneal-baslik', halk_adi='hanep ucu')
ayarla('tb-ddft-arka-tarsal-kanal', halk_adi='hanep arkası')
ayarla('tb-uzun-plantar-bag', halk_adi='hanep arkası (curb bölgesi)')

# Bilgi düzeltmeleri
for alan in ('kisa', 'binici', 'veteriner'):
    c = m.get('org-diverticulum-tubae-auditivae')
    if c and 'yalnızca tek tırnaklılarda vardır' in c[alan]:
        c[alan] = c[alan].replace(
            'yalnızca tek tırnaklılarda vardır',
            'tek tırnaklıların tipik özelliğidir (tapir, bazı yarasalar ve hyrakslarda da benzer keseler bulunur)',
        )
    c = m.get('org-thymus')
    if c and 'genellikle 2 aylık civarında' in c[alan]:
        c[alan] = c[alan].replace('genellikle 2 aylık civarında', 'çoğunlukla 5 aylık olmadan')

# Elle gözden geçirmede bulunan küçük bilgi hataları
def duzelt(kid, alan, eski, yeni):
    if kid in m and eski in m[kid][alan]:
        m[kid][alan] = m[kid][alan].replace(eski, yeni)

duzelt('dmr-v-jugularis-externa', 'veteriner', 'Atta v. cephalica bu venden ayrılır', 'Atta v. cephalica bu vene açılır')
duzelt('tb-uzun-plantar-bag', 'veteriner', 'kalkaneus, merkezî (centrale) ve 4. tarsal kemiklere', 'kalkaneus ve 4. tarsal kemiğe')
duzelt('deri-bogaz', 'veteriner', 'timpanide ise ağrısız ve fluktuan şişlik', 'timpanide ise ağrısız, havayla dolu elastik bir şişlik')
duzelt('deri-omuz', 'veteriner', 've at omzunun en sık sorunu olarak bildirilir', 've at omzunun klasik sorunlarından biridir')
duzelt('deri-on-kestane', 'veteriner',
       'Keratin yapısı nedeniyle laminitiste epidermal değişikliklerin araştırıldığı çalışmalarda da incelenmiştir.',
       'Şekli her atta farklı olduğundan geçmişte kimlik tespitinde de kullanılmıştır.')

# Kafa kemiklerinin oturacağı tarama: üst çene ve şakak kafatasına, alt çene kartları alt çeneye
for kid in ['isk-maxilla', 'isk-os-temporale', 'isk-dentes-canini', 'isk-kurt-disi', 'isk-yanak-disleri',
            'isk-dentes-incisivi', 'isk-sinus-maxillaris', 'isk-sinus-conchofrontalis', 'isk-os-incisivum',
            'isk-os-nasale', 'isk-crista-facialis', 'isk-arcus-zygomaticus', 'isk-os-lacrimale',
            'isk-os-frontale', 'isk-os-parietale', 'isk-os-occipitale']:
    if kid in m:
        m[kid]['konum']['yuzey'] = 'iskelet'
        m[kid]['konum']['ag'] = 'kafatasi'
for kid in ['isk-mandibula-corpus', 'isk-mandibula-ramus', 'isk-art-temporomandibularis']:
    if kid in m:
        m[kid]['konum']['yuzey'] = 'iskelet'
        m[kid]['konum']['ag'] = 'alt_cene'

# Tek kaynağı şu an açılmayan WikiVet sayfaları olan kartlara çalışan kaynak ekle
def kaynak_ekle(kid, ad, url):
    if kid in m and all(s['url'] != url for s in m[kid]['kaynaklar']):
        m[kid]['kaynaklar'].insert(0, {'ad': ad, 'url': url})

kaynak_ekle('tb-on-bacak-durma-aparati', 'Guest, Birch & Thorpe (2024) – A review of the equine suspensory ligament (RVC)',
            'https://rvc-repository.worktribe.com/output/1906530/a-review-of-the-equine-suspensory-ligament-injury-prone-yet-understudied')
kaynak_ekle('tb-on-bacak-durma-aparati', 'Wikipedia – Stay apparatus', 'https://en.wikipedia.org/wiki/Stay_apparatus')
kaynak_ekle('org-pancreas', 'IMAIOS vet-Anatomy – Body of pancreas (horse)',
            'https://www.imaios.com/en/vet-anatomy/anatomical-structures/body-of-pancreas-11078084676')
kaynak_ekle('org-pancreas', 'Revista FMVZ-USP – Pancreatic duct system in Thoroughbred horses',
            'https://revistas.usp.br/rfmvzusp/article/view/59961')

# Halk adı Türkçe adın içinde zaten geçiyorsa tekrar etme
for c in k:
    h = (c.get('halk_adi') or '').strip()
    if h and h.lower() in c['ad'].lower():
        c['halk_adi'] = ''

json.dump(k, open(YOL, 'w'), ensure_ascii=False, indent=1)
print('düzeltildi:', len(k), 'kart')
