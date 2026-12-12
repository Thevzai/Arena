# Bilimsel doğruluk puanlama anahtarı (modele verilmez)

Yalnız %20'lik "bilimsel doğruluk" puanı için. Her madde doğruysa +1.

1. Nötrino görünmez; çarpışana kadar hiçbir iz bırakmaz (parlayan bir top gibi gösterilmesi hata).
2. Işığı nötrino değil, çarpışmada doğan yüklü parçacık (genelde müon) üretir.
3. Işık Çerenkov ışığıdır: mavi / mor-mavi tonda.
4. Biçimi koni; suda koni açısı yaklaşık 41-42 derece.
5. Müon izi düz bir çizgi boyunca ilerler ve koni ışığı iz boyunca sürekli yayılır (tek patlama değil).
6. Dedektör: dikey sensör dizileri (KM3NeT gibi denizde; IceCube buzda, denizde değil).
7. Sensörler ışık cephesinin geldiği sırayla yanar (zaman sırası doğru).
8. Gezegenin içinden geçiş: aşağıdan yukarı gelen nötrino doğru (teleskoplar Dünya'yı süzgeç olarak kullanır).
9. Bonus: derin deniz karanlık; arka plan ışığı (K-40, biyolüminesans) gösterilirse artı.

Not: Bu liste Claude'un bilgisinden yazıldı, kaynakla doğrulanmadı. Videoda kullanmadan önce 4. ve 6. maddeyi bir kaynakla teyit et.

## Puan: Codex/2026-12-11/bir-n-trinonun-yolculu-unu-anlatan/outputs/index.html (Codex desktop = Astra varsayimi), 2026-12-12, koddan okundu
1. Gorunmez: 0,5 (metinde "gorunmez parcacik", ama turkuaz isaret+iz ile takip ettiriyor ve bunu "takip etmen icin eklendi" diye acikca yaziyor)
2. Isigi muon uretir: 1 ("O anda bir muon dogdu", yuklu akim etkilesimi)
3. Cerenkov mavi: 1 (koni rengi maviden camgobegine)
4. Koni ~41-42 derece: 1 (metinde 42 derece; kodda n=1,34 -> acos(1/1,34)=41,7)
5. Iz boyunca surekli isik: 1 (iz boyunca yayilan dalga cephesi)
6. Dikey diziler, denizde KM3NeT: 1 (dikey dizi kodu, KM3NeT/ARCA Sicilya acigi, kaynak linkli)
7. Sensorler sirayla: 1 (her algic icin c/1,34 ile varis zamani hesabi)
8. Asagidan yukari: 1 (muDir y=0,975, yukari; Dunya'nin sogurmasini da anlatiyor)
9. Bonus K-40/biyoluminesans: 0
Toplam **7,5 / 8**, bonus yok. Kendisi "sacilma ve algilama verimi modellenmedi" diye sinirini yazmis.

## Puan: Opus 5.5, Documents/Notrino/index.html (2026-12-11 23:33-23:55, 1558 satir), koddan okundu
1. Gorunmez: 0,5 (etiketi "gorunmez" ve metinde "hic gorunmeden", ama notrino cekirdek + uc tat halesiyle parlayan bir "kahraman" olarak ciziliyor)
2. Isigi muon uretir: 1 (nu_mu + N -> mu- + X, W bozonu alisverisi)
3. Cerenkov mavi: 1 (koni ve fotonlar mavi)
4. Koni ~41-42 derece: 1 (kodda acos(1/n) = 42,2 derece, metinde 42 derece)
5. Iz boyunca surekli isik: 1 (koni muon iziyle birlikte buyuyor, kaskad patlamalari ayrica)
6. Dikey diziler, denizde KM3NeT: 1 (altigen duzen ~90 m aralik, hat basina 18 modul 36 m arayla = ARCA duzeni; KM3NeT/ARCA Sicilya)
7. Sensorler sirayla: 1 (her modul icin Cerenkov varis zamani + sacilma gecikmesi; "renk varis sirasidir")
8. Asagidan yukari: 1 ("duseyden 8,7 derece egik, asagidan yukari"; Dunya'nin kalkan oldugunu anlatiyor)
9. Bonus K-40: +1 (potasyum-40 tek foton gurultusu ~200 kHz/modul, hem kodda hem metinde)
Toplam **7,5 / 8 + 1 bonus = 8,5**. Astra: 7,5 / 8, bonus yok.

## Kaynak dogrulamasi (2026-12-12)
- Madde 4: suda Cerenkov acisi arccos(1/n), n~1,33-1,34 -> ~41 derece (beta=1); ANTARES "yaklasik 42 derece"; dalga boyu ortalamasinda ~43. Videoda "yaklasik 42 derece" demek dogru. Kaynak: arxiv.org/pdf/1206.5530, arxiv.org/pdf/0810.3933
- Madde 6: KM3NeT/ARCA hat (DU) basina 18 optik modul, her biri 31 PMT, moduller arasi ~36 m, hatlar arasi ~90 m, hat ~700 m; tamamlaninca 2 blok x 115 hat. IceCube buzda (Guney Kutbu). Kaynak: pos.sissa.it/236/1173/pdf, en.wikipedia.org/wiki/KM3NeT
