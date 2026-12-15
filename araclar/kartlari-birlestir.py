# Kartları birleştirir, doğrular ve uygulamanın veri dosyasına yazar.
# Kullanım: python3 -I araclar/kartlari-birlestir.py <kartlar.json> [olu-baglantilar.json]
import json, sys, re, unicodedata
from collections import Counter

giris = sys.argv[1]
olu = set(json.load(open(sys.argv[2]))) if len(sys.argv) > 2 else set()
kartlar = json.load(open(giris))
eklem = set(json.load(open('araclar/at-eklemleri.json')).keys())
# kemik olarak kullanılabilecek tüm adlar (yüz kemikleri dahil)
eklem |= {'tongue_01', 'lip_corner.L', 'chin', 'cheek.L', 'brow_inner.L', 'nostril_lift.L', 'ear_01.L', 'pectoral.L', 'girth.L', 'belly'}
KATMAN = ['deri', 'kaslar', 'tendon-baglar', 'damarlar', 'sinirler', 'iskelet', 'organlar']

def nfc(s):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', (s or '').strip()))

gorulen, latinler, temiz, sorun = set(), {}, [], []
for k in kartlar:
    k = {a: (nfc(b) if isinstance(b, str) else b) for a, b in k.items()}
    k.pop('_dogrulama', None)
    if k.get('katman') not in KATMAN:
        sorun.append(('katman', k.get('id'))); continue
    kn = k.get('konum') or {}
    if kn.get('ref') not in eklem:
        sorun.append(('ref', k['id'], kn.get('ref'))); continue
    if kn.get('kemik') not in eklem:
        kn['kemik'] = kn['ref']
    if not (isinstance(kn.get('ofs'), list) and len(kn['ofs']) == 3):
        sorun.append(('ofs', k['id'])); continue
    if kn.get('yuzey') not in ('deri', 'iskelet', 'yok'):
        kn['yuzey'] = 'yok'
    kaynak = [s for s in (k.get('kaynaklar') or []) if re.match(r'^https?://', s.get('url', '')) and s['url'] not in olu]
    if not kaynak:
        sorun.append(('kaynak-kalmadı', k['id'])); continue
    k['kaynaklar'] = kaynak
    if k['id'] in gorulen:
        sorun.append(('id-tekrar', k['id'])); continue
    # Aynı Latince adlı ön ve arka bacak kartları ayrı yapılardır; Türkçe adı da karşılaştır
    lat = (k['katman'], k.get('latince', '').lower(), k.get('ad', '').lower())
    if lat[1] and lat in latinler:
        sorun.append(('latince-tekrar', k['id'], latinler[lat])); continue
    gorulen.add(k['id']); latinler[lat] = k['id']
    k.setdefault('halk_adi', '')
    temiz.append(k)

temiz.sort(key=lambda k: KATMAN.index(k['katman']))
json.dump(temiz, open('src/at/veri/kartlar.json', 'w'), ensure_ascii=False, indent=1)
print('kart:', len(temiz), dict(Counter(k['katman'] for k in temiz)))
print('sorun:', len(sorun))
for s in sorun:
    print('  ', s)
