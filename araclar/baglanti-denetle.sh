#!/bin/bash
# Her kaynak bağlantısının açılıp açılmadığını denetler (HTTP durumu). Kullanım: araclar/baglanti-denetle.sh liste.txt
while read -r u; do
  [ -z "$u" ] && continue
  k=$(curl -sS -L -o /dev/null -m 20 -A "Mozilla/5.0 (Macintosh) at-anatomisi-baglanti-denetimi" -w "%{http_code}" "$u" 2>/dev/null)
  echo "$k $u"
done < "$1"
