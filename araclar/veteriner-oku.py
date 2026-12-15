# Doğrulanmamış kartların "Veteriner için" metinlerini katman katman yazdırır (elle gözden geçirme için)
import json, sys
katman = sys.argv[1]
dog = {c['id']: c.get('_dogrulama') for c in json.load(open('araclar/ara-veri/toplanan-kartlar.json'))}
for c in json.load(open('src/at/veri/kartlar.json')):
    if c['katman'] != katman or dog.get(c['id']) == 'doğrulandı':
        continue
    print(f"## {c['id']} ({c['latince']})\n{c['veteriner']}\n")
